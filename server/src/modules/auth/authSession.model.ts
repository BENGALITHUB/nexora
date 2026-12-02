import { Schema, model } from "mongoose";

const authSessionSchema = new Schema(
    {
        sessionId: { type: String, required: true, unique: true, index: true },
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        refreshTokenHash: { type: String, required: true, select: false },
        csrfTokenHash: { type: String, required: true, select: false },
        expiresAt: { type: Date, required: true },
        revokedAt: { type: Date, default: null },
        sessionType: {
            type: String,
            enum: ["public", "admin"],
            default: "public",
            index: true,
        },
        lastActivityAt: { type: Date, default: Date.now },
        scope: { type: String, enum: ["full", "password_change"], default: "full" },
        passwordVersion: String,
        ipHash: String,
        userAgent: { type: String, maxlength: 500 },
    },
    { timestamps: true }
);

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthSessionModel = model("AuthSession", authSessionSchema);
