import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { customerService } from "./customer.service.js";
import { customerController } from "./customer.controller.js";
import { UserModel } from "../users/user.model.js";
import { BookingModel } from "../providers/provider.model.js";
import { CustomerReviewModel } from "./customer.model.js";

function mockFindChain<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Batch 3 Backend Provider Discovery, Eligibility, Filtering & Detail", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("enforces VERIFIED + ACTIVE eligibility, computes distance, applies all 6 filters, and paginates", async () => {
        const p1 = new Types.ObjectId();
        const p2 = new Types.ObjectId();
        const p3 = new Types.ObjectId();

        const providerDocs = [
            {
                _id: p1,
                id: p1.toHexString(),
                fullName: "Subrata Karmakar",
                profilePhoto: { secureUrl: "https://cdn.example.com/p1.jpg" },
                location: {
                    city: "Dinhata",
                    district: "Cooch Behar",
                    state: "West Bengal",
                    pinCode: "736135",
                },
                providerProfile: {
                    mainCategory: "Electrician",
                    additionalCategories: ["AC Technician"],
                    skills: ["Inverter Setup", "MCB Diagnostic"],
                    yearsExperience: 7,
                    expectedCharges: 350,
                    serviceArea: "Dinhata Ward 1-10",
                    isAvailable: true,
                    availability: "available",
                    workingStart: "08:00",
                    workingEnd: "20:00",
                    kycStatus: "verified",
                    completedJobsCount: 15,
                    averageRating: 4.8,
                },
            },
            {
                _id: p2,
                id: p2.toHexString(),
                fullName: "Ratan Mondal",
                profilePhoto: { secureUrl: "" },
                location: {
                    city: "Cooch Behar Sadar",
                    district: "Cooch Behar",
                    state: "West Bengal",
                    pinCode: "736101",
                },
                providerProfile: {
                    mainCategory: "Electrician",
                    additionalCategories: [],
                    skills: ["Concealed Wiring"],
                    yearsExperience: 3,
                    expectedCharges: 600,
                    serviceArea: "Cooch Behar Town",
                    isAvailable: false,
                    availability: "unavailable",
                    kycStatus: "verified",
                    completedJobsCount: 4,
                    averageRating: 4.1,
                },
            },
            {
                _id: p3,
                id: p3.toHexString(),
                fullName: "Bikash Barman",
                profilePhoto: { secureUrl: "" },
                location: {
                    city: "Dinhata",
                    district: "Cooch Behar",
                    state: "West Bengal",
                    pinCode: "736135",
                },
                providerProfile: {
                    mainCategory: "Electrician",
                    additionalCategories: [],
                    skills: ["Fan Mount"],
                    yearsExperience: 2,
                    expectedCharges: 450,
                    serviceArea: "Dinhata",
                    isAvailable: true,
                    availability: "available",
                    kycStatus: "verified",
                    completedJobsCount: 2,
                    averageRating: 3.4,
                },
            },
        ];

        const findSpy = vi
            .spyOn(UserModel, "find")
            .mockReturnValue(mockFindChain(providerDocs) as never);
        vi.spyOn(CustomerReviewModel, "aggregate").mockResolvedValue([
            { _id: p1, avgRating: 4.8, reviewCount: 5 },
            { _id: p2, avgRating: 4.1, reviewCount: 2 },
            { _id: p3, avgRating: 3.4, reviewCount: 1 },
        ] as never);
        vi.spyOn(BookingModel, "aggregate").mockResolvedValue([
            { _id: p1, completedCount: 15 },
            { _id: p2, completedCount: 4 },
            { _id: p3, completedCount: 2 },
        ] as never);

        // Customer in Dinhata filtering nearby (<10km), >=4.0 rating, >=4 yrs, available, <=500
        const filteredRes = await customerService.discoverProfessionals({
            serviceType: "Electrician",
            location: "Dinhata (736135)",
            maxDistanceKm: 10,
            minRating: 4.0,
            minExperience: 4,
            availability: "available",
            maxPrice: 500,
            page: 1,
            limit: 2,
        });

        expect(findSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                role: "provider",
                status: "active",
                accountStatus: { $in: ["active", null] },
                approvalStatus: { $in: ["approved", null] },
                "providerProfile.kycStatus": "verified",
            })
        );
        expect(filteredRes.items).toHaveLength(1);
        expect(filteredRes.items[0]).toMatchObject({
            fullName: "Subrata Karmakar",
            kycVerified: true,
            isAvailable: true,
            distanceKm: 0,
            averageRating: 4.8,
        });

        // Verify pagination slicing across all 3 results sorted by charges
        const paged1 = await customerService.discoverProfessionals({
            serviceType: "Electrician",
            location: "Dinhata (736135)",
            sortBy: "charges",
            page: 1,
            limit: 2,
        });
        expect(paged1.items.map((p) => p.fullName)).toEqual([
            "Subrata Karmakar",
            "Bikash Barman",
        ]);
        expect(paged1.pagination).toEqual({
            page: 1,
            limit: 2,
            total: 3,
            totalPages: 2,
            hasNextPage: true,
            hasPrevPage: false,
        });

        const paged2 = await customerService.discoverProfessionals({
            serviceType: "Electrician",
            location: "Dinhata (736135)",
            sortBy: "charges",
            page: 2,
            limit: 2,
        });
        expect(paged2.items.map((p) => p.fullName)).toEqual(["Ratan Mondal"]);
        expect(paged2.items[0].distanceKm).toBeGreaterThan(15);
        expect(paged2.pagination.hasNextPage).toBe(false);
        expect(paged2.pagination.hasPrevPage).toBe(true);
    });

    it("returns full eligible provider details + real reviews and rejects unverified/invalid providers", async () => {
        await expect(
            customerService.getProfessionalById("invalid-id")
        ).rejects.toMatchObject({ statusCode: 404, code: "PROVIDER_NOT_FOUND" });

        const missingId = new Types.ObjectId().toHexString();
        vi.spyOn(UserModel, "findOne").mockResolvedValue(null as never);
        await expect(
            customerService.getProfessionalById(missingId)
        ).rejects.toMatchObject({ statusCode: 404, code: "PROVIDER_NOT_FOUND" });

        const provId = new Types.ObjectId();
        const findOneSpy = vi.spyOn(UserModel, "findOne").mockResolvedValue({
            _id: provId,
            id: provId.toHexString(),
            fullName: "Kamal Roy",
            profilePhoto: { secureUrl: "https://cdn.example.com/kamal.jpg" },
            createdAt: new Date("2026-08-01T10:00:00.000Z"),
            location: {
                city: "Cooch Behar Sadar",
                district: "Cooch Behar",
                state: "West Bengal",
                pinCode: "736101",
            },
            providerProfile: {
                mainCategory: "Plumber",
                additionalCategories: [],
                skills: ["CPVC Pipeline", "Tank Float Valve"],
                bio: "Experienced sanitaryware specialist.",
                yearsExperience: 6,
                expectedCharges: 320,
                serviceArea: "Cooch Behar Ward 1-20",
                isAvailable: true,
                availability: "available",
                workingStart: "08:30",
                workingEnd: "19:30",
                kycStatus: "verified",
            },
        } as never);

        vi.spyOn(CustomerReviewModel, "find").mockReturnValue(
            mockFindChain([
                {
                    _id: new Types.ObjectId(),
                    reviewId: "REV-101",
                    bookingId: "BK-801",
                    customerName: "Anirban Sen",
                    serviceName: "Tap Replacement",
                    rating: 5,
                    comment: "Punctual and clean workmanship.",
                    verifiedBooking: true,
                    createdAt: new Date("2026-11-15T10:00:00.000Z"),
                },
            ]) as never
        );
        vi.spyOn(BookingModel, "countDocuments").mockResolvedValue(9 as never);

        const detail = await customerService.getProfessionalById(provId.toHexString(), {
            pinCode: "736135",
        });

        expect(findOneSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                _id: provId.toHexString(),
                role: "provider",
                status: "active",
                "providerProfile.kycStatus": "verified",
            })
        );
        expect(detail).toMatchObject({
            id: provId.toHexString(),
            fullName: "Kamal Roy",
            kycVerified: true,
            completedJobsCount: 9,
            averageRating: 5,
            reviewCount: 1,
            workingStart: "08:30",
            workingEnd: "19:30",
        });
        expect(detail.distanceKm).toBeGreaterThan(15);
        expect(detail.reviews).toHaveLength(1);
        expect(detail.reviews[0].customerName).toBe("Anirban Sen");
    });

    it("supports paginated and non-paginated queries in customerController", async () => {
        const reqPaged = {
            query: {
                category: "Plumber",
                minRating: "4",
                maxDistanceKm: "15",
                page: "2",
                limit: "6",
                paginated: "true",
            },
        } as any;
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnValue({ json }) } as any;
        const next = vi.fn();

        const discoverSpy = vi
            .spyOn(customerService, "discoverProfessionals")
            .mockResolvedValue({
                items: [],
                pagination: {
                    page: 2,
                    limit: 6,
                    total: 0,
                    totalPages: 1,
                    hasNextPage: false,
                    hasPrevPage: true,
                },
            });

        await customerController.getProfessionals(reqPaged, res, next);
        expect(discoverSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                category: "Plumber",
                minRating: 4,
                maxDistanceKm: 15,
                page: 2,
                limit: 6,
            })
        );
        expect(res.status).toHaveBeenCalledWith(200);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                data: expect.objectContaining({ pagination: expect.any(Object) }),
            })
        );
    });
});
