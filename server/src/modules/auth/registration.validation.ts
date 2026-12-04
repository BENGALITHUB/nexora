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
});

export const customerRegistrationSchema = base.extend({
    termsAccepted: z.literal(true),
    privacyAcknowledged: z.literal(true),
});

const serviceCategories = [
    "Electrician",
    "Plumber",
    "Carpenter",
    "AC Technician",
    "Home Cleaning",
    "Painter",
    "General Helper / Labour",
] as const;

export const providerRegistrationSchema = base.extend({
    mainCategory: z.enum(serviceCategories),
    additionalCategories: z.array(z.enum(serviceCategories)).max(6),
    skills: z.array(z.string().trim().min(2).max(40)).min(1).max(12),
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
