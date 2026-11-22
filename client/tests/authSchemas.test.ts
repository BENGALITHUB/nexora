import { describe, expect, it } from "vitest";
import {
    maskIndianMobile,
    mobileLoginSchema,
    normalizeIndianMobile,
    otpVerificationSchema,
    toIndianE164,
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
});
