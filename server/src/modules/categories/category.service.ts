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
    async ensureCatalogueSeeded(): Promise<void> {
        const count = await ServiceCategoryModel.countDocuments();
        if (count > 0) return;

        await ServiceCategoryModel.insertMany(INITIAL_SERVICE_CATALOGUE, {
            ordered: false,
        }).catch(() => {
            // Concurrent boot safeguard on duplicate categoryId/slug
        });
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
}

export const categoryService = new CategoryService();
