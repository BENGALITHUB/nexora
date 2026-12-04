import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { matchingService } from "./matching.service.js";
import { providerService } from "../providers/provider.service.js";
import { UserModel } from "../users/user.model.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
} from "../providers/provider.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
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

describe("Google Maps Phase 3 — Geospatial Provider Matching Engine", () => {
    const customerLat = 22.5726;
    const customerLng = 88.3639;

    const baseOffer = {
        _id: new Types.ObjectId(),
        offerId: "REQ-PHASE3-01",
        customerId: new Types.ObjectId(),
        customerName: "Ananya Roy",
        category: "Electrician",
        serviceName: "AC & Inverter Wiring",
        description: "Inverter wiring check",
        address: "Park Street, Kolkata",
        latitude: customerLat,
        longitude: customerLng,
        locationCoords: { type: "Point", coordinates: [customerLng, customerLat] },
        requestedDate: "2026-12-20",
        preferredTime: "10:00",
        reviewStatus: "APPROVED",
        dispatchStatus: "APPROVED",
        status: "PENDING",
    };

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
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
    });

    it("enforces non-overlapping Round 1 (0–5 km), Round 2 (5–10 km), Round 3 (10–20 km), and provider coverage radius", async () => {
        const pWithin3km = {
            _id: new Types.ObjectId(),
            fullName: "Ravi (3km)",
            mobile: "9000000001",
            location: { city: "Kolkata" },
            providerProfile: {
                mainCategory: "Electrician",
                skills: ["Inverter"],
                travelRadiusKm: 10,
                isAvailable: true,
                coordinates: { type: "Point", coordinates: [88.393, 22.5726] }, // ~3.0 km
            },
        };
        const p8kmSmallRadius = {
            _id: new Types.ObjectId(),
            fullName: "Suman (8km, 5km radius)",
            mobile: "9000000002",
            location: { city: "Kolkata" },
            providerProfile: {
                mainCategory: "Electrician",
                skills: ["Inverter"],
                travelRadiusKm: 5,
                isAvailable: true,
                coordinates: { type: "Point", coordinates: [88.442, 22.5726] }, // ~8.0 km
            },
        };
        const p8kmLargeRadius = {
            _id: new Types.ObjectId(),
            fullName: "Karan (8km, 15km radius)",
            mobile: "9000000003",
            location: { city: "Kolkata" },
            providerProfile: {
                mainCategory: "Electrician",
                skills: ["Inverter"],
                travelRadiusKm: 15,
                isAvailable: true,
                coordinates: { type: "Point", coordinates: [88.442, 22.5726] }, // ~8.0 km
            },
        };
        const p25kmFar = {
            _id: new Types.ObjectId(),
            fullName: "Far Provider (25km)",
            mobile: "9000000004",
            location: { city: "Kolkata" },
            providerProfile: {
                mainCategory: "Electrician",
                skills: ["Inverter"],
                travelRadiusKm: 30,
                isAvailable: true,
                coordinates: { type: "Point", coordinates: [88.607, 22.5726] }, // ~25.0 km
            },
        };

        vi.spyOn(UserModel, "aggregate").mockRejectedValue(new Error("Mock fallback to find"));
        vi.spyOn(UserModel, "find").mockReturnValue(
            mockQuery([pWithin3km, p8kmSmallRadius, p8kmLargeRadius, p25kmFar]) as never
        );
        vi.spyOn(BookingModel, "find").mockReturnValue(mockQuery([]) as never);

        const r1 = await matchingService.discoverEligibleProviders(baseOffer, {
            availableOnly: true,
            round: 1,
            requireValidCoordinates: true,
        });
        expect(r1.missingCoordinates).toBe(false);
        expect(r1.candidates.map((c) => c.name)).toEqual(["Ravi (3km)"]);
        expect(r1.candidates[0]?.roundBand).toBe(1);

        const r2 = await matchingService.discoverEligibleProviders(baseOffer, {
            availableOnly: true,
            round: 2,
            requireValidCoordinates: true,
        });
        // pWithin3km is in R1 (excluded from R2), p8kmSmallRadius has 5km radius (excluded), p25kmFar is >20km (excluded)
        expect(r2.candidates.map((c) => c.name)).toEqual(["Karan (8km, 15km radius)"]);
        expect(r2.candidates[0]?.roundBand).toBe(2);

        const r3 = await matchingService.discoverEligibleProviders(baseOffer, {
            availableOnly: true,
            round: 3,
            requireValidCoordinates: true,
        });
        expect(r3.candidates).toHaveLength(0);
    });

    it("passes strict active/approved/KYC-verified/available filters to UserModel and flags conflicting bookings", async () => {
        const conflictProviderId = new Types.ObjectId();
        const freeProviderId = new Types.ObjectId();

        const findSpy = vi.spyOn(UserModel, "find").mockReturnValue(
            mockQuery([
                {
                    _id: conflictProviderId,
                    fullName: "Busy Electrician",
                    mobile: "9000000010",
                    location: { city: "Kolkata" },
                    providerProfile: {
                        mainCategory: "Electrician",
                        skills: ["Wiring"],
                        travelRadiusKm: 10,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.37, 22.5726] },
                    },
                },
                {
                    _id: freeProviderId,
                    fullName: "Free Electrician",
                    mobile: "9000000011",
                    location: { city: "Kolkata" },
                    providerProfile: {
                        mainCategory: "Electrician",
                        skills: ["Inverter"],
                        travelRadiusKm: 10,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.38, 22.5726] },
                    },
                },
                {
                    _id: new Types.ObjectId(),
                    fullName: "Wrong Category Plumber",
                    mobile: "9000000012",
                    location: { city: "Kolkata" },
                    providerProfile: {
                        mainCategory: "Plumber",
                        skills: ["Pipe"],
                        travelRadiusKm: 10,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.37, 22.5726] },
                    },
                },
            ]) as never
        );

        vi.spyOn(BookingModel, "find").mockReturnValue(
            mockQuery([{ providerId: conflictProviderId, scheduledTime: "10:00" }]) as never
        );

        const res = await matchingService.discoverEligibleProviders(baseOffer, {
            availableOnly: true,
        });

        expect(findSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                role: "provider",
                status: "active",
                approvalStatus: "approved",
                "providerProfile.kycStatus": "verified",
                "providerProfile.isAvailable": true,
            })
        );

        // Free Electrician (categoryMatch, no conflict) ranks first
        expect(res.candidates[0]?.id).toBe(String(freeProviderId));
        expect(res.candidates[0]?.hasConflict).toBe(false);
        const busyCand = res.candidates.find((c) => c.id === String(conflictProviderId));
        expect(busyCand?.hasConflict).toBe(true);
    });

    it("handles missing coordinates explicitly without fabricating distances", async () => {
        const offerNoCoords = {
            ...baseOffer,
            latitude: undefined,
            longitude: undefined,
            locationCoords: undefined,
            save: vi.fn().mockResolvedValue(undefined),
            toObject: vi.fn().mockReturnValue({
                offerId: baseOffer.offerId,
                dispatchStatus: "NEEDS_CLARIFICATION",
            }),
        };

        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue(offerNoCoords as never);
        vi.spyOn(ServiceOfferModel, "updateOne").mockResolvedValue({} as never);

        const res = await matchingService.dispatchNextBatch({
            offerId: baseOffer.offerId,
            actor: { id: new Types.ObjectId().toString(), role: "admin", name: "Admin" },
        });

        expect(offerNoCoords.dispatchStatus).toBe("NEEDS_CLARIFICATION");
        expect(offerNoCoords.save).toHaveBeenCalledTimes(1);
        expect(res.dispatchStatus).toBe("NEEDS_CLARIFICATION");
    });

    it("prevents concurrent duplicate matching dispatches with matchingLockUntil", async () => {
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue(null as never);
        vi.spyOn(ServiceOfferModel, "findOne").mockReturnValue(
            mockQuery({ _id: baseOffer._id }) as never
        );

        await expect(
            matchingService.dispatchNextBatch({
                offerId: baseOffer.offerId,
                actor: { id: new Types.ObjectId().toString(), role: "admin", name: "Admin" },
            })
        ).rejects.toThrow(/Another matching operation is currently in progress/);
    });

    it("rechecks approvalStatus and availability when a provider accepts an offer", async () => {
        const providerId = new Types.ObjectId().toString();
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: providerId,
            role: "provider",
            status: "active",
            approvalStatus: "pending",
            providerProfile: { kycStatus: "verified", isAvailable: true },
        } as never);

        await expect(
            providerService.respondToRequest(providerId, "REQ-PHASE3-01", "accept")
        ).rejects.toThrow(/active, approved, and KYC-verified/);
    });
});
