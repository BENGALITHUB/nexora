import { Schema, model } from "mongoose";

export const otpPurposes = ["login", "registration", "admin_login"] as const;
export type OtpPurpose = (typeof otpPurposes)[number];

const otpChallengeSchema = new Schema(
    {
        challengeId: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        normalizedEmail: { type: String, required: true, index: true },
        purpose: { type: String, enum: otpPurposes, required: true },
        otpVerifier: { type: String, required: true, select: false },
        expiresAt: { type: Date, required: true },
        attempts: { type: Number, default: 0, required: true },
        resendCount: { type: Number, default: 0, required: true },
        lastSentAt: { type: Date, required: true },
        consumedAt: { type: Date, default: null },
        verifiedAt: { type: Date, default: null },
        registrationCompletedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 });
otpChallengeSchema.index({ normalizedEmail: 1, purpose: 1, createdAt: -1 });

export const OtpChallengeModel = model("OtpChallenge", otpChallengeSchema);
