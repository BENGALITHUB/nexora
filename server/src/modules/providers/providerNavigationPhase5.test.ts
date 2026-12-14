import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { bookingDirectionsSchema } from "./provider.validation.js";
import { providerService } from "./provider.service.js";
import { BookingModel, ServiceOfferModel } from "./provider.model.js";
import { UserModel } from "../users/user.model.js";
import { env } from "../../config/environment.js";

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

describe("Google Maps Phase 5 — Provider Job Location, Directions & Arrival", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("allows assigned provider to retrieve job location and blocks unassigned providers", async () => {
        const assignedProviderId = new Types.ObjectId().toString();
        const otherProviderId = new Types.ObjectId().toString();

        vi.spyOn(BookingModel, "findOne").mockImplementation((query: any) => {
            if (String(query.providerId) === assignedProviderId) {
                return mockQuery({
                    bookingId: "BK-5001",
                    offerId: "REQ-5001",
                    providerId: assignedProviderId,
                    status: "PROVIDER_ACCEPTED",
                    address: "41 Purbalok, Kolkata",
                }) as never;
            }
            return mockQuery(null) as never;
        });

        vi.spyOn(ServiceOfferModel, "findOne").mockReturnValue(
            mockQuery({
                offerId: "REQ-5001",
                formattedAddress: "41 Purbalok, Mukundapur, Kolkata 700099",
                placeId: "ChIJDest5001",
                latitude: 22.4956,
                longitude: 88.3971,
            }) as never
        );

        vi.spyOn(UserModel, "findById").mockReturnValue(
            mockQuery({
                providerProfile: {
                    workingAddress: "Salt Lake Sector V, Kolkata",
                    coordinates: { type: "Point", coordinates: [88.4318, 22.5726] },
                },
            }) as never
        );

        const loc = await providerService.getBookingLocation(assignedProviderId, "BK-5001");
        expect(loc.bookingId).toBe("BK-5001");
        expect(loc.hasCoordinates).toBe(true);
        expect(loc.latitude).toBe(22.4956);
        expect(loc.longitude).toBe(88.3971);
        expect(loc.formattedAddress).toBe("41 Purbalok, Mukundapur, Kolkata 700099");
        expect(loc.providerWorkingLocation.latitude).toBe(22.5726);

        await expect(
            providerService.getBookingLocation(otherProviderId, "BK-5001")
        ).rejects.toThrow(/Assigned booking not found/);
    });

    it("validates bookingDirectionsSchema origin modes and coordinates", () => {
        expect(
            bookingDirectionsSchema.safeParse({ originMode: "working_location" }).success
        ).toBe(true);
        expect(
            bookingDirectionsSchema.safeParse({
                originMode: "current",
                originLatitude: 22.57,
                originLongitude: 88.36,
            }).success
        ).toBe(true);
        expect(
            bookingDirectionsSchema.safeParse({ originMode: "current" }).success
        ).toBe(false);
        expect(
            bookingDirectionsSchema.safeParse({
                originMode: "current",
                originLatitude: 0,
                originLongitude: 0,
            }).success
        ).toBe(false);
    });

    it("returns real Routes API distance/ETA when configured and falls back cleanly without fabricating", async () => {
        const providerId = new Types.ObjectId().toString();
        vi.spyOn(providerService, "getBookingLocation").mockResolvedValue({
            bookingId: "BK-5002",
            status: "PROVIDER_EN_ROUTE",
            address: "41 Purbalok, Kolkata",
            formattedAddress: "41 Purbalok, Mukundapur, Kolkata 700099",
            placeId: "ChIJDest5002",
            latitude: 22.4956,
            longitude: 88.3971,
            hasCoordinates: true,
            providerWorkingLocation: {
                address: "Salt Lake Sector V, Kolkata",
                latitude: 22.5726,
                longitude: 88.4318,
            },
        });

        const origKey = env.GOOGLE_MAPS_API_KEY;
        (env as any).GOOGLE_MAPS_API_KEY = "test-server-routes-key";
        vi.spyOn(globalThis, "fetch").mockResolvedValue({
            ok: true,
            json: async () => ({
                routes: [
                    {
                        distanceMeters: 11400,
                        duration: "1620s",
                        polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" },
                    },
                ],
            }),
        } as Response);

        const res = await providerService.getBookingDirections(providerId, "BK-5002", {
            originMode: "working_location",
        });

        expect(res.routeAvailable).toBe(true);
        expect(res.distanceKm).toBe(11.4);
        expect(res.durationText).toBe("27 min");
        expect(res.encodedPolyline).toBe("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
        expect(res.googleMapsUrl).toContain("https://www.google.com/maps/dir/");

        // Restore key & verify non-fabricated fallback
        (env as any).GOOGLE_MAPS_API_KEY = "";
        const fallback = await providerService.getBookingDirections(providerId, "BK-5002", {
            originMode: "current",
            originLatitude: 22.55,
            originLongitude: 88.38,
        });
        expect(fallback.routeAvailable).toBe(false);
        expect(fallback.distanceKm).toBeNull();
        expect(fallback.durationText).toBeNull();
        expect(fallback.googleMapsUrl).toContain("origin=22.55,88.38");

        (env as any).GOOGLE_MAPS_API_KEY = origKey;
    });

    it("validates booking status transition when confirming PROVIDER_ARRIVED", async () => {
        const providerId = new Types.ObjectId().toString();
        const saveMock = vi.fn().mockResolvedValue(undefined);

        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce({
            bookingId: "BK-5003",
            providerId,
            status: "CANCELLED",
            timeline: [],
            save: saveMock,
        } as never);

        await expect(
            providerService.updateBookingStatus(providerId, "BK-5003", "PROVIDER_ARRIVED")
        ).rejects.toThrow(/Cannot mark arrival/);

        const validBooking: any = {
            bookingId: "BK-5004",
            providerId,
            customerId: new Types.ObjectId(),
            serviceName: "Inverter Repair",
            scheduledDate: "2026-12-22",
            status: "PROVIDER_EN_ROUTE",
            timeline: [],
            save: saveMock,
        };
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce(validBooking);

        await providerService.updateBookingStatus(providerId, "BK-5004", "PROVIDER_ARRIVED");
        expect(validBooking.status).toBe("PROVIDER_ARRIVED");
        expect(validBooking.timeline).toHaveLength(1);
        expect(validBooking.timeline[0]?.status).toBe("PROVIDER_ARRIVED");
        expect(saveMock).toHaveBeenCalledTimes(1);
    });
});
