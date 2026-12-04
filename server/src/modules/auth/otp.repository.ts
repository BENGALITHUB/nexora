import { OtpChallengeModel, type OtpPurpose } from "./otpChallenge.model.js";

export type OtpChallengeRecord = {
    challengeId: string;
    normalizedEmail: string;
    purpose: OtpPurpose;
    otpVerifier: string;
    expiresAt: Date;
    attempts: number;
    resendCount: number;
    lastSentAt: Date;
    consumedAt: Date | null;
    verifiedAt: Date | null;
    registrationCompletedAt: Date | null;
};

export interface OtpRepository {
    create(record: OtpChallengeRecord): Promise<void>;
    find(challengeId: string): Promise<OtpChallengeRecord | null>;
    invalidate(challengeId: string, at: Date): Promise<void>;
    incrementAttempt(challengeId: string, at: Date): Promise<number | null>;
    consume(challengeId: string, verifier: string, at: Date): Promise<boolean>;
    invalidateForResend(
        challengeId: string,
        email: string,
        purpose: OtpPurpose,
        cooldownThreshold: Date,
        maxResends: number,
        at: Date
    ): Promise<OtpChallengeRecord | null>;
}

function plain(
    document: Record<string, unknown> | null
): OtpChallengeRecord | null {
    return document as OtpChallengeRecord | null;
}

export const mongoOtpRepository: OtpRepository = {
    async create(record) {
        await OtpChallengeModel.create(record);
    },

    async find(challengeId) {
        const result = await OtpChallengeModel.findOne({ challengeId })
            .select("+otpVerifier")
            .lean();
        return plain(result as unknown as Record<string, unknown> | null);
    },

    async invalidate(challengeId, at) {
        await OtpChallengeModel.updateOne(
            { challengeId, consumedAt: null },
            { $set: { consumedAt: at } }
        );
    },

    async incrementAttempt(challengeId, at) {
        const result = await OtpChallengeModel.findOneAndUpdate(
            {
                challengeId,
                consumedAt: null,
                expiresAt: { $gt: at },
                attempts: { $lt: 5 },
            },
            { $inc: { attempts: 1 } },
            { returnDocument: "after" }
        ).lean();
        return result ? Number(result.attempts) : null;
    },

    async consume(challengeId, verifier, at) {
        const result = await OtpChallengeModel.updateOne(
            {
                challengeId,
                otpVerifier: verifier,
                consumedAt: null,
                expiresAt: { $gt: at },
                attempts: { $lt: 5 },
            },
            { $set: { consumedAt: at, verifiedAt: at } }
        );
        return result.modifiedCount === 1;
    },

    async invalidateForResend(
        challengeId,
        email,
        purpose,
        cooldownThreshold,
        maxResends,
        at
    ) {
        const result = await OtpChallengeModel.findOneAndUpdate(
            {
                challengeId,
                normalizedEmail: email,
                purpose,
                consumedAt: null,
                lastSentAt: { $lte: cooldownThreshold },
                resendCount: { $lt: maxResends },
            },
            { $set: { consumedAt: at } },
            { returnDocument: "before" }
        )
            .select("+otpVerifier")
            .lean();
        return plain(result as unknown as Record<string, unknown> | null);
    },
};

export async function claimRegistrationChallenge(
    challengeId: string,
    normalizedEmail: string
): Promise<boolean> {
    const now = new Date();
    const verifiedSince = new Date(now.getTime() - 30 * 60 * 1000);
    const result = await OtpChallengeModel.updateOne(
        {
            challengeId,
            normalizedEmail,
            purpose: "registration",
            consumedAt: { $ne: null },
            verifiedAt: { $ne: null },
            registrationCompletedAt: null,
            $or: [
                { expiresAt: { $gt: now } },
                { verifiedAt: { $gt: verifiedSince } },
            ],
        },
        { $set: { registrationCompletedAt: now } }
    );
    return result.modifiedCount === 1;
}

export async function releaseRegistrationChallenge(
    challengeId: string
): Promise<void> {
    await OtpChallengeModel.updateOne(
        { challengeId },
        { $set: { registrationCompletedAt: null } }
    );
}
