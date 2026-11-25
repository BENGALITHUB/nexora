import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyOtp } from "./auth.controller.js";
import { otpService } from "./otp.service.js";
import { sendOtpSchema } from "./auth.validation.js";

const email = "person@example.com";
const challengeId = "75d69208-7cfa-466b-a289-5ab2bedc9728";
const body = { email, challengeId, otp: "123456" };

afterEach(() => vi.restoreAllMocks());

describe("registration OTP", () => {
    it("rejects the retired login purpose before verifying any challenge", async () => {
        const verify = vi.spyOn(otpService, "verify");
        expect(
            sendOtpSchema.safeParse({ email, purpose: "login" }).success
        ).toBe(false);
        await expect(
            verifyOtp(
                { body: { ...body, purpose: "login" } } as never,
                {} as never
            )
        ).rejects.toMatchObject({
            statusCode: 400,
            code: "OTP_LOGIN_DISABLED",
        });
        expect(verify).not.toHaveBeenCalled();
    });

    it("returns a registration challenge without creating a session", async () => {
        vi.spyOn(otpService, "verify").mockResolvedValue({
            challengeId,
            normalizedEmail: email,
            purpose: "registration",
        });
        const res = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn(),
            cookie: vi.fn(),
        };
        await verifyOtp(
            { body: { ...body, purpose: "registration" } } as never,
            res as never
        );
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ data: { challengeId } })
        );
        expect(res.cookie).not.toHaveBeenCalled();
    });
});
