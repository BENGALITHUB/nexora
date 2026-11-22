import { describe, expect, it } from "vitest";
import {
    customerLocationSchema,
    customerPersonalSchema,
    customerReviewSchema,
    providerProfessionalSchema,
    serviceCategoryValues,
} from "../src/features/registration/registrationSchemas";

describe("registration validation", () => {
    it("accepts valid Indian customer details", () => {
        const result = customerPersonalSchema.safeParse({
            fullName: "Ananya Sen",
            mobile: "9876543210",
            email: "ananya@example.com",
            profilePhoto: undefined,
        });

        expect(result.success).toBe(true);
    });

    it("rejects invalid mobile and PIN formats", () => {
        expect(
            customerPersonalSchema.safeParse({
                fullName: "Ananya Sen",
                mobile: "12345",
                email: "",
                profilePhoto: undefined,
            }).success
        ).toBe(false);

        expect(
            customerLocationSchema.safeParse({
                state: "West Bengal",
                district: "Cooch Behar",
                city: "Dinhata",
                pinCode: "73613",
                address: "Ward 4, Main Road, Dinhata",
            }).success
        ).toBe(false);
    });

    it("requires affirmative review consent", () => {
        expect(
            customerReviewSchema.safeParse({
                termsAccepted: false,
                privacyAcknowledged: true,
            }).success
        ).toBe(false);
    });

    it("validates the seven-category provider professional profile", () => {
        expect(serviceCategoryValues).toHaveLength(7);
        expect(
            providerProfessionalSchema.safeParse({
                mainCategory: "Electrician",
                additionalCategories: ["General Helper / Labour"],
                skills: ["House wiring", "MCB repair"],
                yearsExperience: 7,
                serviceArea: "Dinhata and nearby areas",
                workingStart: "09:00",
                workingEnd: "18:00",
                expectedCharges: 500,
                availability: "available",
            }).success
        ).toBe(true);
    });
});
