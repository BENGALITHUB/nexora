import { z } from "zod";

export const updateMatchingSettingsSchema = z.object({
    batchSize: z.number().int().min(1).max(10).optional(),
    responseTimeoutSeconds: z.number().int().min(30).max(1800).optional(),
    autoReassign: z.boolean().optional(),
    round1Km: z.number().min(1).max(50).optional(),
    round2Km: z.number().min(2).max(100).optional(),
    round3Km: z.number().min(5).max(150).optional(),
});

export const startDispatchSchema = z.object({
    round: z.number().int().min(1).max(3).optional(),
    forceRetry: z.boolean().optional(),
});

export const pauseOrCancelDispatchSchema = z.object({
    reason: z.string().trim().min(3).max(500).optional(),
});

export const manualOfferSchema = z.object({
    providerId: z.string().trim().min(1),
    mode: z.enum(["OFFER", "ASSIGN"]).default("OFFER"),
});
