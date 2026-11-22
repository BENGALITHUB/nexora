import { describe, expect, it, vi } from "vitest";
import { UserModel } from "../users/user.model.js";
import { verifyOtp } from "./auth.controller.js";
import { otpService } from "./otp.service.js";

function request() {
    return {
        body: {
            email: "person@example.com",
            purpose: "login",
            challengeId: "75d69208-7cfa-466b-a289-5ab2bedc9728",
            otp: "123456",
        },
        ip: "127.0.0.1",
        socket: {},
        get: () => "test-agent",
    };
}

describe("login eligibility after OTP verification", () => {
    it("does not create an authenticated account for an unregistered email", async () => {
        vi.spyOn(otpService, "verify").mockResolvedValue({
            challengeId: request().body.challengeId,
            normalizedEmail: "person@example.com",
            purpose: "login",
        });
        vi.spyOn(UserModel, "findOne").mockResolvedValue(null);

        await expect(
            verifyOtp(request() as never, {} as never)
        ).rejects.toMatchObject({
            code: "AUTHENTICATION_FAILED",
            statusCode: 401,
        });
    });

    it("blocks a suspended account even with a valid OTP", async () => {
        vi.spyOn(otpService, "verify").mockResolvedValue({
            challengeId: request().body.challengeId,
            normalizedEmail: "person@example.com",
            purpose: "login",
        });
        vi.spyOn(UserModel, "findOne").mockResolvedValue({
            role: "customer",
            status: "suspended",
            emailVerified: true,
        } as never);

        await expect(
            verifyOtp(request() as never, {} as never)
        ).rejects.toMatchObject({
            code: "ACCOUNT_SUSPENDED",
            statusCode: 403,
        });
    });
});
