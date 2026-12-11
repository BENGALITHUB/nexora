import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceCategoryModel } from "./category.model.js";
import { INITIAL_SERVICE_CATALOGUE } from "./category.seed.js";
import { categoryService } from "./category.service.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import { locationService } from "../locations/location.service.js";
import { locationController } from "../locations/location.controller.js";

function mockChain<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
    };
}

describe("Batch 2 Backend Service Catalogue & Location Serviceability", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("seeds all seven initial NEXORA categories and filters out inactive categories, subcategories, and services", async () => {
        expect(INITIAL_SERVICE_CATALOGUE).toHaveLength(7);

        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(0 as never);
        const insertSpy = vi
            .spyOn(ServiceCategoryModel, "insertMany")
            .mockResolvedValue([] as never);

        const seededPlusInactive = [
            ...INITIAL_SERVICE_CATALOGUE.slice(0, 2).map((cat, idx) =>
                idx === 0
                    ? {
                          ...cat,
                          subcategories: [
                              ...cat.subcategories.slice(0, 1).map((sub) => ({
                                  ...sub,
                                  services: [
                                      ...sub.services,
                                      {
                                          id: "svc-inactive",
                                          name: "Hidden Service",
                                          slug: "hidden-service",
                                          description: "Inactive",
                                          basePrice: 100,
                                          estimatedDuration: "10 mins",
                                          active: false,
                                          keywords: [],
                                      },
                                  ],
                              })),
                              {
                                  id: "sub-inactive",
                                  name: "Hidden Subcategory",
                                  slug: "hidden-subcategory",
                                  description: "Inactive sub",
                                  active: false,
                                  services: [],
                              },
                          ],
                      }
                    : cat
            ),
        ];

        vi.spyOn(ServiceCategoryModel, "find").mockReturnValue(
            mockChain(seededPlusInactive) as never
        );

        const catalogue = await categoryService.getActiveCatalogue();
        expect(insertSpy).toHaveBeenCalledWith(INITIAL_SERVICE_CATALOGUE, {
            ordered: false,
        });
        expect(catalogue).toHaveLength(2);
        expect(catalogue[0].subcategories).not.toContain("Hidden Subcategory");
        expect(
            catalogue[0].subcategoryDetails[0].services.map((s) => s.name)
        ).not.toContain("Hidden Service");
        expect(catalogue[0].questions.length).toBeGreaterThan(0);
    });

    it("navigates category detail by slug and executes keyword search across services", async () => {
        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(7 as never);
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(INITIAL_SERVICE_CATALOGUE[0]),
        } as never);

        const detail = await categoryService.getCategoryBySlugOrId("electrician");
        expect(detail.name).toBe("Electrician");
        expect(detail.subcategoryDetails.length).toBeGreaterThan(0);
        expect(detail.questions.length).toBeGreaterThan(0);

        vi.spyOn(ServiceCategoryModel, "find").mockReturnValue(
            mockChain(INITIAL_SERVICE_CATALOGUE) as never
        );
        const searchRes = await categoryService.searchCatalogue("inverter");
        expect(searchRes.services.length).toBeGreaterThanOrEqual(2);
        expect(searchRes.services[0].categoryName).toBe("Electrician");

        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(null),
        } as never);
        await expect(
            categoryService.getCategoryBySlugOrId("nonexistent")
        ).rejects.toMatchObject({ statusCode: 404, code: "CATEGORY_NOT_FOUND" });
    });

    it("upgrades legacy string-only subcategory documents cleanly without failing", async () => {
        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(7 as never);
        const updateSpy = vi
            .spyOn(ServiceCategoryModel, "updateOne")
            .mockResolvedValue({ modifiedCount: 1 } as never);
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue({
                _id: "legacy-id",
                categoryId: "cat-electrician",
                name: "Electrician",
                slug: "electrician",
                icon: "Zap",
                description: "Electrical work",
                startingPrice: 350,
                subcategories: ["Concealed Conduit Wiring", "Inverter & Battery Setup"],
            }),
        } as never);

        const upgraded = await categoryService.getCategoryBySlugOrId("electrician");
        expect(updateSpy).toHaveBeenCalled();
        expect(upgraded.subcategoryDetails.length).toBeGreaterThanOrEqual(4);
        expect(upgraded.subcategoryDetails[0].services.length).toBeGreaterThanOrEqual(1);
        expect(upgraded.questions.length).toBeGreaterThanOrEqual(2);
    });

    it("checks PIN codes, searches areas, and resolves GPS / Map / Manual locations with clear unsupported feedback", async () => {
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            locations: {
                supportedDistricts: [
                    {
                        id: "loc-coochbehar",
                        name: "Cooch Behar Sadar",
                        state: "West Bengal",
                        active: true,
                        pincodes: ["736101", "736170"],
                        serviceRadiusKm: 15,
                    },
                    {
                        id: "loc-dinhata",
                        name: "Dinhata",
                        state: "West Bengal",
                        active: true,
                        pincodes: ["736135"],
                        serviceRadiusKm: 12,
                    },
                ],
            },
        } as never);

        const supportedPin = await locationService.checkPinCodeSupport("736101");
        expect(supportedPin.supported).toBe(true);
        expect(supportedPin.label).toBe("Cooch Behar Sadar (736101)");

        const indiaWidePin = await locationService.checkPinCodeSupport("700001");
        expect(indiaWidePin.supported).toBe(true);
        expect(indiaWidePin.message).toMatch(/serviceable across India/i);

        const unsupportedPin = await locationService.checkPinCodeSupport("000001");
        expect(unsupportedPin.supported).toBe(false);
        expect(unsupportedPin.message).toMatch(/not yet available.*000001/i);

        const searchOk = await locationService.searchSupportedLocations("Dinhata");
        expect(searchOk.supported).toBe(true);
        expect(searchOk.results).toHaveLength(1);

        const searchNone = await locationService.searchSupportedLocations("Kolkata");
        expect(searchNone.supported).toBe(false);
        expect(searchNone.message).toMatch(/currently not available.*Kolkata/i);

        const gpsDinhata = await locationService.resolveLocation({
            mode: "gps",
            latitude: 26.1336,
            longitude: 89.4694,
        });
        expect(gpsDinhata.supported).toBe(true);
        expect(gpsDinhata.city).toBe("Dinhata");

        const mapOutside = await locationService.resolveLocation({
            mode: "map",
            latitude: 22.5726,
            longitude: 88.3639,
        });
        expect(mapOutside.supported).toBe(false);
        expect(mapOutside.nearestSupported).toBeTruthy();
        expect(mapOutside.message).toMatch(/outside our supported service areas/i);

        const manualUnsupported = await locationService.resolveLocation({
            mode: "manual",
            addressLine: "Salt Lake Sector V",
            city: "Kolkata",
            pinCode: "700091",
        });
        expect(manualUnsupported.supported).toBe(false);
    });

    it("rejects malformed PIN code queries with 400 INVALID_PIN_CODE in locationController", async () => {
        const req = { query: { pinCode: "123" } } as any;
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
        const next = vi.fn();
        await locationController.checkPinCode(req, res, next);
        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({ statusCode: 400, code: "INVALID_PIN_CODE" })
        );
    });
});
