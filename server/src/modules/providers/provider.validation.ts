import { z } from "zod";
import { BOOKING_STATUSES } from "./provider.constants.js";

const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const weekdayBreakSchema = z.object({
    id: z.string().optional(),
    startTime: z.string().regex(hhmmRegex, "Invalid break start time HH:mm"),
    endTime: z.string().regex(hhmmRegex, "Invalid break end time HH:mm"),
    label: z.string().trim().max(60).optional(),
});

const weekdayScheduleEntrySchema = z.object({
    day: z.enum([
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ]),
    enabled: z.boolean(),
    startTime: z.string().regex(hhmmRegex, "Invalid start time HH:mm"),
    endTime: z.string().regex(hhmmRegex, "Invalid end time HH:mm"),
    breaks: z.array(weekdayBreakSchema).max(6).default([]),
});

const temporaryUnavailableEntrySchema = z.object({
    id: z.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
    fullDay: z.boolean().default(true),
    startTime: z.string().regex(hhmmRegex, "Invalid start time HH:mm").optional().nullable(),
    endTime: z.string().regex(hhmmRegex, "Invalid end time HH:mm").optional().nullable(),
    reason: z.string().trim().max(120).optional(),
});

export const updateAvailabilitySchema = z.object({
    isAvailable: z.boolean(),
    availabilityStatus: z.enum(["available", "unavailable", "on_break"]).optional(),
    workingStart: z.string().regex(hhmmRegex, "Invalid start time HH:mm").optional(),
    workingEnd: z.string().regex(hhmmRegex, "Invalid end time HH:mm").optional(),
    breakStart: z
        .union([
            z.literal(""),
            z.null(),
            z.string().regex(hhmmRegex, "Invalid break start time HH:mm"),
        ])
        .optional(),
    breakEnd: z
        .union([
            z.literal(""),
            z.null(),
            z.string().regex(hhmmRegex, "Invalid break end time HH:mm"),
        ])
        .optional(),
    serviceDays: z.array(z.string()).optional(),
    weeklySchedule: z.array(weekdayScheduleEntrySchema).length(7).optional(),
    temporaryUnavailablePeriods: z.array(temporaryUnavailableEntrySchema).max(60).optional(),
    emergencyJobsEnabled: z.boolean().optional(),
    temporaryOffDate: z.string().optional().nullable(),
});

export const updateProfileSchema = z.object({
    organizationName: z.string().trim().min(2).max(150).optional(),
    authorizedContactPerson: z.string().trim().min(2).max(100).optional(),
    serviceCategoryIds: z.array(z.string().trim().min(1).max(80)).min(1).max(20).optional(),
    fullName: z.string().trim().min(2).max(150).optional(),
    mobile: z.string().trim().min(10).max(15).optional(),
    bio: z.string().trim().max(1000).optional(),
    address: z.string().trim().max(300).optional(),
    city: z.string().trim().max(80).optional(),
    district: z.string().trim().max(80).optional(),
    state: z.string().trim().max(80).optional(),
    pinCode: z
        .union([z.literal(""), z.string().trim().regex(/^\d{6}$/, "Must be a valid 6-digit PIN code")])
        .optional(),
    mainCategory: z.string().trim().min(2).max(80).optional(),
    additionalCategories: z.array(z.string().trim().min(2).max(80)).max(20).optional(),
    skills: z.array(z.string().trim().min(2).max(120)).max(100).optional(),
    skillCapabilities: z
        .array(
            z.object({
                skill: z.string().trim().min(2).max(120),
                category: z.string().trim().max(80).optional(),
                categoryId: z.string().trim().max(80).optional(),
            })
        )
        .max(100)
        .optional(),
    yearsExperience: z.number().min(0).max(60).optional(),
    expectedCharges: z.number().min(0).max(50000).optional(),
    serviceArea: z.string().trim().optional(),
    travelRadiusKm: z.number().min(1).max(50).optional(),
    workingAddress: z.string().trim().max(300).optional(),
    workingPlaceId: z.string().trim().max(200).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    acceptingOngoingEnquiries: z.boolean().optional(),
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
            message: "Please select a valid working location on the map.",
            path: ["latitude"],
        });
    }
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

export const bookingDirectionsSchema = z
    .object({
        originMode: z.enum(["current", "working_location"]).default("working_location"),
        originLatitude: z.number().min(-90).max(90).optional(),
        originLongitude: z.number().min(-180).max(180).optional(),
    })
    .superRefine((data, ctx) => {
        if (data.originMode === "current") {
            if (
                typeof data.originLatitude !== "number" ||
                typeof data.originLongitude !== "number"
            ) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message:
                        "Current origin coordinates are required when originMode is 'current'.",
                    path: ["originLatitude"],
                });
            } else if (data.originLatitude === 0 && data.originLongitude === 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Origin coordinates cannot be (0, 0).",
                    path: ["originLatitude"],
                });
            }
        }
    });
