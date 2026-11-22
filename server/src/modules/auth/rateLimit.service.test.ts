import { describe, expect, it, vi } from "vitest";
import { OtpRateLimitModel } from "./otpRateLimit.model.js";
import { consumeSharedRateLimit } from "./rateLimit.service.js";

describe("shared MongoDB rate limiting", () => {
    it("rejects requests after the configured bucket limit", async () => {
        vi.spyOn(OtpRateLimitModel, "findOneAndUpdate").mockReturnValue({
            lean: vi.fn().mockResolvedValue({ count: 6 }),
        } as never);

        await expect(
            consumeSharedRateLimit("test", "person@example.com", 5, 60_000)
        ).rejects.toMatchObject({ code: "RATE_LIMITED", statusCode: 429 });
    });
});
