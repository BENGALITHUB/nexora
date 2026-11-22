import { Schema, model } from "mongoose";

const otpRateLimitSchema = new Schema(
    {
        keyHash: { type: String, required: true },
        windowStart: { type: Date, required: true },
        count: { type: Number, required: true, default: 0 },
        expiresAt: { type: Date, required: true },
    },
    { versionKey: false }
);

otpRateLimitSchema.index({ keyHash: 1, windowStart: 1 }, { unique: true });
otpRateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpRateLimitModel = model("OtpRateLimit", otpRateLimitSchema);
