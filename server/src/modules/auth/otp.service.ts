import { randomUUID } from "node:crypto";
import { ApiError } from "../../utils/apiError.js";
import { normalizeEmail } from "../../utils/normalization.js";
import type { OtpMailer } from "../../services/email/email.service.js";
import {
    OTP_MAX_ATTEMPTS,
    OTP_MAX_RESENDS,
    OTP_RESEND_COOLDOWN_MS,
    OTP_TTL_MS,
} from "./otp.constants.js";
import { createOtpVerifier, generateOtp, safeEqualHex } from "./otp.crypto.js";
import type { OtpPurpose } from "./otpChallenge.model.js";
import {
    mongoOtpRepository,
    type OtpChallengeRecord,
    type OtpRepository,
} from "./otp.repository.js";
import { sendOtpEmail } from "../../services/email/email.service.js";

export type IssuedOtpChallenge = {
    challengeId: string;
    expiresInSeconds: number;
    resendAvailableInSeconds: number;
};

export type VerifiedOtpChallenge = {
    challengeId: string;
    normalizedEmail: string;
    purpose: OtpPurpose;
};

export class OtpService {
    constructor(
        private readonly repository: OtpRepository,
        private readonly mailer: OtpMailer,
        private readonly now: () => Date = () => new Date()
    ) {}

    async issue(
        email: string,
        purpose: OtpPurpose,
        resendCount = 0
    ): Promise<IssuedOtpChallenge> {
        const normalizedEmail = normalizeEmail(email);
        const challengeId = randomUUID();
        const otp = generateOtp();
        const issuedAt = this.now();
        const record: OtpChallengeRecord = {
            challengeId,
            normalizedEmail,
            purpose,
            otpVerifier: createOtpVerifier(
                challengeId,
                normalizedEmail,
                purpose,
                otp
            ),
            expiresAt: new Date(issuedAt.getTime() + OTP_TTL_MS),
            attempts: 0,
            resendCount,
            lastSentAt: issuedAt,
            consumedAt: null,
            verifiedAt: null,
            registrationCompletedAt: null,
        };

        await this.repository.create(record);
        try {
            await this.mailer(normalizedEmail, otp);
        } catch (error) {
            await this.repository.invalidate(challengeId, this.now());
            throw error;
        }

        return {
            challengeId,
            expiresInSeconds: OTP_TTL_MS / 1000,
            resendAvailableInSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
        };
    }

    async verify(
        email: string,
        challengeId: string,
        otp: string,
        purpose: OtpPurpose
    ): Promise<VerifiedOtpChallenge> {
        const normalizedEmail = normalizeEmail(email);
        const challenge = await this.repository.find(challengeId);
        if (
            !challenge ||
            challenge.normalizedEmail !== normalizedEmail ||
            challenge.purpose !== purpose
        ) {
            throw new ApiError(
                400,
                "INVALID_OTP",
                "The verification code is not valid."
            );
        }

        const now = this.now();
        if (challenge.consumedAt) {
            throw new ApiError(
                409,
                "OTP_ALREADY_USED",
                "This verification code has already been used."
            );
        }
        if (challenge.expiresAt.getTime() <= now.getTime()) {
            await this.repository.invalidate(challengeId, now);
            throw new ApiError(
                410,
                "OTP_EXPIRED",
                "The verification code has expired."
            );
        }
        if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
            throw new ApiError(
                429,
                "OTP_ATTEMPTS_EXCEEDED",
                "Too many verification attempts. Request a new code."
            );
        }

        const candidate = createOtpVerifier(
            challengeId,
            normalizedEmail,
            purpose,
            otp
        );
        if (!safeEqualHex(candidate, challenge.otpVerifier)) {
            const attempts = await this.repository.incrementAttempt(
                challengeId,
                now
            );
            if (attempts === null || attempts >= OTP_MAX_ATTEMPTS) {
                throw new ApiError(
                    429,
                    "OTP_ATTEMPTS_EXCEEDED",
                    "Too many verification attempts. Request a new code."
                );
            }
            throw new ApiError(
                400,
                "INVALID_OTP",
                "The verification code is not valid.",
                {
                    attemptsRemaining: OTP_MAX_ATTEMPTS - attempts,
                }
            );
        }

        const consumed = await this.repository.consume(
            challengeId,
            challenge.otpVerifier,
            now
        );
        if (!consumed) {
            throw new ApiError(
                409,
                "OTP_ALREADY_USED",
                "This verification code has already been used."
            );
        }
        return { challengeId, normalizedEmail, purpose };
    }

    async resend(
        email: string,
        challengeId: string,
        purpose: OtpPurpose
    ): Promise<IssuedOtpChallenge> {
        const normalizedEmail = normalizeEmail(email);
        const now = this.now();
        const challenge = await this.repository.find(challengeId);
        if (
            !challenge ||
            challenge.normalizedEmail !== normalizedEmail ||
            challenge.purpose !== purpose
        ) {
            throw new ApiError(
                400,
                "INVALID_CHALLENGE",
                "The verification request is not valid."
            );
        }
        if (challenge.consumedAt) {
            throw new ApiError(
                409,
                "OTP_ALREADY_USED",
                "This verification request is no longer active."
            );
        }
        if (challenge.resendCount >= OTP_MAX_RESENDS) {
            throw new ApiError(
                429,
                "OTP_RESEND_LIMIT",
                "The resend limit has been reached."
            );
        }

        const elapsed = now.getTime() - challenge.lastSentAt.getTime();
        if (elapsed < OTP_RESEND_COOLDOWN_MS) {
            const retryAfter = Math.ceil(
                (OTP_RESEND_COOLDOWN_MS - elapsed) / 1000
            );
            throw new ApiError(
                429,
                "OTP_RESEND_COOLDOWN",
                "Please wait before requesting another code.",
                {
                    retryAfterSeconds: retryAfter,
                }
            );
        }

        const invalidated = await this.repository.invalidateForResend(
            challengeId,
            normalizedEmail,
            purpose,
            new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS),
            OTP_MAX_RESENDS,
            now
        );
        if (!invalidated) {
            throw new ApiError(
                409,
                "OTP_CHALLENGE_CHANGED",
                "A newer verification request is already active."
            );
        }
        return this.issue(normalizedEmail, purpose, challenge.resendCount + 1);
    }
}

export const otpService = new OtpService(mongoOtpRepository, sendOtpEmail);
