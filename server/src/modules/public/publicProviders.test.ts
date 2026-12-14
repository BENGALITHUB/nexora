import { describe, it, expect, vi, beforeEach } from "vitest";
import { findNearbyPublicProviders } from "./publicProviders.service.js";
import { UserModel } from "../users/user.model.js";
import { ServiceCategoryModel } from "../categories/category.model.js";
import { CustomerReviewModel } from "../reviews/review.model.js";
import { BookingModel } from "../providers/provider.model.js";

// Reference point: Santoshpur / Kolkata (22.498, 88.4005)
const SEARCH_LAT = 22.498;
const SEARCH_LNG = 88.4005;

function makeProviderDoc(overrides: Record<string, any> = {}) {
    return {
        _id: "660000000000000000000001",
        fullName: "Rajesh Sharma",
        email: "private@agency.in",
        mobile: "9876543210",
        role: "provider",
        status: "active",
        accountStatus: "active",
        approvalStatus: "approved",
        location: {
            city: "Kolkata",
            state: "West Bengal",
            latitude: 22.505,
            longitude: 88.405,
        },
        providerProfile: {
            organizationName: "Bengal IT & Electrical Hub",
            authorizedContactPerson: "Rajesh Sharma",
            workingAddress: "Flat 4B Secret Street",
            bankAccountLast4: "1234",
            mainCategory: "Electrician",
            additionalCategories: ["AC Technician"],
            skillCapabilities: [
                {
                    categoryId: "cat-1",
                    categoryName: "Electrician",
                    skillName: "Concealed Conduit Wiring",
                    status: "VERIFIED",
                },
            ],
            serviceArea: "South Kolkata",
            travelRadiusKm: 12,
            isAvailable: true,
            availability: "available",
            kycStatus: "verified",
            expectedCharges: 299,
            averageRating: 4.8,
            coordinates: {
                type: "Point",
                coordinates: [88.405, 22.505], // ~0.9 km away
            },
            ...(overrides.providerProfile || {}),
        },
        ...overrides,
    };
}

describe("Public Nearby Providers Discovery", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(ServiceCategoryModel, "find").mockReturnValue({
            select: () => ({ lean: async () => [] }),
        } as any);
        vi.spyOn(CustomerReviewModel, "aggregate").mockResolvedValue([] as any);
        vi.spyOn(BookingModel, "aggregate").mockResolvedValue([] as any);
    });

    it("returns serviceable active, approved, KYC-verified organizations with a strict no-PII DTO", async () => {
        const eligible = makeProviderDoc();
        vi.spyOn(UserModel, "aggregate").mockResolvedValue([eligible] as any);

        const res = await findNearbyPublicProviders({
            lat: SEARCH_LAT,
            lng: SEARCH_LNG,
            radiusKm: 10,
            service: "Electrician",
        });

        expect(res.total).toBe(1);
        expect(res.providers).toHaveLength(1);
        const dto = res.providers[0] as unknown as Record<string, unknown>;
        expect(dto.organizationName).toBe("Bengal IT & Electrical Hub");
        expect(dto.primaryCategory).toBe("Electrician");
        expect(dto.kycVerified).toBe(true);
        expect(dto.verifiedSkills).toContain("Concealed Conduit Wiring");
        // Ensure sensitive PII fields are never leaked
        expect(dto.email).toBeUndefined();
        expect(dto.mobile).toBeUndefined();
        expect(dto.authorizedContactPerson).toBeUndefined();
        expect(dto.workingAddress).toBeUndefined();
        expect(dto.bankAccountLast4).toBeUndefined();
    });

    it("excludes providers when distance exceeds provider travelRadiusKm even if within customer search radius", async () => {
        // ~12.2 km away (22.608, 88.4005), customer searches 20 km, but provider only covers 8 km
        const outOfOwnRadius = makeProviderDoc({
            _id: "660000000000000000000002",
            providerProfile: {
                organizationName: "Limited Radius Agency",
                travelRadiusKm: 8,
                coordinates: {
                    type: "Point",
                    coordinates: [88.4005, 22.608],
                },
            },
        });
        vi.spyOn(UserModel, "aggregate").mockResolvedValue([outOfOwnRadius] as any);

        const res = await findNearbyPublicProviders({
            lat: SEARCH_LAT,
            lng: SEARCH_LNG,
            radiusKm: 20,
        });

        expect(res.total).toBe(0);
        expect(res.providers).toHaveLength(0);
    });

    it("excludes providers whose service categories do not match the requested service", async () => {
        const plumberOnly = makeProviderDoc({
            _id: "660000000000000000000003",
            providerProfile: {
                organizationName: "Reliable Plumbing Co",
                mainCategory: "Plumber",
                additionalCategories: [],
                skillCapabilities: [
                    {
                        categoryId: "cat-2",
                        categoryName: "Plumber",
                        skillName: "Pipe Installation",
                        status: "VERIFIED",
                    },
                ],
                travelRadiusKm: 15,
            },
        });
        vi.spyOn(UserModel, "aggregate").mockResolvedValue([plumberOnly] as any);

        const res = await findNearbyPublicProviders({
            lat: SEARCH_LAT,
            lng: SEARCH_LNG,
            radiusKm: 10,
            service: "Electrician",
        });

        expect(res.total).toBe(0);
    });

    it("excludes providers with missing or invalid coordinates or non-positive travelRadiusKm", async () => {
        const missingCoords = makeProviderDoc({
            _id: "660000000000000000000004",
            location: { city: "Kolkata" },
            providerProfile: {
                organizationName: "No Coords Agency",
                travelRadiusKm: 10,
                coordinates: undefined,
            },
        });
        const zeroRadius = makeProviderDoc({
            _id: "660000000000000000000005",
            providerProfile: {
                organizationName: "Zero Radius Agency",
                travelRadiusKm: 0,
            },
        });
        vi.spyOn(UserModel, "aggregate").mockResolvedValue([
            missingCoords,
            zeroRadius,
        ] as any);

        const res = await findNearbyPublicProviders({
            lat: SEARCH_LAT,
            lng: SEARCH_LNG,
            radiusKm: 10,
        });

        expect(res.total).toBe(0);
    });
});
