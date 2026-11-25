import { describe, expect, it } from "vitest";
import {
    maskIndianMobile,
    mobileLoginSchema,
    normalizeIndianMobile,
    otpVerificationSchema,
    toIndianE164,
    passwordLoginSchema,
    changePasswordSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
} from "../src/features/auth/authSchemas";

describe("authentication validation", () => {
    it("accepts a valid Indian mobile number", () => {
        expect(
            mobileLoginSchema.safeParse({ mobile: "9876543210" }).success
        ).toBe(true);
    });

    it("rejects malformed mobile numbers", () => {
        expect(mobileLoginSchema.safeParse({ mobile: "12345" }).success).toBe(
            false
        );
        expect(
            mobileLoginSchema.safeParse({ mobile: "5876543210" }).success
        ).toBe(false);
    });

    it("normalizes and masks Indian numbers without storing authentication state", () => {
        expect(normalizeIndianMobile("+91 98765-43210")).toBe("9876543210");
        expect(toIndianE164("9876543210")).toBe("+919876543210");
        expect(maskIndianMobile("+919876543210")).toBe("+91 ••••••3210");
    });

    it("requires an exact six-digit OTP shape", () => {
        expect(otpVerificationSchema.safeParse({ otp: "123456" }).success).toBe(
            true
        );
        expect(otpVerificationSchema.safeParse({ otp: "12345" }).success).toBe(
            false
        );
        expect(otpVerificationSchema.safeParse({ otp: "12A456" }).success).toBe(
            false
        );
    });

    it("validates email and password login inputs correctly", () => {
        expect(
            passwordLoginSchema.safeParse({
                email: "customer@nexora.in",
                password: "StrongPassword123!",
            }).success
        ).toBe(true);

        expect(
            passwordLoginSchema.safeParse({
                email: "invalid-email",
                password: "StrongPassword123!",
            }).success
        ).toBe(false);

        expect(
            passwordLoginSchema.safeParse({
                email: "customer@nexora.in",
                password: "",
            }).success
        ).toBe(false);
    });

    it("validates change password and password matching", () => {
        expect(
            changePasswordSchema.safeParse({
                currentPassword: "OldPassword123!",
                newPassword: "NewStrongPassword123!",
                confirmPassword: "NewStrongPassword123!",
            }).success
        ).toBe(true);

        // Mismatched confirmation
        expect(
            changePasswordSchema.safeParse({
                currentPassword: "OldPassword123!",
                newPassword: "NewStrongPassword123!",
                confirmPassword: "DifferentPassword123!",
            }).success
        ).toBe(false);

        // Weak new password (no special char)
        expect(
            changePasswordSchema.safeParse({
                currentPassword: "OldPassword123!",
                newPassword: "WeakPassword123",
                confirmPassword: "WeakPassword123",
            }).success
        ).toBe(false);
    });

    it("validates forgot and reset password inputs", () => {
        expect(
            forgotPasswordSchema.safeParse({
                email: "user@example.com",
            }).success
        ).toBe(true);

        expect(
            forgotPasswordSchema.safeParse({
                email: "not-an-email",
            }).success
        ).toBe(false);

        expect(
            resetPasswordSchema.safeParse({
                newPassword: "SecurePassword123!",
                confirmPassword: "SecurePassword123!",
            }).success
        ).toBe(true);

        expect(
            resetPasswordSchema.safeParse({
                newPassword: "SecurePassword123!",
                confirmPassword: "MismatchedPassword123!",
            }).success
        ).toBe(false);
    });
});

