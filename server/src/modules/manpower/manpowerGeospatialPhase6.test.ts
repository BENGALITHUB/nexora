import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { createManpowerSchema } from "./manpower.validation.js";
import { manpowerService } from "./manpower.service.js";
import {
    ManpowerAssignmentModel,
    ManpowerOfferModel,
    ManpowerRequirementModel,
    RequirementStatusHistoryModel,
} from "./manpower.model.js";
import { BookingModel, ProviderNotificationModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";

function mockQuery<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        populate: vi.fn().mockReturnThis(),
        session: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Google Maps Phase 6 — Manpower Work-Site Maps & Geographic Analytics", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(RequirementStatusHistoryModel, "create").mockResolvedValue({} as never);
    });

    it("validates work-site formattedAddress, placeId, and paired coordinates in createManpowerSchema", () => {
        const valid = createManpowerSchema.safeParse({
            workTitle: "Warehouse Loading Crew",
            category: "General Helper / Labour",
            description: "Need 4 helpers for shifting cartons at warehouse.",
            numWorkers: 4,
            address: "Sector V, Salt Lake",
            formattedAddress: "Sector V, Salt Lake, Kolkata 700091, India",
            placeId: "ChIJManpowerSite1",
            city: "Kolkata",
            pinCode: "700091",
            latitude: 22.5726,
            longitude: 88.4318,
            requiredDate: "2026-12-25",
            durationDays: 2,
            dailyWagePerWorker: 600,
            budgetEstimated: 4800,
        });
        expect(valid.success).toBe(true);

        const missingLng = createManpowerSchema.safeParse({
            workTitle: "Warehouse Loading Crew",
            category: "General Helper / Labour",
            description: "Need 4 helpers for shifting cartons at warehouse.",
            numWorkers: 4,
            address: "Sector V, Salt Lake",
            latitude: 22.5726,
            requiredDate: "2026-12-25",
            dailyWagePerWorker: 600,
            budgetEstimated: 4800,
        });
        expect(missingLng.success).toBe(false);

        const zeroCoords = createManpowerSchema.safeParse({
            workTitle: "Warehouse Loading Crew",
            category: "General Helper / Labour",
            description: "Need 4 helpers for shifting cartons at warehouse.",
            numWorkers: 4,
            address: "Sector V, Salt Lake",
            latitude: 0,
            longitude: 0,
            requiredDate: "2026-12-25",
            dailyWagePerWorker: 600,
            budgetEstimated: 4800,
        });
        expect(zeroCoords.success).toBe(false);
    });

    it("persists GeoJSON [longitude, latitude], formattedAddress, and placeId in createRequirement", async () => {
        const customerId = new Types.ObjectId();
        vi.spyOn(UserModel, "findById").mockReturnValue(
            mockQuery({
                _id: customerId,
                role: "customer",
                fullName: "Rohan Mehta",
                mobile: "9876543210",
                email: "rohan@example.com",
                location: { city: "Kolkata" },
            }) as never
        );
        vi.spyOn(UserModel, "find").mockReturnValue(mockQuery([]) as never);

        const createSpy = vi
            .spyOn(ManpowerRequirementModel, "create")
            .mockImplementation(async (doc: any) => ({
                ...doc,
                toObject: () => doc,
            }) as never);

        const created = await manpowerService.createRequirement(customerId.toString(), {
            workTitle: "Site Electrical Setup",
            category: "Electrician",
            description: "Temporary wiring for commercial exhibition.",
            numWorkers: 3,
            address: "Eco Park, New Town",
            formattedAddress: "Eco Park, New Town, Kolkata 700156",
            placeId: "ChIJEcoPark",
            city: "Kolkata",
            pinCode: "700156",
            latitude: 22.6012,
            longitude: 88.4671,
            requiredDate: "2026-12-28",
            durationDays: 1,
            dailyWagePerWorker: 800,
            budgetEstimated: 2400,
        });

        expect(createSpy).toHaveBeenCalledTimes(1);
        expect(created.location).toEqual({
            type: "Point",
            coordinates: [88.4671, 22.6012],
        });
        expect(created.formattedAddress).toBe("Eco Park, New Town, Kolkata 700156");
        expect(created.placeId).toBe("ChIJEcoPark");
    });

    it("filters eligible workers by geospatial round band, coverage radius, and booking conflicts", async () => {
        vi.spyOn(ManpowerRequirementModel, "findOne").mockReturnValue(
            mockQuery({
                requirementId: "MPR-2026-111111",
                workTitle: "Site Labour",
                category: "General Helper / Labour",
                requiredSkills: ["Lifting"],
                address: "Park Street, Kolkata",
                latitude: 22.5726,
                longitude: 88.3639,
                location: { type: "Point", coordinates: [88.3639, 22.5726] },
                requiredDate: "2026-12-28",
                durationDays: 1,
            }) as never
        );

        const nearWorkerId = new Types.ObjectId();
        const smallRadiusWorkerId = new Types.ObjectId();
        const bookedWorkerId = new Types.ObjectId();

        vi.spyOn(UserModel, "aggregate").mockRejectedValue(new Error("Fallback to find"));
        vi.spyOn(UserModel, "find").mockImplementation((query: any) => {
            if (query?.role === "admin") return mockQuery([]) as never;
            return mockQuery([
                {
                    _id: nearWorkerId,
                    fullName: "Near Worker (3km)",
                    mobile: "9000000001",
                    location: { city: "Kolkata" },
                    providerProfile: {
                        mainCategory: "General Helper / Labour",
                        skills: ["Lifting"],
                        travelRadiusKm: 10,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.393, 22.5726] }, // ~3km
                    },
                },
                {
                    _id: smallRadiusWorkerId,
                    fullName: "Small Radius Worker (8km, 5km radius)",
                    mobile: "9000000002",
                    location: { city: "Kolkata" },
                    providerProfile: {
                        mainCategory: "General Helper / Labour",
                        skills: ["Lifting"],
                        travelRadiusKm: 5,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.442, 22.5726] }, // ~8km
                    },
                },
                {
                    _id: bookedWorkerId,
                    fullName: "Conflicted Worker",
                    mobile: "9000000003",
                    location: { city: "Kolkata" },
                    providerProfile: {
                        mainCategory: "General Helper / Labour",
                        skills: ["Lifting"],
                        travelRadiusKm: 15,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.38, 22.5726] },
                    },
                },
            ]) as never;
        });

        vi.spyOn(ManpowerOfferModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(ManpowerAssignmentModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(
            mockQuery([{ providerId: bookedWorkerId }]) as never
        );

        const res = await manpowerService.findEligibleWorkers("MPR-2026-111111", { round: 1 });
        expect(res.missingCoordinates).toBe(false);
        expect(res.eligibleWorkers.map((w) => w.id)).toEqual([String(nearWorkerId)]);
        expect(res.eligibleWorkers[0]?.roundBand).toBe(1);
    });

    it("computes real MongoDB aggregation geographic analytics and coverage gaps", async () => {
        vi.spyOn(ManpowerRequirementModel, "aggregate").mockResolvedValue([
            {
                _id: "Dinhata",
                requirementsCount: 3,
                activeWorkSites: 2,
                workersRequested: 12,
                workersAssigned: 4,
            },
        ] as never);
        vi.spyOn(UserModel, "aggregate").mockResolvedValue([
            {
                _id: "Dinhata",
                totalVerifiedWorkers: 6,
                availableEligibleWorkers: 5,
            },
        ] as never);
        vi.spyOn(ManpowerAssignmentModel, "countDocuments").mockResolvedValue(4 as never);
        vi.spyOn(ManpowerRequirementModel, "countDocuments").mockResolvedValue(1 as never);

        const analytics = await manpowerService.adminGetGeographicAnalytics();
        expect(analytics.summary.activeWorkSites).toBe(2);
        expect(analytics.summary.totalDeployedWorkers).toBe(4);
        expect(analytics.summary.unfilledManpowerDemand).toBe(8);
        expect(analytics.summary.availableEligibleWorkers).toBe(5);
        expect(analytics.coverageGaps).toHaveLength(1);
        expect(analytics.coverageGaps[0]?.coverageGap).toBe(3);
    });
});
