import { describe, expect, it } from "vitest";
import {
    customerRegistrationSchema,
    providerRegistrationSchema,
} from "../src/features/registration/registrationSchemas";
import { maskEmail } from "../src/features/auth/authSchemas";

describe("Registration Email Verification and Form Contracts", () => {
    it("correctly masks email for privacy display in OTP UI", () => {
        expect(maskEmail("john.doe@example.com")).toBe("jo••••••@example.com");
        expect(maskEmail("ab@test.com")).toBe("ab•••@test.com");
        expect(maskEmail("user@domain.org")).toBe("us•••@domain.org");
    });

    it("requires email, mobile, and terms consent for Customer registration", () => {
        const invalidCustomer = customerRegistrationSchema.safeParse({
            fullName: "Aarav Sharma",
            mobile: "9876543210",
            email: "", // empty email
            state: "West Bengal",
            district: "Kolkata",
            city: "Kolkata",
            pinCode: "700016",
            address: "Park Street, Kolkata",
            termsAccepted: true,
            privacyAcknowledged: true,
        });

        expect(invalidCustomer.success).toBe(false);
        if (!invalidCustomer.success) {
            const emailIssue = invalidCustomer.error.issues.find(
                (i) => i.path.includes("email")
            );
            expect(emailIssue).toBeDefined();
        }
    });

    it("validates full customer registration payload with valid inputs", () => {
        const validCustomer = customerRegistrationSchema.safeParse({
            fullName: "Aarav Sharma",
            mobile: "9876543210",
            email: "aarav.sharma@example.com",
            profilePhoto: undefined,
            state: "West Bengal",
            district: "Kolkata",
            city: "Kolkata",
            pinCode: "700016",
            address: "Flat 4B, Greenfield Heights, Park Street",
            termsAccepted: true,
            privacyAcknowledged: true,
        });

        expect(validCustomer.success).toBe(true);
    });

    it("requires identity documents and KYC consent for Provider registration", () => {
        const invalidProvider = providerRegistrationSchema.safeParse({
            fullName: "Biswajit Roy",
            mobile: "9832145678",
            email: "biswajit.roy@example.com",
            address: "Station Road, Ward 7, College Para",
            state: "West Bengal",
            district: "Cooch Behar",
            city: "Dinhata",
            pinCode: "736135",
            mainCategory: "Electrician",
            additionalCategories: ["Plumber"],
            skills: ["Wiring"],
            yearsExperience: 5,
            serviceArea: "Dinhata Subdivision",
            workingStart: "09:00",
            workingEnd: "19:00",
            expectedCharges: 400,
            availability: "available",
            identityDocumentType: "Aadhaar Card",
            // missing required identityDocument and profilePhoto files
            termsAccepted: true,
            kycConsent: true,
        });

        expect(invalidProvider.success).toBe(false);
    });
});
