import { z } from "zod";

export const listRegistrationsQuerySchema = z.object({
    role: z.enum(["customer", "provider", "all"]).optional().default("all"),
    status: z
        .enum(["pending", "under_review", "approved", "rejected", "all"])
        .optional()
        .default("all"),
    kycStatus: z
        .enum(["not_submitted", "pending", "under_review", "verified", "rejected", "all"])
        .optional()
        .default("all"),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

export const rejectRegistrationSchema = z.object({
    reason: z
        .string()
        .trim()
        .min(5, "Rejection reason must be at least 5 characters.")
        .max(500, "Rejection reason cannot exceed 500 characters."),
});

export const reviewRegistrationSchema = z.object({
    remarks: z.string().trim().max(1000).optional(),
});

export const approveRegistrationSchema = z.object({
    remarks: z.string().trim().max(1000).optional(),
});

export const kycDecisionSchema = z.object({
    status: z.enum(["verified", "rejected"]),
    remarks: z.string().trim().max(1000).optional(),
    reason: z.string().trim().max(500).optional(),
});

export type ListRegistrationsQuery = z.infer<
    typeof listRegistrationsQuerySchema
>;
export type RejectRegistrationInput = z.infer<
    typeof rejectRegistrationSchema
>;
export type ReviewRegistrationInput = z.infer<
    typeof reviewRegistrationSchema
>;
export type ApproveRegistrationInput = z.infer<
    typeof approveRegistrationSchema
>;
export type KycDecisionInput = z.infer<typeof kycDecisionSchema>;
