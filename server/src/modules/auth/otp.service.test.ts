import { describe, expect, it } from "vitest";
import { ApiError } from "../../utils/apiError.js";
import {
    OTP_MAX_ATTEMPTS,
    OTP_RESEND_COOLDOWN_MS,
    OTP_TTL_MS,
} from "./otp.constants.js";
import { generateOtp } from "./otp.crypto.js";
import { OtpService } from "./otp.service.js";
import type { OtpChallengeRecord, OtpRepository } from "./otp.repository.js";

class FakeOtpRepository implements OtpRepository {
    records = new Map<string, OtpChallengeRecord>();

    async create(record: OtpChallengeRecord) {
        this.records.set(record.challengeId, { ...record });
    }
    async find(challengeId: string) {
        const value = this.records.get(challengeId);
        return value ? { ...value } : null;
    }
    async invalidate(challengeId: string, at: Date) {
        const value = this.records.get(challengeId);
        if (value && !value.consumedAt) value.consumedAt = at;
    }
    async incrementAttempt(challengeId: string, at: Date) {
        const value = this.records.get(challengeId);
        if (
            !value ||
            value.consumedAt ||
            value.expiresAt <= at ||
            value.attempts >= OTP_MAX_ATTEMPTS
        )
            return null;
        value.attempts += 1;
        return value.attempts;
    }
    async consume(challengeId: string, verifier: string, at: Date) {
        const value = this.records.get(challengeId);
        if (
            !value ||
            value.consumedAt ||
            value.expiresAt <= at ||
            value.attempts >= OTP_MAX_ATTEMPTS ||
            value.otpVerifier !== verifier
        )
            return false;
        value.consumedAt = at;
        value.verifiedAt = at;
        return true;
    }
    async invalidateForResend(
        challengeId: string,
        email: string,
        purpose: "login" | "registration",
        cooldownThreshold: Date,
        maxResends: number,
        at: Date
    ) {
        const value = this.records.get(challengeId);
        if (
            !value ||
            value.consumedAt ||
            value.normalizedEmail !== email ||
            value.purpose !== purpose ||
            value.lastSentAt > cooldownThreshold ||
            value.resendCount >= maxResends
        )
            return null;
        value.consumedAt = at;
        return { ...value, consumedAt: null };
    }
}

function harness() {
    const repository = new FakeOtpRepository();
    const delivered = new Map<string, string>();
    let now = new Date("2026-01-01T00:00:00.000Z");
    const service = new OtpService(
        repository,
        async (email, otp) => {
            delivered.set(email, otp);
        },
        () => new Date(now)
    );
    return {
        repository,
        delivered,
        service,
        advance: (ms: number) => {
            now = new Date(now.getTime() + ms);
        },
    };
}

describe("secure OTP service", () => {
    it("generates six-digit cryptographically random numeric codes", () => {
        const codes = Array.from({ length: 250 }, generateOtp);
        expect(codes.every((code) => /^\d{6}$/.test(code))).toBe(true);
        expect(new Set(codes).size).toBeGreaterThan(240);
    });

    it("stores only a protected verifier and verifies a registration challenge", async () => {
        const { service, repository, delivered } = harness();
        const issued = await service.issue(
            "Person@Example.com",
            "registration"
        );
        const code = delivered.get("person@example.com")!;
        expect(
            repository.records.get(issued.challengeId)?.otpVerifier
        ).not.toBe(code);
        await expect(
            service.verify(
                "person@example.com",
                issued.challengeId,
                code,
                "registration"
            )
        ).resolves.toMatchObject({ purpose: "registration" });
    });

    it("rejects expired and incorrect codes", async () => {
        const expired = harness();
        const issued = await expired.service.issue(
            "person@example.com",
            "login"
        );
        expired.advance(OTP_TTL_MS + 1);
        await expect(
            expired.service.verify(
                "person@example.com",
                issued.challengeId,
                expired.delivered.get("person@example.com")!,
                "login"
            )
        ).rejects.toMatchObject({ code: "OTP_EXPIRED" });

        const incorrect = harness();
        const second = await incorrect.service.issue(
            "person@example.com",
            "login"
        );
        await expect(
            incorrect.service.verify(
                "person@example.com",
                second.challengeId,
                "000000",
                "login"
            )
        ).rejects.toMatchObject({ code: "INVALID_OTP" });
    });

    it("enforces the maximum attempt count", async () => {
        const { service, delivered } = harness();
        const issued = await service.issue("person@example.com", "login");
        for (let attempt = 1; attempt <= OTP_MAX_ATTEMPTS; attempt += 1) {
            await expect(
                service.verify(
                    "person@example.com",
                    issued.challengeId,
                    "000000",
                    "login"
                )
            ).rejects.toBeInstanceOf(ApiError);
        }
        await expect(
            service.verify(
                "person@example.com",
                issued.challengeId,
                delivered.get("person@example.com")!,
                "login"
            )
        ).rejects.toMatchObject({ code: "OTP_ATTEMPTS_EXCEEDED" });
    });

    it("is single use under duplicate and concurrent verification", async () => {
        const duplicate = harness();
        const issued = await duplicate.service.issue(
            "person@example.com",
            "login"
        );
        const code = duplicate.delivered.get("person@example.com")!;
        await duplicate.service.verify(
            "person@example.com",
            issued.challengeId,
            code,
            "login"
        );
        await expect(
            duplicate.service.verify(
                "person@example.com",
                issued.challengeId,
                code,
                "login"
            )
        ).rejects.toMatchObject({ code: "OTP_ALREADY_USED" });

        const concurrent = harness();
        const next = await concurrent.service.issue(
            "person@example.com",
            "login"
        );
        const nextCode = concurrent.delivered.get("person@example.com")!;
        const results = await Promise.allSettled([
            concurrent.service.verify(
                "person@example.com",
                next.challengeId,
                nextCode,
                "login"
            ),
            concurrent.service.verify(
                "person@example.com",
                next.challengeId,
                nextCode,
                "login"
            ),
        ]);
        expect(
            results.filter((result) => result.status === "fulfilled")
        ).toHaveLength(1);
        expect(
            results.filter((result) => result.status === "rejected")
        ).toHaveLength(1);
    });

    it("enforces resend cooldown and invalidates the previous code", async () => {
        const h = harness();
        const issued = await h.service.issue("person@example.com", "login");
        const oldCode = h.delivered.get("person@example.com")!;
        await expect(
            h.service.resend("person@example.com", issued.challengeId, "login")
        ).rejects.toMatchObject({ code: "OTP_RESEND_COOLDOWN" });
        h.advance(OTP_RESEND_COOLDOWN_MS);
        const rotated = await h.service.resend(
            "person@example.com",
            issued.challengeId,
            "login"
        );
        expect(rotated.challengeId).not.toBe(issued.challengeId);
        await expect(
            h.service.verify(
                "person@example.com",
                issued.challengeId,
                oldCode,
                "login"
            )
        ).rejects.toMatchObject({ code: "OTP_ALREADY_USED" });
    });

    it("invalidates a challenge when the email provider fails", async () => {
        const repository = new FakeOtpRepository();
        const service = new OtpService(repository, async () => {
            throw new ApiError(503, "EMAIL_DELIVERY_FAILED", "failed");
        });
        await expect(
            service.issue("person@example.com", "login")
        ).rejects.toMatchObject({ code: "EMAIL_DELIVERY_FAILED" });
        expect([...repository.records.values()][0]?.consumedAt).toBeInstanceOf(
            Date
        );
    });
});
