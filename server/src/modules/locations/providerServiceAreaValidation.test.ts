import { describe, expect, it } from "vitest";
import { validateProviderServiceArea } from "./location.service.js";
import { ApiError } from "../../utils/apiError.js";

describe("validateProviderServiceArea", () => {
    const baseProvider = {
        providerProfile: {
            // GeoJSON [longitude, latitude] for Kolkata (22.5726, 88.3639)
            workingLocation: { coordinates: [88.3639, 22.5726] },
            travelRadiusKm: 10,
        },
    };

    it("allows 0 km distance (same coordinates)", () => {
        const res = validateProviderServiceArea(baseProvider, {
            latitude: 22.5726,
            longitude: 88.3639,
        });
        expect(res.serviceable).toBe(true);
        expect(res.distanceKm).toBe(0);
        expect(res.travelRadiusKm).toBe(10);
    });

    it("allows distance inside coverage", () => {
        // ~4.4 km north of Kolkata center
        const res = validateProviderServiceArea(baseProvider, {
            latitude: 22.6126,
            longitude: 88.3639,
        });
        expect(res.serviceable).toBe(true);
        expect(res.distanceKm).toBeLessThanOrEqual(10);
    });

    it("allows distance exactly on the boundary", () => {
        // 10.0 km north: 10 / 111.195 ≈ 0.0899 deg
        const res = validateProviderServiceArea(baseProvider, {
            latitude: 22.6625,
            longitude: 88.3639,
        });
        expect(res.serviceable).toBe(true);
        expect(res.distanceKm).toBe(10);
    });

    it("rejects distance outside coverage with 422 SERVICE_AREA_NOT_COVERED", () => {
        try {
            // New Delhi (28.6139, 77.209) is > 1300 km away
            validateProviderServiceArea(baseProvider, {
                latitude: 28.6139,
                longitude: 77.209,
            });
            expect.unreachable("Should have thrown ApiError");
        } catch (err) {
            expect(err).toBeInstanceOf(ApiError);
            const apiErr = err as ApiError;
            expect(apiErr.statusCode).toBe(422);
            expect(apiErr.code).toBe("SERVICE_AREA_NOT_COVERED");
            expect(apiErr.message).toBe("This area is not serviceable, try another location.");
        }
    });

    it("respects different provider radii", () => {
        const smallRadiusProvider = {
            providerProfile: {
                workingLocation: { coordinates: [88.3639, 22.5726] },
                travelRadiusKm: 3,
            },
        };
        expect(() =>
            validateProviderServiceArea(smallRadiusProvider, {
                latitude: 22.6126, // ~4.4 km
                longitude: 88.3639,
            })
        ).toThrow("This area is not serviceable, try another location.");
    });

    it("rejects missing provider location", () => {
        expect(() =>
            validateProviderServiceArea(
                { providerProfile: { travelRadiusKm: 10 } },
                { latitude: 22.5726, longitude: 88.3639 }
            )
        ).toThrow("Selected provider has not configured a valid working location.");
    });

    it("rejects missing or invalid provider radius", () => {
        expect(() =>
            validateProviderServiceArea(
                { providerProfile: { workingLocation: { coordinates: [88.3639, 22.5726] } } },
                { latitude: 22.5726, longitude: 88.3639 }
            )
        ).toThrow("Selected provider has not configured a valid service radius.");
    });

    it("rejects invalid customer coordinates", () => {
        expect(() =>
            validateProviderServiceArea(baseProvider, {
                latitude: 95,
                longitude: 88.3639,
            })
        ).toThrow("Invalid customer location coordinates.");
    });

    it("rejects incomplete customer coordinates", () => {
        expect(() =>
            validateProviderServiceArea(baseProvider, {
                latitude: undefined,
                longitude: undefined,
            })
        ).toThrow("Please select a valid service location with coordinates.");
    });
});
