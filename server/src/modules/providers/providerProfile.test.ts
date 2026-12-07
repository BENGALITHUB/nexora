import { beforeEach, describe, expect, it, vi } from "vitest";
import { providerService } from "./provider.service.js";
import { UserModel } from "../users/user.model.js";
import { BookingModel } from "./provider.model.js";
import { CustomerReviewModel } from "../customers/customer.model.js";

describe("Provider Profile Real Data & No Dummy Fallbacks", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("returns authentic user profile data without hardcoded dummy fallbacks", async () => {
        const createdAt = new Date("2026-09-10T08:00:00Z");
        const mockUser = {
            _id: "66f100000000000000000011",
            id: "66f100000000000000000011",
            email: "arjun.plumber@example.com",
            fullName: "Arjun Das",
            mobile: "9832000111",
            role: "provider",
            status: "active",
            emailVerified: true,
            phoneVerified: true,
            createdAt,
            location: {
                address: "Netaji Subhas Road",
                city: "Siliguri",
                district: "Darjeeling",
                state: "West Bengal",
                pinCode: "734001",
            },
            profilePhoto: undefined,
            providerProfile: {
                mainCategory: "Plumber",
                additionalCategories: [],
                skills: ["Pipe Fitting"],
                bio: "Certified residential plumbing specialist.",
                yearsExperience: 3,
                serviceArea: "Siliguri Municipal",
                expectedCharges: 200,
                kycStatus: "under_review",
            },
        };

        vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);
        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: vi.fn().mockReturnThis(),
            lean: vi.fn().mockResolvedValue([]),
        } as never);
        vi.spyOn(CustomerReviewModel, "aggregate").mockResolvedValue([] as never);

        const profile = await providerService.getProfile(mockUser.id);

        expect(profile.fullName).toBe("Arjun Das");
        expect(profile.email).toBe("arjun.plumber@example.com");
        expect(profile.bio).toBe("Certified residential plumbing specialist.");
        expect(profile.createdAt).toBe(createdAt.toISOString());
        expect(profile.location.city).toBe("Siliguri");
        expect(profile.providerProfile.yearsExperience).toBe(3);
        expect(profile.providerProfile.expectedCharges).toBe(200);
        expect(profile.providerProfile.completedJobsCount).toBe(0);
        expect(profile.providerProfile.averageRating).toBe(0);
        expect(profile.providerProfile.bankAccountLast4).toBe("");
        expect(profile.providerProfile.bankIfsc).toBe("");
        expect(profile.providerProfile.emergencyJobsEnabled).toBe(false);
    });

    it("persists bio, district, state, yearsExperience, and expectedCharges on updateProfile", async () => {
        const mockUser = {
            _id: "66f100000000000000000012",
            id: "66f100000000000000000012",
            email: "mina.painter@example.com",
            fullName: "Mina Roy",
            mobile: "9832000222",
            role: "provider",
            status: "active",
            emailVerified: true,
            phoneVerified: true,
            createdAt: new Date("2026-10-01T10:00:00Z"),
            location: {},
            providerProfile: {},
            save: vi.fn().mockResolvedValue(undefined),
        };

        vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);

        const updated = await providerService.updateProfile(mockUser.id, {
            fullName: "Mina Roy Updated",
            bio: "Interior waterproofing & texture finish expert",
            address: "Hill Cart Road",
            city: "Siliguri",
            district: "Darjeeling",
            state: "West Bengal",
            pinCode: "734001",
            yearsExperience: 7,
            expectedCharges: 450,
        });

        expect(mockUser.save).toHaveBeenCalledTimes(1);
        expect(updated.fullName).toBe("Mina Roy Updated");
        expect(updated.bio).toBe("Interior waterproofing & texture finish expert");
        expect(updated.location.district).toBe("Darjeeling");
        expect(updated.providerProfile.yearsExperience).toBe(7);
        expect(updated.providerProfile.expectedCharges).toBe(450);
    });
});
