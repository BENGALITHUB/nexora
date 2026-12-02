import { ApiError } from "../../utils/apiError.js";
import {
    ServiceCategoryModel,
    type CategoryQuestionRecord,
    type ServiceItemRecord,
    type SubcategoryRecord,
} from "./category.model.js";
import { INITIAL_SERVICE_CATALOGUE } from "./category.seed.js";

export interface PublicServiceItemDto {
    id: string;
    name: string;
    slug: string;
    description: string;
    basePrice: number;
    estimatedDuration: string;
    active: boolean;
    keywords: string[];
}

export interface PublicSubcategoryDto {
    id: string;
    name: string;
    slug: string;
    description: string;
    active: boolean;
    services: PublicServiceItemDto[];
}

export interface PublicCategoryDto {
    id: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    active: boolean;
    subcategories: string[];
    subcategoryDetails: PublicSubcategoryDto[];
    questions: CategoryQuestionRecord[];
}

export interface ServiceSearchMatch {
    id: string;
    name: string;
    slug: string;
    description: string;
    basePrice: number;
    estimatedDuration: string;
    categoryId: string;
    categoryName: string;
    categorySlug: string;
    categoryIcon: string;
    subcategoryId: string;
    subcategoryName: string;
    subcategorySlug: string;
    questions: CategoryQuestionRecord[];
}

const seedBySlugOrId = new Map<string, (typeof INITIAL_SERVICE_CATALOGUE)[number]>();
for (const entry of INITIAL_SERVICE_CATALOGUE) {
    seedBySlugOrId.set(entry.slug.toLowerCase(), entry);
    seedBySlugOrId.set(entry.categoryId.toLowerCase(), entry);
}

