import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { matchingService } from "./matching.service.js";
import { UserModel } from "../users/user.model.js";
import { BookingModel, ServiceOfferModel } from "../providers/provider.model.js";
import { MatchingEngineHealthModel } from "./matching.model.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";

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

describe("Google Maps Phase 4 — Admin Provider Matching Map APIs", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            matching: {
                maxDispatchCandidates: 3,
                providerTimeoutSeconds: 180,
                autoRetryDispatch: true,
                primaryRadiusKm: 5,
                secondaryRadiusKm: 10,
                tertiaryRadiusKm: 20,
            },
        } as never);
    });

    it("returns provider map coordinates only when includeAdminMapCoordinates is true and never exposes private home address", async () => {
        const providerId = new Types.ObjectId();
        vi.spyOn(UserModel, "find").mockReturnValue(
            mockQuery([
                {
                    _id: providerId,
                    fullName: "Subham Das",
                    mobile: "9000000099",
                    location: {
                        address: "Private Home Flat 4B, Secret Lane",
                        city: "Kolkata",
                    },
                    providerProfile: {
                        mainCategory: "Electrician",
                        skills: ["Wiring"],
                        serviceArea: "Salt Lake",
                        workingAddress: "Private Working Address 99",
                        travelRadiusKm: 12,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.41, 22.58] },
                    },
                },
            ]) as never
        );
        vi.spyOn(BookingModel, "find").mockReturnValue(mockQuery([]) as never);

        const offer = {
            offerId: "REQ-MAP-01",
            category: "Electrician",
            serviceName: "Wiring",
            latitude: 22.5726,
            longitude: 88.3639,
            requestedDate: "2026-12-22",
            preferredTime: "11:00",
        };

        const publicRes = await matchingService.discoverEligibleProviders(offer);
        expect(publicRes.candidates[0]?.latitude).toBeUndefined();
        expect(publicRes.candidates[0]?.longitude).toBeUndefined();

        const adminRes = await matchingService.discoverEligibleProviders(offer, {
            includeAdminMapCoordinates: true,
        });
        expect(adminRes.candidates[0]?.latitude).toBe(22.58);
        expect(adminRes.candidates[0]?.longitude).toBe(88.41);
        expect(adminRes.candidates[0]?.eligibilityReason).toBe("Eligible for dispatch");
        expect((adminRes.candidates[0] as any)?.workingAddress).toBeUndefined();
        expect((adminRes.candidates[0] as any)?.address).toBeUndefined();
    });

    it("includes request coordinates and missingCoordinates flag in getOverview feeds", async () => {
        vi.spyOn(MatchingEngineHealthModel, "findOne").mockReturnValue(
            mockQuery({
                key: "primary",
                isRunning: true,
                status: "HEALTHY",
                workerId: "pid-1",
                failedJobsCount: 0,
                totalCycles: 10,
                totalExpiredProcessed: 1,
                totalEscalations: 0,
            }) as never
        );
        vi.spyOn(ServiceOfferModel, "find").mockReturnValue(
            mockQuery([
                {
                    offerId: "REQ-MAP-02",
                    serviceName: "AC Service",
                    category: "AC & Appliance",
                    customerName: "Riya",
                    address: "Ballygunge, Kolkata",
                    latitude: 22.528,
                    longitude: 88.365,
                    requestedDate: "2026-12-22",
                    preferredTime: "14:00",
                    dispatchStatus: "OFFER_SENT",
                    matchingMeta: { currentRound: 1, radiusTierKm: 5 },
                    dispatchOffers: [],
                    history: [],
                },
            ]) as never
        );
        vi.spyOn(ServiceOfferModel, "countDocuments").mockResolvedValue(0 as never);

        const overview = await matchingService.getOverview();
        expect(overview.feeds).toHaveLength(1);
        expect(overview.feeds[0]?.latitude).toBe(22.528);
        expect(overview.feeds[0]?.longitude).toBe(88.365);
        expect(overview.feeds[0]?.missingCoordinates).toBe(false);
    });
});
