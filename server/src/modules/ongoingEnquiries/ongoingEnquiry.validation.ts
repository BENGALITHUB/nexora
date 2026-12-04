import { z } from "zod";
import {
    ONGOING_DISPATCH_MODES,
    ONGOING_DURATION_TYPES,
    ONGOING_ENQUIRY_STATUSES,
    ONGOING_ENGAGEMENT_STATUSES,
    ONGOING_FREQUENCIES,
    ONGOING_PRICING_BASES,
    ONGOING_WEEKDAYS,
} from "./ongoingEnquiry.constants.js";

const objectIdStringSchema = z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{24}$/, "Must be a valid MongoDB ObjectId");

const ymdDateSchema = z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const ongoingEnquiryLocationSchema = z.object({
    address: z.string().trim().min(5).max(300),
    locality: z.string().trim().min(2).max(120),
    city: z.string().trim().max(80).optional(),
    pinCode: z
        .string()
        .trim()
        .regex(/^\d{6}$/, "Must be a valid 6-digit PIN code"),
});

export const createOngoingEnquirySchema = z
    .object({
        categoryId: z.string().trim().min(1).max(80),
        categoryName: z.string().trim().min(2).max(120),
        subcategoryId: z.string().trim().max(80).optional(),
        subcategoryName: z.string().trim().max(120).optional(),
        serviceId: z.string().trim().max(80).optional(),
        serviceName: z.string().trim().min(2).max(160),
        description: z.string().trim().min(10).max(2000),
        location: ongoingEnquiryLocationSchema,
        frequency: z.enum(ONGOING_FREQUENCIES),
        durationType: z.enum(ONGOING_DURATION_TYPES),
        startDate: ymdDateSchema,
        endDate: ymdDateSchema.optional(),
        preferredDays: z.array(z.enum(ONGOING_WEEKDAYS)).max(7).default([]),
        preferredTimeWindow: z.string().trim().min(2).max(80),
        expectedDurationPerVisitMinutes: z
            .number()
            .int()
            .min(15)
            .max(1440)
            .optional(),
        budgetMin: z.number().min(0).optional(),
        budgetMax: z.number().min(0).optional(),
        pricingBasis: z.enum(ONGOING_PRICING_BASES).optional(),
        dispatchMode: z.enum(ONGOING_DISPATCH_MODES),
        invitedProviderId: objectIdStringSchema.optional(),
    })
    .superRefine((val, ctx) => {
        if (val.durationType === "FIXED" && !val.endDate) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["endDate"],
                message: "End date is required when durationType is FIXED.",
            });
        }
        if (val.endDate && val.endDate < val.startDate) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["endDate"],
                message: "End date cannot be earlier than start date.",
            });
        }
        if (val.dispatchMode === "DIRECT" && !val.invitedProviderId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["invitedProviderId"],
                message:
                    "invitedProviderId is required when dispatchMode is DIRECT.",
            });
        }
        if (
            val.budgetMin !== undefined &&
            val.budgetMax !== undefined &&
            val.budgetMax < val.budgetMin
        ) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["budgetMax"],
                message: "budgetMax must be greater than or equal to budgetMin.",
            });
        }
    });

export const extendOngoingEnquirySchema = z.object({
    extraDays: z.number().int().min(1).max(30).default(7),
});

export const cancelOngoingEnquirySchema = z.object({
    reason: z.string().trim().min(3).max(500),
});

export const repostOngoingEnquirySchema = z.object({
    reason: z.string().trim().max(500).optional(),
    startDate: ymdDateSchema.optional(),
    endDate: ymdDateSchema.optional(),
});

export const expressOngoingInterestSchema = z.object({
    message: z.string().trim().max(1000).optional(),
});

export const submitOngoingProposalSchema = z.object({
    proposedRate: z.number().positive(),
    pricingBasis: z.enum(ONGOING_PRICING_BASES),
    proposedSchedule: z.string().trim().min(3).max(500),
    proposedAvailability: z.string().trim().min(2).max(300).optional(),
    proposedStartDate: ymdDateSchema,
    durationCommitment: z.string().trim().min(2).max(200).optional(),
    termsAndConditions: z.string().trim().min(5).max(2000),
    message: z.string().trim().max(1000).optional(),
});

export const selectOngoingProposalSchema = z.object({
    responseId: z.string().trim().min(1, "responseId is required"),
});

export const updateOngoingEngagementStatusSchema = z.object({
    status: z.enum(ONGOING_ENGAGEMENT_STATUSES),
    reason: z.string().trim().max(500).optional(),
});

export const adminOngoingEnquiriesPreferencesSchema = z.object({
    enabled: z.boolean(),
    defaultExpiryDays: z.number().int().min(1).max(90),
    maxExtensions: z.number().int().min(0).max(10),
});

export const adminExtendOngoingEnquirySchema = z.object({
    extraDays: z.number().int().min(1).max(30).default(7),
    reason: z.string().trim().min(3).max(500),
});

export const adminCancelOngoingEnquirySchema = z.object({
    reason: z.string().trim().min(3).max(500),
});

export const adminRepostOngoingEnquirySchema = z.object({
    reason: z.string().trim().min(3).max(500),
});

export const adminInviteProviderSchema = z.object({
    providerId: objectIdStringSchema,
    reason: z.string().trim().min(3).max(500),
});

export const adminUpdateEngagementStatusSchema = z.object({
    status: z.enum(ONGOING_ENGAGEMENT_STATUSES),
    reason: z.string().trim().min(3).max(500),
});

const adminDateQuerySchema = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional();

export const adminOngoingEnquiryQuerySchema = z
    .object({
        search: z.string().trim().max(160).optional(),
        category: z.string().trim().max(120).optional(),
        locality: z.string().trim().max(120).optional(),
        city: z.string().trim().max(80).optional(),
        pinCode: z.string().trim().regex(/^\d{6}$/).optional(),
        status: z.enum(["ALL", ...ONGOING_ENQUIRY_STATUSES]).optional(),
        dispatchMode: z.enum(["ALL", ...ONGOING_DISPATCH_MODES]).optional(),
        createdFrom: adminDateQuerySchema,
        createdTo: adminDateQuerySchema,
        expiresFrom: adminDateQuerySchema,
        expiresTo: adminDateQuerySchema,
        sortBy: z.enum(["createdAt", "expiresAt"]).optional(),
        sortOrder: z.enum(["asc", "desc"]).optional(),
        page: z.coerce.number().int().min(1).max(100000).optional(),
        limit: z.coerce.number().int().min(1).max(50).optional(),
    })
    .strict()
    .superRefine((query, ctx) => {
        for (const [fromKey, toKey] of [
            ["createdFrom", "createdTo"],
            ["expiresFrom", "expiresTo"],
        ] as const) {
            const from = query[fromKey];
            const to = query[toKey];
            if (from && to && from > to) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: [toKey],
                    message: `${toKey} must be on or after ${fromKey}.`,
                });
            }
        }
    });

export const adminOngoingEngagementQuerySchema = z.object({
    status: z.enum(["ALL", ...ONGOING_ENGAGEMENT_STATUSES]).optional(),
    search: z.string().trim().max(160).optional(),
    page: z.coerce.number().int().min(1).max(100000).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const adminEligibleProviderQuerySchema = z.object({
    search: z.string().trim().max(120).optional(),
});