function escapeQueryRegex(raw: string): string {
    return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasLegacyShape(doc: any): boolean {
    if (!Array.isArray(doc?.subcategories) || doc.subcategories.length === 0) {
        return !("questions" in (doc || {}));
    }
    const first = doc.subcategories[0];
    if (typeof first === "string") return true;
    if (!first || typeof first !== "object" || !Array.isArray(first.services)) {
        return true;
    }
    return !("questions" in doc);
}

async function normalizeAndMigrateIfLegacy(doc: any): Promise<any> {
    if (!hasLegacyShape(doc)) return doc;

    const matchingSeed =
        seedBySlugOrId.get(String(doc.slug || "").toLowerCase()) ||
        seedBySlugOrId.get(String(doc.categoryId || "").toLowerCase());

    if (!matchingSeed) return doc;

    const existingSubNames: string[] = Array.isArray(doc.subcategories)
        ? doc.subcategories
              .filter((s: unknown): s is string => typeof s === "string")
              .map((s: string) => s.trim())
        : [];

    const mergedSubs: SubcategoryRecord[] = [...matchingSeed.subcategories];
    for (const rawName of existingSubNames) {
        const exists = mergedSubs.some(
            (s) => s.name.toLowerCase() === rawName.toLowerCase()
        );
        if (!exists && rawName) {
            const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
            mergedSubs.push({
                id: `sub-${doc.slug}-${slug}`,
                name: rawName,
                slug,
                description: `${rawName} service scope`,
                active: true,
                services: [
                    {
                        id: `svc-${doc.slug}-${slug}-std`,
                        name: `${rawName} Inspection & Service`,
                        slug: `${slug}-inspection`,
                        description: `Doorstep inspection and service for ${rawName}.`,
                        basePrice: doc.startingPrice || matchingSeed.startingPrice,
                        estimatedDuration: "45-60 mins",
                        active: true,
                        keywords: [rawName.toLowerCase(), doc.name?.toLowerCase() || ""],
                    },
                ],
            });
        }
    }

    const upgradedQuestions = Array.isArray(doc.questions)
        ? doc.questions
        : matchingSeed.questions;

    await ServiceCategoryModel.updateOne(
        { _id: doc._id },
        {
            $set: {
                subcategories: mergedSubs,
                questions: upgradedQuestions,
                active: doc.active !== false,
                displayOrder:
                    typeof doc.displayOrder === "number"
                        ? doc.displayOrder
                        : matchingSeed.displayOrder,
            },
        }
    ).catch(() => {
        // Non-blocking fallback when operating in unit tests without live DB
    });

    return {
        ...doc,
        subcategories: mergedSubs,
        questions: upgradedQuestions,
        active: doc.active !== false,
    };
}

function mapCategoryDto(doc: any): PublicCategoryDto {
    const rawSubs = Array.isArray(doc.subcategories) ? doc.subcategories : [];
    const activeSubs: PublicSubcategoryDto[] = rawSubs
        .map((sub: any, index: number): PublicSubcategoryDto | null => {
            if (typeof sub === "string") {
                const slug = sub.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                return {
                    id: `${doc.categoryId || doc.slug}-sub-${index}`,
                    name: sub,
                    slug,
                    description: `${doc.name} service scope`,
                    active: true,
                    services: [],
                };
            }
            if (!sub || sub.active === false) return null;
            return {
                id: sub.id,
                name: sub.name,
                slug: sub.slug,
                description: sub.description || "",
                active: true,
                services: (Array.isArray(sub.services) ? sub.services : [])
                    .filter((svc: ServiceItemRecord) => svc && svc.active !== false)
                    .map((svc: ServiceItemRecord) => ({
                        id: svc.id,
                        name: svc.name,
                        slug: svc.slug,
                        description: svc.description,
                        basePrice: svc.basePrice,
                        estimatedDuration: svc.estimatedDuration,
                        active: true,
                        keywords: Array.isArray(svc.keywords) ? svc.keywords : [],
                    })),
            };
        })
        .filter((s: PublicSubcategoryDto | null): s is PublicSubcategoryDto => Boolean(s));

    return {
        id: doc.categoryId || String(doc._id || doc.slug),
        name: doc.name,
        slug: doc.slug,
        icon: doc.icon,
        description: doc.description,
        startingPrice: doc.startingPrice,
        active: doc.active !== false,
        subcategories: activeSubs.map((s) => s.name),
        subcategoryDetails: activeSubs,
        questions: Array.isArray(doc.questions) ? doc.questions : [],
    };
}

export class CategoryService {
    private otherSubcategoriesVerified = false;

    async ensureCatalogueSeeded(): Promise<void> {
        const count = await ServiceCategoryModel.countDocuments();
        if (count === 0) {
            await ServiceCategoryModel.insertMany(INITIAL_SERVICE_CATALOGUE, {
                ordered: false,
            }).catch(() => {
                // Concurrent boot safeguard on duplicate categoryId/slug
            });
            this.otherSubcategoriesVerified = true;
            return;
        }

        if (this.otherSubcategoriesVerified || ServiceCategoryModel.db.readyState !== 1) return;
        this.otherSubcategoriesVerified = true;

        // Backfill an active "Other" subcategory for any existing category missing one
        const docs = await ServiceCategoryModel.find().lean();
        for (const doc of docs) {
            const subs = Array.isArray(doc.subcategories) ? doc.subcategories : [];
            const hasOther = subs.some(
                (s: any) =>
                    typeof s === "object" &&
                    s !== null &&
                    String(s.name || "").trim().toLowerCase() === "other"
            );
            if (!hasOther) {
                const slug = toSlug(doc.name || doc.slug || "category");
                await ServiceCategoryModel.updateOne(
                    { _id: doc._id },
                    {
                        $push: {
                            subcategories: {
                                id: `sub-${slug}-other`,
                                name: "Other",
                                slug: "other",
                                description: `Custom or miscellaneous ${doc.name} requests`,
                                active: true,
                                services: [
                                    {
                                        id: `svc-${slug}-other-custom`,
                                        name: `Other ${doc.name} Request`,
                                        slug: `other-${slug}-request`,
                                        description: `Specify custom ${doc.name.toLowerCase()} requirements`,
                                        basePrice: 0,
                                        estimatedDuration: "1 - 2 hours",
                                        active: true,
                                        keywords: ["other", "custom", slug],
                                    },
                                ],
                            },
                        },
                    }
                ).catch(() => undefined);
            }
        }
    }

    async getActiveCatalogue(searchQuery?: string): Promise<PublicCategoryDto[]> {
        await this.ensureCatalogueSeeded();

        const rawDocs = await ServiceCategoryModel.find({ active: true })
            .sort({ displayOrder: 1, name: 1 })
            .lean();

        const docs = await Promise.all(rawDocs.map(normalizeAndMigrateIfLegacy));
        const categories = docs.map((d) => mapCategoryDto(d));
        const q = searchQuery?.trim().toLowerCase();
        if (!q) return categories;

        return categories.filter((cat) => {
            if (
                cat.name.toLowerCase().includes(q) ||
                cat.description.toLowerCase().includes(q)
            ) {
                return true;
            }
            return cat.subcategoryDetails.some((sub) => {
                if (
                    sub.name.toLowerCase().includes(q) ||
                    sub.description.toLowerCase().includes(q)
                ) {
                    return true;
                }
                return sub.services.some(
                    (svc) =>
                        svc.name.toLowerCase().includes(q) ||
                        svc.description.toLowerCase().includes(q) ||
                        svc.keywords.some((kw) => kw.toLowerCase().includes(q))
                );
            });
        });
    }

    async getCategoryBySlugOrId(slugOrId: string): Promise<PublicCategoryDto> {
        await this.ensureCatalogueSeeded();
        const safe = new RegExp(`^${escapeQueryRegex(slugOrId.trim())}$`, "i");
        const rawDoc = await ServiceCategoryModel.findOne({
            active: true,
            $or: [{ slug: safe }, { categoryId: safe }, { name: safe }],
        }).lean();

        if (!rawDoc) {
            throw new ApiError(
                404,
                "CATEGORY_NOT_FOUND",
                "Service category could not be found or is inactive."
            );
        }

        const doc = await normalizeAndMigrateIfLegacy(rawDoc);
        return mapCategoryDto(doc);
    }

    async searchCatalogue(rawQuery?: string): Promise<{
        query: string;
        categories: PublicCategoryDto[];
        services: ServiceSearchMatch[];
    }> {
        const query = rawQuery?.trim() || "";
        const activeCategories = await this.getActiveCatalogue();
        const needle = query.toLowerCase();

        if (!needle) {
            const allServices: ServiceSearchMatch[] = [];
            for (const cat of activeCategories) {
                for (const sub of cat.subcategoryDetails) {
                    for (const svc of sub.services) {
                        allServices.push({
                            id: svc.id,
                            name: svc.name,
                            slug: svc.slug,
                            description: svc.description,
                            basePrice: svc.basePrice,
                            estimatedDuration: svc.estimatedDuration,
                            categoryId: cat.id,
                            categoryName: cat.name,
                            categorySlug: cat.slug,
                            categoryIcon: cat.icon,
                            subcategoryId: sub.id,
                            subcategoryName: sub.name,
                            subcategorySlug: sub.slug,
                            questions: cat.questions,
                        });
                    }
                }
            }
            return { query, categories: activeCategories, services: allServices };
        }

        const matchedCategories: PublicCategoryDto[] = [];
        const matchedServices: ServiceSearchMatch[] = [];

        for (const cat of activeCategories) {
            const catDirectMatch =
                cat.name.toLowerCase().includes(needle) ||
                cat.description.toLowerCase().includes(needle);
            let categoryHasAnyMatch = catDirectMatch;

            for (const sub of cat.subcategoryDetails) {
                const subDirectMatch =
                    sub.name.toLowerCase().includes(needle) ||
                    sub.description.toLowerCase().includes(needle);
                if (subDirectMatch) {
                    categoryHasAnyMatch = true;
                }

                for (const svc of sub.services) {
                    const serviceMatches =
                        catDirectMatch ||
                        subDirectMatch ||
                        svc.name.toLowerCase().includes(needle) ||
                        svc.description.toLowerCase().includes(needle) ||
                        svc.keywords.some((kw) => kw.toLowerCase().includes(needle));

                    if (serviceMatches) {
                        categoryHasAnyMatch = true;
                        matchedServices.push({
                            id: svc.id,
                            name: svc.name,
                            slug: svc.slug,
                            description: svc.description,
                            basePrice: svc.basePrice,
                            estimatedDuration: svc.estimatedDuration,
                            categoryId: cat.id,
                            categoryName: cat.name,
                            categorySlug: cat.slug,
                            categoryIcon: cat.icon,
                            subcategoryId: sub.id,
                            subcategoryName: sub.name,
                            subcategorySlug: sub.slug,
                            questions: cat.questions,
                        });
                    }
                }
            }

            if (categoryHasAnyMatch) {
                matchedCategories.push(cat);
            }
        }

        return {
            query,
            categories: matchedCategories,
            services: matchedServices,
        };
    }

    /* ---------------------------------------------------------------------- */
    /*                 ADMIN 3-LEVEL CATALOGUE MANAGEMENT                     */
    /* ---------------------------------------------------------------------- */

    async adminListCategories(options?: {
        search?: string;
        status?: "all" | "active" | "inactive";
    }): Promise<AdminCategoryDto[]> {
        await this.ensureCatalogueSeeded();

        const rawDocs = await ServiceCategoryModel.find()
            .sort({ displayOrder: 1, name: 1 })
            .lean();
        const docs = await Promise.all(rawDocs.map(normalizeAndMigrateIfLegacy));
        let items = docs.map(mapAdminCategoryDto);

        if (options?.status === "active") {
            items = items.filter((c) => c.active);
        } else if (options?.status === "inactive") {
            items = items.filter((c) => !c.active);
        }

        const q = options?.search?.trim().toLowerCase();
        if (q) {
            items = items.filter(
                (cat) =>
                    cat.name.toLowerCase().includes(q) ||
                    cat.description.toLowerCase().includes(q) ||
                    cat.subcategoryDetails.some(
                        (sub) =>
                            sub.name.toLowerCase().includes(q) ||
                            sub.services.some(
                                (svc) =>
                                    svc.name.toLowerCase().includes(q) ||
                                    svc.description.toLowerCase().includes(q)
                            )
                    )
            );
        }

        return items;
    }

    async adminCreateCategory(data: {
        name: string;
        startingPrice: number;
        description: string;
        icon?: string;
        active?: boolean;
        subcategories?: string[];
    }): Promise<AdminCategoryDto> {
        await this.ensureCatalogueSeeded();
        const name = data.name.trim();
        const slug = toSlug(name);
        if (!slug) {
            throw new ApiError(400, "INVALID_CATEGORY", "Invalid category name.");
        }

        const safeName = new RegExp(`^${escapeQueryRegex(name)}$`, "i");
        const existing = await ServiceCategoryModel.findOne({
            $or: [{ slug }, { name: safeName }],
        }).lean();
        if (existing) {
            throw new ApiError(
                409,
                "CATEGORY_EXISTS",
                `A category matching "${name}" already exists.`
            );
        }

        const last = await ServiceCategoryModel.findOne()
            .sort({ displayOrder: -1 })
            .select("displayOrder")
            .lean();

        const subs: SubcategoryRecord[] = [];
        const inputSubs = Array.isArray(data.subcategories) ? data.subcategories : [];
        for (const rawSub of inputSubs) {
            const subName = rawSub.trim();
            if (!subName) continue;
            const subSlug = toSlug(subName);
            if (!subs.some((s) => s.slug === subSlug)) {
                subs.push({
                    id: `sub-${slug}-${subSlug}`,
                    name: subName,
                    slug: subSlug,
                    description: `${subName} service scope under ${name}.`,
                    active: true,
                    services: [],
                });
            }
        }

        if (!subs.some((s) => s.slug === "other")) {
            subs.push({
                id: `sub-${slug}-other`,
                name: "Other",
                slug: "other",
                description: `Custom or miscellaneous ${name} requirements.`,
                active: true,
                services: [
                    {
                        id: `svc-${slug}-other-custom`,
                        name: `Other ${name} Inspection & Work`,
                        slug: `other-${slug}-work`,
                        description: `Custom ${name} doorstep inspection and work.`,
                        basePrice: Number(data.startingPrice || 0),
                        estimatedDuration: "45-60 mins",
                        active: true,
                        keywords: ["other", "custom", name.toLowerCase()],
                    },
                ],
            });
        }

        const created = await ServiceCategoryModel.create({
            categoryId: `cat-${slug}-${Date.now().toString(36)}`,
            name,
            slug,
            icon: data.icon || "Zap",
            description: data.description.trim(),
            startingPrice: Number(data.startingPrice || 0),
            active: data.active !== false,
            displayOrder: (last?.displayOrder ?? 0) + 1,
            subcategories: subs,
            questions: [],
        });

        return mapAdminCategoryDto(created.toObject());
    }

    async adminUpdateCategory(
        categoryIdOrSlug: string,
        data: {
            name?: string;
            startingPrice?: number;
            description?: string;
            icon?: string;
            active?: boolean;
            displayOrder?: number;
        }
    ): Promise<AdminCategoryDto> {
        await this.ensureCatalogueSeeded();
        const doc = await ServiceCategoryModel.findOne({
            $or: [{ categoryId: categoryIdOrSlug }, { slug: categoryIdOrSlug }],
        });
        if (!doc) {
            throw new ApiError(404, "CATEGORY_NOT_FOUND", "Service category not found.");
        }

        if (typeof data.name === "string" && data.name.trim()) {
            const nextName = data.name.trim();
            const nextSlug = toSlug(nextName);
            const dup = await ServiceCategoryModel.findOne({
                _id: { $ne: doc._id },
                $or: [
                    { slug: nextSlug },
                    { name: new RegExp(`^${escapeQueryRegex(nextName)}$`, "i") },
                ],
            }).lean();
            if (dup) {
                throw new ApiError(
                    409,
                    "CATEGORY_EXISTS",
                    `Another category matching "${nextName}" already exists.`
                );
            }
            doc.name = nextName;
            doc.slug = nextSlug;
        }

        if (typeof data.startingPrice === "number") doc.startingPrice = data.startingPrice;
        if (typeof data.description === "string") doc.description = data.description.trim();
        if (typeof data.icon === "string" && data.icon.trim()) doc.icon = data.icon.trim();
        if (typeof data.active === "boolean") doc.active = data.active;
        if (typeof data.displayOrder === "number") doc.displayOrder = data.displayOrder;

        await doc.save();
        return mapAdminCategoryDto(doc.toObject());
    }

    async adminAddSubcategory(
        categoryId: string,
        data: { name: string; description?: string; active?: boolean }
    ): Promise<AdminCategoryDto> {
        await this.ensureCatalogueSeeded();
        const doc = await ServiceCategoryModel.findOne({
            $or: [{ categoryId }, { slug: categoryId }],
        });
        if (!doc) {
            throw new ApiError(404, "CATEGORY_NOT_FOUND", "Parent category not found.");
        }

        const name = data.name.trim();
        const slug = toSlug(name);
        if (!slug) {
            throw new ApiError(400, "INVALID_SUBCATEGORY", "Invalid subcategory name.");
        }

        const exists = doc.subcategories.some(
            (s) => s.slug === slug || s.name.trim().toLowerCase() === name.toLowerCase()
        );
        if (exists) {
            throw new ApiError(
                409,
                "SUBCATEGORY_EXISTS",
                `Subcategory "${name}" already exists under ${doc.name}.`
            );
        }

        doc.subcategories.push({
            id: `sub-${doc.slug}-${slug}-${Date.now().toString(36)}`,
            name,
            slug,
            description: data.description?.trim() || `${name} services under ${doc.name}.`,
            active: data.active !== false,
            services: [],
        });

        await doc.save();
        return mapAdminCategoryDto(doc.toObject());
    }

    async adminUpdateSubcategory(
        categoryId: string,
        subId: string,
        data: { name?: string; description?: string; active?: boolean }
    ): Promise<AdminCategoryDto> {
        await this.ensureCatalogueSeeded();
        const doc = await ServiceCategoryModel.findOne({
            $or: [{ categoryId }, { slug: categoryId }],
        });
        if (!doc) {
            throw new ApiError(404, "CATEGORY_NOT_FOUND", "Parent category not found.");
        }

        const sub = doc.subcategories.find((s) => s.id === subId || s.slug === subId);
        if (!sub) {
            throw new ApiError(404, "SUBCATEGORY_NOT_FOUND", "Subcategory not found under this category.");
        }

        if (typeof data.name === "string" && data.name.trim()) {
            const nextName = data.name.trim();
            const nextSlug = toSlug(nextName);
            const dup = doc.subcategories.some(
                (s) =>
                    s.id !== sub.id &&
                    (s.slug === nextSlug ||
                        s.name.trim().toLowerCase() === nextName.toLowerCase())
            );
            if (dup) {
                throw new ApiError(
                    409,
                    "SUBCATEGORY_EXISTS",
                    `Subcategory "${nextName}" already exists under ${doc.name}.`
                );
            }
            sub.name = nextName;
            sub.slug = nextSlug;
        }
        if (typeof data.description === "string") sub.description = data.description.trim();
        if (typeof data.active === "boolean") sub.active = data.active;

        await doc.save();
        return mapAdminCategoryDto(doc.toObject());
    }

    async adminAddService(
        categoryId: string,
        subId: string,
        data: {
            name: string;
            description: string;
            basePrice: number;
            estimatedDuration: string;
            keywords?: string[];
            active?: boolean;
        }
    ): Promise<AdminCategoryDto> {
        await this.ensureCatalogueSeeded();
        const doc = await ServiceCategoryModel.findOne({
            $or: [{ categoryId }, { slug: categoryId }],
        });
        if (!doc) {
            throw new ApiError(404, "CATEGORY_NOT_FOUND", "Parent category not found.");
        }

        const sub = doc.subcategories.find((s) => s.id === subId || s.slug === subId);
        if (!sub) {
            throw new ApiError(404, "SUBCATEGORY_NOT_FOUND", "Parent subcategory not found under this category.");
        }

        const name = data.name.trim();
        const slug = toSlug(name);
        if (!slug) {
            throw new ApiError(400, "INVALID_SERVICE", "Invalid service name.");
        }

        const dup = doc.subcategories.some((s) =>
            s.services.some(
                (svc) =>
                    svc.slug === slug ||
                    svc.name.trim().toLowerCase() === name.toLowerCase()
            )
        );
        if (dup) {
            throw new ApiError(
                409,
                "SERVICE_EXISTS",
                `Service "${name}" already exists under ${doc.name}.`
            );
        }

        sub.services.push({
            id: `svc-${doc.slug}-${slug}-${Date.now().toString(36)}`,
            name,
            slug,
            description: data.description.trim(),
            basePrice: Number(data.basePrice ?? 0),
            estimatedDuration: data.estimatedDuration?.trim() || "45-60 mins",
            active: data.active !== false,
            keywords: Array.isArray(data.keywords)
                ? data.keywords.map((k) => k.trim()).filter(Boolean)
                : [name.toLowerCase(), sub.name.toLowerCase(), doc.name.toLowerCase()],
        });

        await doc.save();
        return mapAdminCategoryDto(doc.toObject());
    }

    async adminUpdateService(
        categoryId: string,
        subId: string,
        svcId: string,
        data: {
            name?: string;
            description?: string;
            basePrice?: number;
            estimatedDuration?: string;
            keywords?: string[];
            active?: boolean;
        }
    ): Promise<AdminCategoryDto> {
        await this.ensureCatalogueSeeded();
        const doc = await ServiceCategoryModel.findOne({
            $or: [{ categoryId }, { slug: categoryId }],
        });
        if (!doc) {
            throw new ApiError(404, "CATEGORY_NOT_FOUND", "Parent category not found.");
        }

        const sub = doc.subcategories.find((s) => s.id === subId || s.slug === subId);
        if (!sub) {
            throw new ApiError(404, "SUBCATEGORY_NOT_FOUND", "Parent subcategory not found.");
        }

        const svc = sub.services.find((item) => item.id === svcId || item.slug === svcId);
        if (!svc) {
            throw new ApiError(404, "SERVICE_NOT_FOUND", "Service not found under this subcategory.");
        }

        if (typeof data.name === "string" && data.name.trim()) {
            const nextName = data.name.trim();
            const nextSlug = toSlug(nextName);
            const dup = doc.subcategories.some((s) =>
                s.services.some(
                    (item) =>
                        item.id !== svc.id &&
                        (item.slug === nextSlug ||
                            item.name.trim().toLowerCase() === nextName.toLowerCase())
                )
            );
            if (dup) {
                throw new ApiError(
                    409,
                    "SERVICE_EXISTS",
                    `Service "${nextName}" already exists under ${doc.name}.`
                );
            }
            svc.name = nextName;
            svc.slug = nextSlug;
        }

        if (typeof data.description === "string") svc.description = data.description.trim();
        if (typeof data.basePrice === "number") svc.basePrice = data.basePrice;
        if (typeof data.estimatedDuration === "string") {
            svc.estimatedDuration = data.estimatedDuration.trim();
        }
        if (Array.isArray(data.keywords)) {
            svc.keywords = data.keywords.map((k) => k.trim()).filter(Boolean);
        }
        if (typeof data.active === "boolean") svc.active = data.active;

        await doc.save();
        return mapAdminCategoryDto(doc.toObject());
    }

    async adminUpdateCategoryQuestions(
        categoryId: string,
        questions: CategoryQuestionRecord[]
    ): Promise<AdminCategoryDto> {
        await this.ensureCatalogueSeeded();
        const doc = await ServiceCategoryModel.findOne({
            $or: [{ categoryId }, { slug: categoryId }],
        });
        if (!doc) {
            throw new ApiError(404, "CATEGORY_NOT_FOUND", "Service category not found.");
        }

        doc.questions = questions.map((q, idx) => ({
            id: q.id?.trim() || `q-${doc.slug}-${idx + 1}-${Date.now().toString(36)}`,
            prompt: q.prompt.trim(),
            type: q.type,
            options: Array.isArray(q.options)
                ? q.options.map((o) => o.trim()).filter(Boolean)
                : undefined,
            required: Boolean(q.required),
            placeholder: q.placeholder?.trim() || undefined,
        }));

        await doc.save();
        return mapAdminCategoryDto(doc.toObject());
    }

    /**
     * Validate that a requested category / subcategory / service is currently active in the centralized catalogue.
     */
    async validateActiveServiceSelection(
        categoryInput: string,
        serviceNameInput?: string,
        subcategoryInput?: string
    ): Promise<{
        categoryId: string;
        categoryName: string;
        subcategoryId?: string;
        subcategoryName?: string;
        serviceId?: string;
        serviceName?: string;
        basePrice?: number;
    }> {
        await this.ensureCatalogueSeeded();
        const safeCat = new RegExp(`^${escapeQueryRegex(categoryInput.trim())}$`, "i");
        const rawDoc = await ServiceCategoryModel.findOne({
            $or: [{ categoryId: safeCat }, { slug: safeCat }, { name: safeCat }],
        }).lean();

        if (!rawDoc) {
            throw new ApiError(
                400,
                "SERVICE_UNAVAILABLE",
                "Selected service category is not available in the catalogue."
            );
        }

        const doc = await normalizeAndMigrateIfLegacy(rawDoc);
        if (doc.active === false) {
            throw new ApiError(
                400,
                "SERVICE_UNAVAILABLE",
                `The "${doc.name}" category is currently inactive.`
            );
        }

        const subs: SubcategoryRecord[] = Array.isArray(doc.subcategories)
            ? doc.subcategories
            : [];

        let matchedSub: SubcategoryRecord | undefined;
        if (subcategoryInput?.trim()) {
            const subNeedle = subcategoryInput.trim().toLowerCase();
            matchedSub = subs.find(
                (s) =>
                    s.id.toLowerCase() === subNeedle ||
                    s.slug.toLowerCase() === subNeedle ||
                    s.name.trim().toLowerCase() === subNeedle
            );
            if (matchedSub && matchedSub.active === false) {
                throw new ApiError(
                    400,
                    "SERVICE_UNAVAILABLE",
                    `The "${matchedSub.name}" subcategory is currently inactive.`
                );
            }
        }

        if (serviceNameInput?.trim()) {
            const svcNeedle = serviceNameInput.trim().toLowerCase();
            for (const sub of subs) {
                const svc = sub.services.find(
                    (item) =>
                        item.id.toLowerCase() === svcNeedle ||
                        item.slug.toLowerCase() === svcNeedle ||
                        item.name.trim().toLowerCase() === svcNeedle
                );
                if (svc) {
                    if (sub.active === false || svc.active === false) {
                        throw new ApiError(
                            400,
                            "SERVICE_UNAVAILABLE",
                            `The service "${svc.name}" is currently deactivated and unavailable for new requests.`
                        );
                    }
                    return {
                        categoryId: doc.categoryId,
                        categoryName: doc.name,
                        subcategoryId: sub.id,
                        subcategoryName: sub.name,
                        serviceId: svc.id,
                        serviceName: svc.name,
                        basePrice: svc.basePrice,
                    };
                }
            }
        }

        return {
            categoryId: doc.categoryId,
            categoryName: doc.name,
            subcategoryId: matchedSub?.id,
            subcategoryName: matchedSub?.name,
            basePrice: doc.startingPrice,
        };
    }
}

export interface AdminCategoryDto extends PublicCategoryDto {
    displayOrder: number;
    subcategoriesCount: number;
    servicesCount: number;
    activeServicesCount: number;
}

function toSlug(raw: string): string {
    return raw
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

function mapAdminCategoryDto(doc: any): AdminCategoryDto {
    const subs: PublicSubcategoryDto[] = Array.isArray(doc.subcategories)
        ? doc.subcategories.map((sub: any) => ({
              id: sub.id,
              name: sub.name,
              slug: sub.slug,
              description: sub.description || "",
              active: sub.active !== false,
              services: Array.isArray(sub.services)
                  ? sub.services.map((svc: any) => ({
                        id: svc.id,
                        name: svc.name,
                        slug: svc.slug,
                        description: svc.description || "",
                        basePrice: Number(svc.basePrice ?? 0),
                        estimatedDuration: svc.estimatedDuration || "45-60 mins",
                        active: svc.active !== false,
                        keywords: Array.isArray(svc.keywords) ? svc.keywords : [],
                    }))
                  : [],
          }))
        : [];

    const servicesCount = subs.reduce((sum, s) => sum + s.services.length, 0);
    const activeServicesCount = subs
        .filter((s) => s.active)
        .reduce(
            (sum, s) => sum + s.services.filter((svc) => svc.active).length,
            0
        );

    return {
        id: doc.categoryId,
        name: doc.name,
        slug: doc.slug,
        icon: doc.icon || "Zap",
        description: doc.description || "",
        startingPrice: Number(doc.startingPrice ?? 0),
        active: doc.active !== false,
        displayOrder: Number(doc.displayOrder ?? 1),
        subcategories: subs.map((s) => s.name),
        subcategoryDetails: subs,
        subcategoriesCount: subs.length,
        servicesCount,
        activeServicesCount,
        questions: Array.isArray(doc.questions) ? doc.questions : [],
    };
}

export const categoryService = new CategoryService();
