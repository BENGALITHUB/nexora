import { z } from "zod";

const optionalPositiveBudget = z.preprocess((val) => {
    if (val === "" || val === null || val === undefined) return undefined;
    return Number(val);
}, z.number().min(100, "Minimum budget is ₹100").max(50000, "Maximum budget is ₹50,000").optional());

const optionalLat = z.preprocess((val) => {
    if (val === "" || val === null || val === undefined) return undefined;
    return Number(val);
}, z.number().finite().min(-90, "Latitude must be between -90 and 90.").max(90, "Latitude must be between -90 and 90.").optional());

const optionalLng = z.preprocess((val) => {
    if (val === "" || val === null || val === undefined) return undefined;
    return Number(val);
}, z.number().finite().min(-180, "Longitude must be between -180 and 180.").max(180, "Longitude must be between -180 and 180.").optional());

const optionalQuestionResponses = z.preprocess((val) => {
    if (!val) return undefined;
    if (typeof val === "string") {
        try {
            return JSON.parse(val);
        } catch {
            return undefined;
        }
    }
    return val;
}, z.array(z.object({ questionId: z.string(), prompt: z.string(), answer: z.string() })).optional());

export const createServiceRequestSchema = z.object({
    category: z.string().trim().min(2, "Please select a service category."),
    subcategory: z.string().trim().optional(),
    serviceName: z.string().trim().min(2, "Please select or specify a service."),
    description: z
        .string()
        .trim()
        .min(10, "Please provide at least 10 characters describing your requirement.")
        .max(1000, "Description cannot exceed 1000 characters."),
    address: z
        .string()
        .trim()
        .min(5, "Please enter a complete street/house address.")
        .max(300),
    formattedAddress: z.string().trim().max(400).optional(),
    placeId: z.string().trim().max(256).optional(),
    city: z.string().trim().min(2, "Please enter a city or town.").max(80),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Must be a valid 6-digit PIN code."),
    latitude: optionalLat,
    longitude: optionalLng,
    preferredDate: z.string().trim().min(2, "Please choose a preferred date."),
    preferredTime: z.string().trim().min(2, "Please choose a preferred time."),
    urgency: z
        .enum(["IMMEDIATE", "TODAY", "SCHEDULED", "STANDARD", "HIGH", "EMERGENCY"])
        .default("TODAY"),
    budget: optionalPositiveBudget,
    preferredProviderId: z.string().trim().optional(),
    questionResponses: optionalQuestionResponses,
}).superRefine((val, ctx) => {
    const hasLat = typeof val.latitude === "number";
    const hasLng = typeof val.longitude === "number";
    if (hasLat !== hasLng) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [hasLat ? "longitude" : "latitude"],
            message: "Both latitude and longitude must be provided together.",
        });
    }
    if (hasLat && hasLng && val.latitude === 0 && val.longitude === 0) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["latitude"],
            message: "Coordinates (0, 0) are invalid.",
        });
    }
});

export const cancelServiceRequestSchema = z.object({
    reason: z.string().trim().max(300).optional(),
});

export const cancelBookingSchema = z.object({
    reason: z
        .string()
        .trim()
        .min(5, "Please provide a cancellation reason (at least 5 characters).")
        .max(500, "Cancellation reason cannot exceed 500 characters."),
});

export const createManpowerRequirementSchema = z.object({
    workType: z.string().trim().min(2),
    numWorkers: z.number().min(1).max(100),
    description: z.string().trim().min(10).max(2000),
    address: z.string().trim().min(5).max(300),
    city: z.string().trim().optional(),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Must be 6-digit PIN code"),
    requiredDate: z.string().trim().min(2),
    durationDays: z.number().min(1).max(365).default(1),
    budgetEstimated: z.number().min(500).max(500000).optional(),
});

export const createReviewSchema = z.object({
    bookingId: z.string().trim().min(3),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional().default(""),
});

export const createComplaintSchema = z.object({
    category: z.enum([
        "PAYMENT_DISPUTE",
        "CUSTOMER_ISSUE",
        "KYC_INQUIRY",
        "APP_ISSUE",
        "SAFETY_REPORT",
    ]),
    subject: z.string().trim().min(5).max(150),
    description: z.string().trim().min(10).max(2000),
    bookingId: z.string().trim().optional(),
});

export const savedAddressSchemaValidation = z.object({
    label: z.enum(["Home", "Office", "Other"]),
    addressLine: z.string().trim().min(5).max(200),
    area: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(80),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Must be 6-digit PIN code"),
    state: z.string().trim().min(2).max(80),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    isDefault: z.boolean().default(false),
});

export const updateCustomerProfileSchema = z.object({
    fullName: z.string().trim().min(2).max(100).optional(),
    mobile: z.string().trim().regex(/^[+]?[0-9\s-]{10,16}$/, "Enter a valid mobile number").optional(),
    address: z.string().trim().min(3).max(300).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    district: z.string().trim().min(2).max(60).optional(),
    state: z.string().trim().min(2).max(60).optional(),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Must be 6-digit PIN code").optional(),
});

export const updateCustomerSettingsSchema = z.object({
    smsUpdates: z.boolean().optional(),
    otpAlerts: z.boolean().optional(),
    promoNotifications: z.boolean().optional(),
    language: z.enum(["en", "bn"]).optional(),
    preferredLocation: z.string().trim().max(120).optional(),
});

export const sendMessageSchema = z.object({
    conversationId: z.string().trim().min(2),
    bookingId: z.string().trim().optional(),
    recipientId: z.string().trim().optional(),
    text: z.string().trim().min(1).max(1000),
});
