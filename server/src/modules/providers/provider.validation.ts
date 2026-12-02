import { z } from "zod";
import { BOOKING_STATUSES } from "./provider.constants.js";

export const updateAvailabilitySchema = z.object({
    isAvailable: z.boolean(),
    availabilityStatus: z.enum(["available", "unavailable", "on_break"]).optional(),
    workingStart: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid start time HH:mm").optional(),
    workingEnd: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid end time HH:mm").optional(),
    serviceDays: z.array(z.string()).optional(),
    temporaryOffDate: z.string().optional().nullable(),
});

export const updateProfileSchema = z.object({
    fullName: z.string().min(2).max(100).optional(),
    mobile: z.string().min(10).max(15).optional(),
    bio: z.string().max(500).optional(),
    address: z.string().max(300).optional(),
    city: z.string().max(80).optional(),
    pinCode: z.string().regex(/^\d{6}$/, "Must be a valid 6-digit PIN code").optional(),
    mainCategory: z.string().optional(),
    additionalCategories: z.array(z.string()).optional(),
    skills: z.array(z.string()).optional(),
    yearsExperience: z.number().min(0).max(60).optional(),
    expectedCharges: z.number().min(50).max(50000).optional(),
    serviceArea: z.string().optional(),
    travelRadiusKm: z.number().min(1).max(50).optional(),
});

export const submitKycSchema = z.object({
    identityDocumentType: z.enum(["aadhaar", "voter_id", "driving_license", "pan"]),
    panNumber: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Invalid PAN format").optional(),
    bankAccountName: z.string().min(3).max(100),
    bankAccountNumber: z.string().min(8).max(20),
    bankIfsc: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC format"),
    bankName: z.string().min(2).max(100),
    remarks: z.string().max(500).optional(),
});

export const adminUpdateKycSchema = z.object({
    status: z.enum(["submitted", "under_review", "approved", "rejected", "resubmission_required"]),
    remarks: z.string().max(1000).optional(),
    resubmissionInstructions: z.string().max(1000).optional(),
});

export const respondRequestSchema = z.object({
    action: z.enum(["accept", "reject"]),
    reason: z.string().max(200).optional(),
});

export const updateBookingStatusSchema = z.object({
    status: z.enum(BOOKING_STATUSES),
    otp: z.string().optional(),
    note: z.string().max(300).optional(),
});

export const createSupportTicketSchema = z.object({
    category: z.enum([
        "PAYMENT_DISPUTE",
        "CUSTOMER_ISSUE",
        "KYC_INQUIRY",
        "APP_ISSUE",
        "SAFETY_REPORT",
    ]),
    subject: z.string().min(5).max(150),
    description: z.string().min(10).max(2000),
});
