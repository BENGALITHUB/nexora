import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceCategoryModel } from "./category.model.js";
import { INITIAL_SERVICE_CATALOGUE } from "./category.seed.js";
import { categoryService } from "./category.service.js";

function cloneCatalogue() {
    return JSON.parse(JSON.stringify(INITIAL_SERVICE_CATALOGUE)) as typeof INITIAL_SERVICE_CATALOGUE;
}

describe("Centralized Admin-Controlled Service Catalogue", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("ensures every one of the 7 initial categories includes an active 'Other' subcategory", () => {
        expect(INITIAL_SERVICE_CATALOGUE).toHaveLength(7);
        for (const cat of INITIAL_SERVICE_CATALOGUE) {
            const otherSub = cat.subcategories.find((sub) => sub.name.toLowerCase() === "other");
            expect(otherSub, `Category "${cat.name}" must support Other`).toBeDefined();
            expect(otherSub?.active).toBe(true);
            expect(otherSub?.services.length).toBeGreaterThan(0);
        }
    });

    it("filters active, inactive, and searched records in adminListCategories", async () => {
        const docs = cloneCatalogue();
        docs[1].active = false; // Deactivate Plumber for test

        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(docs.length as never);
        vi.spyOn(ServiceCategoryModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnThis(),
            lean: vi.fn().mockResolvedValue(docs),
        } as never);

        const inactiveOnly = await categoryService.adminListCategories({ status: "inactive" });
        expect(inactiveOnly).toHaveLength(1);
        expect(inactiveOnly[0].name).toBe("Plumber");

        const searchResult = await categoryService.adminListCategories({
            search: "Electrician",
            status: "active",
        });
        expect(searchResult.some((c) => c.name === "Electrician")).toBe(true);
        expect(searchResult.every((c) => c.active)).toBe(true);
    });

    it("prevents duplicate category creation and automatically attaches an 'Other' subcategory", async () => {
        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(7 as never);
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue({ categoryId: "cat-electrician", name: "Electrician" }),
        } as never);

        await expect(
            categoryService.adminCreateCategory({
                name: "Electrician",
                startingPrice: 250,
                description: "Duplicate category test",
            })
        ).rejects.toMatchObject({ statusCode: 409 });

        vi.spyOn(ServiceCategoryModel, "findOne")
            .mockReturnValueOnce({
                lean: vi.fn().mockResolvedValue(null),
            } as never)
            .mockReturnValueOnce({
                sort: vi.fn().mockReturnThis(),
                select: vi.fn().mockReturnThis(),
                lean: vi.fn().mockResolvedValue({ displayOrder: 7 }),
            } as never);

        const createSpy = vi
            .spyOn(ServiceCategoryModel, "create")
            .mockImplementation(async (doc: unknown) => ({
                toObject: () => doc,
            }) as never);

        const created = await categoryService.adminCreateCategory({
            name: "Solar & Inverter",
            startingPrice: 0,
            description: "Solar panel diagnostics and inverter maintenance",
            subcategories: ["Inverter Repair"],
        });

        expect(createSpy).toHaveBeenCalledTimes(1);
        expect(created.startingPrice).toBe(0);
        expect(created.subcategories).toContain("Other");
    });

    it("rejects duplicate subcategories and missing parent category on adminAddSubcategory", async () => {
        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(7 as never);
        vi.spyOn(ServiceCategoryModel, "findOne").mockResolvedValueOnce(null as never);

        await expect(
            categoryService.adminAddSubcategory("missing-cat", { name: "Testing" })
        ).rejects.toMatchObject({ statusCode: 404 });

        const doc = {
            ...cloneCatalogue()[0],
            save: vi.fn().mockResolvedValue(undefined),
            toObject() {
                return this;
            },
        };
        vi.spyOn(ServiceCategoryModel, "findOne").mockResolvedValueOnce(doc as never);

        await expect(
            categoryService.adminAddSubcategory(doc.categoryId, { name: doc.subcategories[0].name })
        ).rejects.toMatchObject({ statusCode: 409 });
    });

    it("rejects missing subcategory and duplicate services on adminAddService, allowing basePrice 0", async () => {
        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(7 as never);
        const doc = {
            ...cloneCatalogue()[0],
            save: vi.fn().mockResolvedValue(undefined),
            toObject() {
                return this;
            },
        };
        vi.spyOn(ServiceCategoryModel, "findOne").mockResolvedValue(doc as never);

        await expect(
            categoryService.adminAddService(doc.categoryId, "missing-sub", {
                name: "Test Service",
                description: "Desc",
                basePrice: 100,
                estimatedDuration: "1 hour",
            })
        ).rejects.toMatchObject({ statusCode: 404 });

        const targetSub = doc.subcategories[0];
        await expect(
            categoryService.adminAddService(doc.categoryId, targetSub.id, {
                name: targetSub.services[0].name,
                description: "Duplicate",
                basePrice: 100,
                estimatedDuration: "1 hour",
            })
        ).rejects.toMatchObject({ statusCode: 409 });

        const updated = await categoryService.adminAddService(doc.categoryId, targetSub.id, {
            name: "Custom Solar Earthing",
            description: "Price on request inspection",
            basePrice: 0,
            estimatedDuration: "1 - 2 hours",
        });

        const addedSvc = updated.subcategoryDetails[0].services.find(
            (s) => s.name === "Custom Solar Earthing"
        );
        expect(addedSvc).toBeDefined();
        expect(addedSvc?.basePrice).toBe(0);
    });

    it("validates active category/subcategory/service and blocks deactivated items for new requests", async () => {
        const docs = cloneCatalogue();
        docs[0].subcategories[0].services[0].active = false;
        docs[0].subcategories[1].active = false;
        docs[2].active = false;

        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(docs.length as never);

        // 1. Inactive category blocked
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue(docs[2]),
        } as never);
        await expect(
            categoryService.validateActiveServiceSelection(docs[2].name)
        ).rejects.toMatchObject({ statusCode: 400, code: "SERVICE_UNAVAILABLE" });

        // 2. Inactive subcategory blocked
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue(docs[0]),
        } as never);
        await expect(
            categoryService.validateActiveServiceSelection(
                docs[0].name,
                undefined,
                docs[0].subcategories[1].name
            )
        ).rejects.toMatchObject({ statusCode: 400, code: "SERVICE_UNAVAILABLE" });

        // 3. Inactive service blocked
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue(docs[0]),
        } as never);
        await expect(
            categoryService.validateActiveServiceSelection(
                docs[0].name,
                docs[0].subcategories[0].services[0].name,
                docs[0].subcategories[0].name
            )
        ).rejects.toMatchObject({ statusCode: 400, code: "SERVICE_UNAVAILABLE" });

        // 4. Active service succeeds
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue(docs[1]),
        } as never);
        const valid = await categoryService.validateActiveServiceSelection(
            docs[1].name,
            docs[1].subcategories[0].services[0].name,
            docs[1].subcategories[0].name
        );
        expect(valid.categoryName).toBe(docs[1].name);
        expect(valid.serviceName).toBe(docs[1].subcategories[0].services[0].name);
    });
});
