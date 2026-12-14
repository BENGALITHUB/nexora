import { describe, expect, it, vi } from "vitest";
import { errorHandler } from "../../middleware/errorHandler.js";
import { OtpChallengeModel } from "./otpChallenge.model.js";
import { claimRegistrationChallenge } from "./otp.repository.js";

describe("registration security", () => {
    it("accepts only a successfully verified, unclaimed registration challenge", async () => {
        const update = vi
            .spyOn(OtpChallengeModel, "updateOne")
            .mockResolvedValue({ modifiedCount: 1 } as never);

        await expect(
            claimRegistrationChallenge(
                "75d69208-7cfa-466b-a289-5ab2bedc9728",
                "person@example.com"
            )
        ).resolves.toBe(true);
        expect(update).toHaveBeenCalledWith(
            expect.objectContaining({
                purpose: "registration",
                verifiedAt: { $ne: null },
                registrationCompletedAt: null,
                $or: expect.arrayContaining([
                    expect.objectContaining({ expiresAt: expect.any(Object) }),
                    expect.objectContaining({ verifiedAt: expect.any(Object) }),
                ]),
            }),
            expect.any(Object)
        );
    });

    it("returns a safe conflict for duplicate registration data", () => {
        const response = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn().mockReturnThis(),
        };
        errorHandler(
            { code: 11000, keyPattern: { email: 1 } },
            {} as never,
            response as never,
            vi.fn()
        );
        expect(response.status).toHaveBeenCalledWith(409);
        expect(response.json).toHaveBeenCalledWith({
            success: false,
            error: {
                code: "DUPLICATE_ACCOUNT",
                message: "An account with these details already exists.",
            },
        });
    });
});

