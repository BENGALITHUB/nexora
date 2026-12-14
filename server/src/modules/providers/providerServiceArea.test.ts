import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { updateProfileSchema } from "./provider.validation.js";
import { providerService } from "./provider.service.js";
import { matchingService } from "../matching/matching.service.js";
import { UserModel } from "../users/user.model.js";
import { BookingModel, ServiceOfferModel } from "./provider.model.js";

function mockQuery<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Google Maps Phase 2 — Provider Working Location & Service Area", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("validates working location coordinates, placeId, and travelRadiusKm in updateProfileSchema", () => {
        const valid = updateProfileSchema.safeParse({
            serviceArea: "Kolkata",
            workingAddress: "Salt Lake Sector V, Kolkata, West Bengal",
            workingPlaceId: "ChIJTestProviderPlace",
            latitude: 22.5726,
            longitude: 88.4318,
            travelRadiusKm: 10,
        });
        expect(valid.success).toBe(true);

        const missingLng = updateProfileSchema.safeParse({
            latitude: 22.5726,
        });
        expect(missingLng.success).toBe(false);

        const zeroCoords = updateProfileSchema.safeParse({
            latitude: 0,
            longitude: 0,
        });
        expect(zeroCoords.success).toBe(false);

        const outOfRangeLat = updateProfileSchema.safeParse({
            latitude: 95,
            longitude: 88.4318,
        });
        expect(outOfRangeLat.success).toBe(false);

        const invalidRadius = updateProfileSchema.safeParse({
            travelRadiusKm: 75,
        });
        expect(invalidRadius.success).toBe(false);
    });

    it("persists GeoJSON [longitude, latitude], workingAddress, workingPlaceId, and travelRadiusKm in updateProfile", async () => {
        const providerId = new Types.ObjectId().toString();
        const saveMock = vi.fn().mockResolvedValue(undefined);
        const mockUser: any = {
            _id: providerId,
            role: "provider",
            status: "active",
            fullName: "Arjun Sen",
            email: "arjun@example.com",
            mobile: "9876543210",
            createdAt: new Date(),
            location: { address: "Old Address", city: "Kolkata" },
            providerProfile: {
                mainCategory: "Electrician",
                travelRadiusKm: 15,
            },
            save: saveMock,
        };

        vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser);
        vi.spyOn(BookingModel, "countDocuments").mockResolvedValue(0 as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(mockQuery([]) as never);

        const updated = await providerService.updateProfile(providerId, {
            serviceArea: "Salt Lake",
            workingAddress: "Sector V, Salt Lake, Kolkata 700091",
            workingPlaceId: "ChIJProviderSaltLake",
            latitude: 22.5726,
            longitude: 88.4318,
            travelRadiusKm: 20,
        });

        expect(saveMock).toHaveBeenCalledTimes(1);
        expect(mockUser.providerProfile.coordinates).toEqual({
            type: "Point",
            coordinates: [88.4318, 22.5726],
        });
        expect(mockUser.providerProfile.workingAddress).toBe("Sector V, Salt Lake, Kolkata 700091");
        expect(mockUser.providerProfile.workingPlaceId).toBe("ChIJProviderSaltLake");
        expect(mockUser.providerProfile.travelRadiusKm).toBe(20);
        expect(mockUser.providerProfile.workingLocationUpdatedAt).toBeInstanceOf(Date);

        expect(updated.providerProfile.latitude).toBe(22.5726);
        expect(updated.providerProfile.longitude).toBe(88.4318);
        expect(updated.providerProfile.workingAddress).toBe("Sector V, Salt Lake, Kolkata 700091");
        expect(updated.providerProfile.workingPlaceId).toBe("ChIJProviderSaltLake");
        expect(updated.providerProfile.travelRadiusKm).toBe(20);
    });

    it("filters eligible providers in matchingService using each provider's configured travelRadiusKm", async () => {
        const offerId = new Types.ObjectId().toString();
        const nearProviderId = new Types.ObjectId();
        const smallRadiusProviderId = new Types.ObjectId();

        vi.spyOn(ServiceOfferModel, "findById").mockReturnValue(
            mockQuery({
                _id: offerId,
                category: "Electrician",
                serviceName: "Fan Repair",
                description: "Ceiling fan wiring issue",
                preferredDate: "2026-12-15",
                preferredTime: "10:00",
                location: {
                    city: "Kolkata",
                    coordinates: { type: "Point", coordinates: [88.3639, 22.5726] },
                },
            }) as never
        );

        vi.spyOn(UserModel, "find").mockReturnValue(
            mockQuery([
                {
                    _id: nearProviderId,
                    fullName: "Near Provider",
                    mobile: "9000000001",
                    location: { city: "Kolkata" },
                    providerProfile: {
                        mainCategory: "Electrician",
                        skills: ["Fan Repair"],
                        serviceArea: "Central Kolkata",
                        travelRadiusKm: 10,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.3939, 22.5726] }, // ~3.1 km
                    },
                },
                {
                    _id: smallRadiusProviderId,
                    fullName: "Out Of Radius Provider",
                    mobile: "9000000002",
                    location: { city: "Kolkata" },
                    providerProfile: {
                        mainCategory: "Electrician",
                        skills: ["Fan Repair"],
                        serviceArea: "South Kolkata",
                        travelRadiusKm: 5,
                        isAvailable: true,
                        coordinates: { type: "Point", coordinates: [88.4839, 22.5726] }, // ~12.3 km
                    },
                },
            ]) as never
        );

        vi.spyOn(BookingModel, "find").mockReturnValue(mockQuery([]) as never);

        const result = await matchingService.discoverEligibleProviders(offerId);
        expect(result.missingCoordinates).toBe(false);
        expect(result.candidates).toHaveLength(1);
        expect(result.candidates[0]?.id).toBe(String(nearProviderId));
        expect(result.candidates[0]?.travelRadiusKm).toBe(10);
    });
});
