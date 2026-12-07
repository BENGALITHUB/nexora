import { Schema, model } from "mongoose";

export const WARNING_VIOLATION_CATEGORIES = [
    "PROFANITY",
    "ABUSE_HARASSMENT",
    "SPAM_PROMOTION",
    "FALSE_CLAIM",
    "PRIVACY_VIOLATION",
    "POLICY_VIOLATION",
] as const;

export type WarningViolationCategory = (typeof WARNING_VIOLATION_CATEGORIES)[number];

const userWarningSchema = new Schema(
    {
        warningId: { type: String, required: true, unique: true, index: true },
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        userRole: { type: String, enum: ["customer", "provider"], required: true },
        userName: { type: String, required: true },
        reviewId: { type: String, required: true, index: true },
        bookingId: { type: String, required: true, index: true },
        violationCategory: {
            type: String,
            enum: WARNING_VIOLATION_CATEGORIES,
            required: true,
        },
        reason: { type: String, required: true, trim: true, maxlength: 500 },
        message: { type: String, trim: true, maxlength: 1000, default: "" },
        issuedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        issuedByName: { type: String, required: true },
        emailSent: { type: Boolean, default: false },
        issuedAt: { type: Date, default: Date.now, index: true },
    },
    { timestamps: true, collection: "userwarnings" }
);

userWarningSchema.index({ userId: 1, issuedAt: -1 });

export const UserWarningModel = model("UserWarning", userWarningSchema);
