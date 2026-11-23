import { describe, expect, it } from "vitest";
import { sendOtpSchema, verifyOtpSchema } from "./auth.validation.js";

describe("OTP request validation", () => {
    it("rejects invalid email input and malformed OTPs", () => {
        expect(
            sendOtpSchema.safeParse({ email: "invalid", purpose: "login" })
                .success
        ).toBe(false);
        expect(
            verifyOtpSchema.safeParse({
                email: "person@example.com",
                purpose: "login",
                challengeId: "not-a-uuid",
                otp: "123",
            }).success
        ).toBe(false);
    });

    it("normalizes valid email input", () => {
        const result = sendOtpSchema.parse({
            email: " Person@Example.COM ",
            purpose: "registration",
        });
        expect(result.email).toBe("person@example.com");
    });
});
