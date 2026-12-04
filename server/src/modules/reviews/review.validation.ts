import { z } from "zod";
import { MODERATION_ACTIONS, MODERATION_SEVERITIES } from "./moderationRule.model.js";
import { WARNING_VIOLATION_CATEGORIES } from "./userWarning.model.js";

export const submitReviewSchema = z.object({
    bookingId: z.string().trim().min(3, "Booking ID is required."),
    rating: z.number().int().min(1, "Rating must be between 1 and 5.").max(5, "Rating must be between 1 and 5."),
    comment: z.string().trim().max(1000, "Comment cannot exceed 1000 characters.").optional().default(""),
});

export const reviseReviewSchema = z.object({
    comment: z.string().trim().max(1000, "Comment cannot exceed 1000 characters."),
});

export const moderationActionReasonSchema = z.object({
    reason: z
        .string()
        .trim()
        .min(5, "Please provide a moderation reason (at least 5 characters).")
        .max(500),
});

export const optionalModerationReasonSchema = z.object({
    reason: z.string().trim().max(500).optional(),
});

export const issueWarningSchema = z.object({
    violationCategory: z.enum(WARNING_VIOLATION_CATEGORIES),
    reason: z
        .string()
        .trim()
        .min(5, "Warning reason must be at least 5 characters.")
        .max(500),
    message: z.string().trim().max(1000).optional(),
});

export const createModerationRuleSchema = z.object({
    term: z.string().trim().min(2, "Term must be at least 2 characters.").max(120),
    severity: z.enum(MODERATION_SEVERITIES).optional(),
    action: z.enum(MODERATION_ACTIONS),
    active: z.boolean().optional(),
    notes: z.string().trim().max(300).optional(),
});

export const updateModerationRuleSchema = z.object({
    term: z.string().trim().min(2).max(120).optional(),
    severity: z.enum(MODERATION_SEVERITIES).optional(),
    action: z.enum(MODERATION_ACTIONS).optional(),
    active: z.boolean().optional(),
    notes: z.string().trim().max(300).optional(),
});
