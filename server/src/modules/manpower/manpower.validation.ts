import { z } from "zod";

export const createManpowerSchema = z.object({
    workTitle: z.string().trim().min(3, "Work title is required").max(160),
    category: z.string().trim().min(2, "Manpower category is required").max(80),
    description: z.string().trim().min(10, "Work description must be at least 10 characters").max(2000),
    numWorkers: z.coerce.number().int().min(1, "At least 1 worker is required").max(100),
    requiredSkills: z.array(z.string().trim().min(1)).default([]),
    address: z.string().trim().min(5, "Work location address is required").max(300),
    formattedAddress: z.string().trim().max(400).optional(),
    placeId: z.string().trim().max(256).optional(),
    city: z.string().trim().min(2).max(80).default("Dinhata"),
    district: z.string().trim().min(2).max(80).default("Cooch Behar"),
    state: z.string().trim().min(2).max(80).default("West Bengal"),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code").default("736135"),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    requiredDate: z.string().trim().min(4, "Start date is required"),
    endDate: z.string().trim().optional(),
    durationDays: z.coerce.number().int().min(1).max(365).default(1),
    workingHours: z.string().trim().min(2).max(80).default("09:00 AM - 06:00 PM"),
    dailyWagePerWorker: z.coerce.number().min(100, "Daily wage must be at least ₹100").max(50000),
    budgetEstimated: z.coerce.number().min(100).max(10000000),
    specialInstructions: z.string().trim().max(1000).optional(),
    idempotencyKey: z.string().trim().max(100).optional(),
    supportingImages: z
        .array(
            z.object({
                publicId: z.string(),
                secureUrl: z.string().optional(),
                resourceType: z.string().optional(),
            })
        )
        .optional(),
}).superRefine((data, ctx) => {
    const hasLat = data.latitude !== undefined;
    const hasLng = data.longitude !== undefined;
    if (hasLat !== hasLng) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Both latitude and longitude must be provided together.",
            path: hasLat ? ["longitude"] : ["latitude"],
        });
    }
    if (hasLat && hasLng && data.latitude === 0 && data.longitude === 0) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Please select a valid work-site location on the map.",
            path: ["latitude"],
        });
    }
});

export const adminReviewManpowerSchema = z.object({
    decision: z.enum(["APPROVED", "REJECTED", "NEEDS_CLARIFICATION"]),
    reason: z.string().trim().max(1000).optional(),
    remarks: z.string().trim().max(1000).optional(),
});

export const sendManpowerOffersSchema = z.object({
    providerIds: z.array(z.string().min(1)).min(1, "Select at least one worker"),
    offeredDailyWage: z.coerce.number().min(100).max(50000).optional(),
});

export const confirmCrewSchema = z.object({
    providerIds: z.array(z.string().min(1)).min(1, "Select at least one worker to confirm"),
});

export const assignSupervisorSchema = z.object({
    supervisorId: z.string().min(1, "Supervisor selection is required"),
    responsibilities: z.string().trim().min(3, "Define supervisor responsibilities").max(500),
    shareContactWithCustomer: z.boolean().default(true),
});

export const replaceWorkerSchema = z.object({
    oldProviderId: z.string().min(1),
    newProviderId: z.string().min(1),
    reason: z.string().trim().min(5, "Replacement reason is required").max(500),
});

export const respondManpowerOfferSchema = z.object({
    action: z.enum(["accept", "decline"]),
    reason: z.string().trim().max(500).optional(),
});

export const workerAttendanceSchema = z.object({
    date: z.string().trim().min(8).max(20).optional(),
    action: z.enum(["ARRIVED", "START_WORK", "PRESENT", "HALF_DAY", "ABSENT", "COMPLETE_WORK"]),
    progressNote: z.string().trim().max(500).optional(),
});

export const customerConfirmCompletionSchema = z.object({
    note: z.string().trim().max(500).optional(),
});

export const adminBulkManpowerSchema = z.object({
    requirementIds: z.array(z.string().min(1)).min(1),
    action: z.enum(["APPROVED", "REJECTED"]),
    reason: z.string().trim().max(500).optional(),
});
