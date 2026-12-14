import { z } from "zod";

const email = z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase());
const mobile = z
    .string()
    .trim()
    .regex(/^(?:\+91)?[6-9]\d{9}$/);
const optionalPostalField = z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => (value ? value : undefined));

const base = z.object({
    challengeId: z.string().uuid(),
    fullName: z.string().trim().min(3).max(100),
    email,
    mobile,
    address: z.string().trim().min(10).max(300),
    state: z.string().trim().min(2).max(60),
    district: z.string().trim().min(2).max(60),
    city: z.string().trim().min(2).max(80),
    pinCode: z.string().regex(/^\d{6}$/),
    postOffice: optionalPostalField,
    block: optionalPostalField,
    division: optionalPostalField,
    region: optionalPostalField,
    latitude: z
        .preprocess(
            (v) => (v === null || v === "" || Number.isNaN(v) ? undefined : v),
            z.number().min(-90).max(90).optional()
        ),
    longitude: z
        .preprocess(
            (v) => (v === null || v === "" || Number.isNaN(v) ? undefined : v),
            z.number().min(-180).max(180).optional()
        ),
});

export const customerRegistrationSchema = base.extend({
    termsAccepted: z.literal(true),
    privacyAcknowledged: z.literal(true),
});

export const providerRegistrationSchema = z.object({
    challengeId: z.string().uuid(),
    organizationName: z
        .string()
        .trim()
        .min(2, "Company / Organization Name must be at least 2 characters")
        .max(150, "Company / Organization Name must be 150 characters or fewer"),
    authorizedContactPerson: z
        .string()
        .trim()
        .min(2, "Authorized Contact Person must be at least 2 characters")
        .max(100, "Authorized Contact Person must be 100 characters or fewer"),
    fullName: z.string().trim().min(2).max(150).optional(),
    email,
    mobile,
    address: z.string().trim().min(10).max(300),
    state: z.string().trim().min(2).max(60),
    district: z.string().trim().min(2).max(60),
    city: z.string().trim().min(2).max(80),
    pinCode: z.string().regex(/^\d{6}$/),
    postOffice: optionalPostalField,
    block: optionalPostalField,
    division: optionalPostalField,
    region: optionalPostalField,
    workingAddress: optionalPostalField,
    workingPlaceId: optionalPostalField,
    latitude: z
        .preprocess(
            (v) => (v === null || v === "" || Number.isNaN(v) ? undefined : v),
            z.number().min(-90).max(90).optional()
        ),
    longitude: z
        .preprocess(
            (v) => (v === null || v === "" || Number.isNaN(v) ? undefined : v),
            z.number().min(-180).max(180).optional()
        ),
    travelRadiusKm: z
        .preprocess(
            (v) => (v === null || v === "" || Number.isNaN(v) ? undefined : v),
            z.number().min(1).max(200).optional()
        ),
    serviceCategoryIds: z
        .array(z.string().trim().min(1).max(80))
        .min(1, "Select at least one service category")
        .max(20),
    mainCategory: z
        .preprocess(
            (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
            z.string().trim().min(2).max(80).optional()
        ),
    additionalCategories: z.array(z.string().trim().min(2).max(80)).max(12).optional().default([]),
    skills: z.array(z.string().trim().min(2).max(80)).min(1).max(20),
    yearsExperience: z.number().int().min(0).max(60),
    serviceArea: z.string().trim().min(3).max(160),
    workingStart: z.string().regex(/^\d{2}:\d{2}$/),
    workingEnd: z.string().regex(/^\d{2}:\d{2}$/),
    expectedCharges: z.number().min(0).max(1_000_000),
    availability: z.enum(["available", "scheduled", "unavailable"]),
    identityDocumentType: z.enum([
        "Aadhaar Card",
        "Voter ID",
        "Driving Licence",
        "Passport",
    ]),
    panNumber: z.string().trim().max(10),
    bankAccountName: z.string().trim().max(100),
    bankAccountNumber: z.string().trim().max(18),
    bankIfsc: z.string().trim().max(11),
    termsAccepted: z.literal(true),
    privacyAcknowledged: z.literal(true).optional(),
    kycConsent: z.literal(true),
});

export type CustomerRegistrationInput = z.infer<
    typeof customerRegistrationSchema
>;
export type ProviderRegistrationInput = z.infer<
    typeof providerRegistrationSchema
>;
