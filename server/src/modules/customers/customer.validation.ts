import { z } from "zod";

export const createServiceRequestSchema = z.object({
    category: z.string().min(2),
    subcategory: z.string().optional(),
    serviceName: z.string().min(2),
    description: z.string().min(10).max(1000),
    address: z.string().min(5).max(300),
    city: z.string().default("Dinhata"),
    pinCode: z.string().regex(/^\d{6}$/, "Must be 6-digit PIN code"),
    preferredDate: z.string().min(2),
    preferredTime: z.string().min(2),
    urgency: z.enum(["STANDARD", "HIGH", "EMERGENCY"]).default("STANDARD"),
    budget: z.number().min(100).max(50000).optional(),
});

export const createManpowerRequirementSchema = z.object({
    workType: z.string().min(2),
    numWorkers: z.number().min(1).max(100),
    description: z.string().min(10).max(2000),
    address: z.string().min(5).max(300),
    city: z.string().default("Dinhata"),
    pinCode: z.string().regex(/^\d{6}$/, "Must be 6-digit PIN code"),
    requiredDate: z.string().min(2),
    durationDays: z.number().min(1).max(365).default(1),
    budgetEstimated: z.number().min(500).max(500000).optional(),
});

export const createReviewSchema = z.object({
    bookingId: z.string().min(3),
    rating: z.number().min(1).max(5),
    comment: z.string().min(5).max(1000),
});

export const createComplaintSchema = z.object({
    category: z.enum([
        "PAYMENT_DISPUTE",
        "CUSTOMER_ISSUE",
        "KYC_INQUIRY",
        "APP_ISSUE",
        "SAFETY_REPORT",
    ]),
    subject: z.string().min(5).max(150),
    description: z.string().min(10).max(2000),
    bookingId: z.string().optional(),
});

export const savedAddressSchemaValidation = z.object({
    label: z.enum(["Home", "Office", "Other"]),
    addressLine: z.string().min(5).max(200),
    area: z.string().min(2).max(100),
    city: z.string().default("Dinhata"),
    pinCode: z.string().regex(/^\d{6}$/, "Must be 6-digit PIN code"),
    state: z.string().default("West Bengal"),
    isDefault: z.boolean().default(false),
});

export const updateCustomerProfileSchema = z.object({
    fullName: z.string().min(2).max(100).optional(),
    mobile: z.string().min(10).max(15).optional(),
    address: z.string().max(300).optional(),
    city: z.string().max(80).optional(),
    pinCode: z.string().regex(/^\d{6}$/, "Must be 6-digit PIN code").optional(),
});

export const sendMessageSchema = z.object({
    conversationId: z.string().min(2),
    bookingId: z.string().optional(),
    recipientId: z.string().min(2),
    text: z.string().min(1).max(1000),
});
