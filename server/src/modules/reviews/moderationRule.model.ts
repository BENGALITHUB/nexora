import { Schema, model } from "mongoose";

export const MODERATION_SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type ModerationSeverity = (typeof MODERATION_SEVERITIES)[number];

export const MODERATION_ACTIONS = ["MASK", "HOLD"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

const moderationRuleSchema = new Schema(
    {
        ruleId: { type: String, required: true, unique: true, index: true },
        term: { type: String, required: true, trim: true, maxlength: 120 },
        normalizedTerm: { type: String, required: true, unique: true, index: true },
        isPhrase: { type: Boolean, default: false },
        severity: {
            type: String,
            enum: MODERATION_SEVERITIES,
            default: "MEDIUM",
            index: true,
        },
        action: {
            type: String,
            enum: MODERATION_ACTIONS,
            required: true,
            default: "MASK",
            index: true,
        },
        active: { type: Boolean, default: true, index: true },
        notes: { type: String, trim: true, maxlength: 300, default: "" },
        createdBy: { type: Schema.Types.ObjectId, ref: "User" },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true, collection: "moderationrules" }
);

export const ModerationRuleModel = model("ModerationRule", moderationRuleSchema);
