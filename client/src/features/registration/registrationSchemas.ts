import { z } from "zod";

export const serviceCategoryValues = [
    "Electrician",
    "Plumber",
    "Carpenter",
    "AC Technician",
    "Home Cleaning",
    "Painter",
    "General Helper / Labour",
] as const;

export const identityDocumentValues = [
    "Aadhaar Card",
    "Voter ID",
    "Driving Licence",
    "Passport",
] as const;

export const indianMobileSchema = z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number");

const pinCodeSchema = z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter a valid 6-digit PIN code");

const optionalPostalField = z
    .string()
    .trim()
    .max(100, "Must be 100 characters or fewer")
    .optional();

const requiredEmailSchema = z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Enter a valid email address")
    .max(254, "Email address is too long")
    .transform((value) => value.toLowerCase());

const isFile = (value: unknown): value is File =>
    typeof File !== "undefined" && value instanceof File;

const optionalFile = (acceptedTypes: readonly string[], maxSize: number) =>
    z
        .custom<File>(isFile, "Select a valid file")
        .refine(
            (file) => acceptedTypes.includes(file.type),
            "This file type is not supported"
        )
        .refine(
            (file) => file.size <= maxSize,
            "The selected file is too large"
        )
        .optional();

const requiredFile = (acceptedTypes: readonly string[], maxSize: number) =>
    z
        .custom<File>(isFile, "Select a file to continue")
        .refine(
            (file) => acceptedTypes.includes(file.type),
            "This file type is not supported"
        )
        .refine(
            (file) => file.size <= maxSize,
            "The selected file is too large"
        );

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const DOCUMENT_TYPES = [...IMAGE_TYPES, "application/pdf"] as const;
const FIVE_MB = 5 * 1024 * 1024;
const TEN_MB = 10 * 1024 * 1024;

export const customerPersonalSchema = z.object({
    fullName: z
        .string()
        .trim()
        .min(3, "Full name must be at least 3 characters")
        .max(100, "Full name must be 100 characters or fewer"),
    mobile: indianMobileSchema,
    email: requiredEmailSchema,
    profilePhoto: optionalFile(IMAGE_TYPES, FIVE_MB),
});

export const customerLocationSchema = z.object({
    state: z.string().trim().min(2, "Enter your state").max(60),
    district: z.string().trim().min(2, "Enter your district").max(60),
    city: z.string().trim().min(2, "Enter your city or town").max(80),
    pinCode: pinCodeSchema,
    postOffice: optionalPostalField,
    block: optionalPostalField,
    division: optionalPostalField,
    region: optionalPostalField,
    address: z
        .string()
        .trim()
        .min(10, "Please provide a more complete address")
        .max(300, "Address must be 300 characters or fewer"),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
});

export const customerReviewSchema = z.object({
    termsAccepted: z
        .boolean()
        .refine(Boolean, "You must accept the Terms and Conditions"),
    privacyAcknowledged: z
        .boolean()
        .refine(Boolean, "Please acknowledge the Privacy Policy"),
});

export const customerRegistrationSchema = customerPersonalSchema
    .extend(customerLocationSchema.shape)
    .extend(customerReviewSchema.shape);

export const providerPersonalSchema = z.object({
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
    mobile: indianMobileSchema,
    email: requiredEmailSchema,
    profilePhoto: requiredFile(IMAGE_TYPES, FIVE_MB),
    address: z
        .string()
        .trim()
        .min(10, "Please provide a more complete address")
        .max(300, "Address must be 300 characters or fewer"),
    state: z.string().trim().min(2, "Enter your state").max(60),
    district: z.string().trim().min(2, "Enter your district").max(60),
    city: z.string().trim().min(2, "Enter your city or town").max(80),
    pinCode: pinCodeSchema,
    postOffice: optionalPostalField,
    block: optionalPostalField,
    division: optionalPostalField,
    region: optionalPostalField,
});

export const providerProfessionalSchema = z.object({
    serviceCategoryIds: z
        .array(z.string().trim().min(1).max(80))
        .min(1, "Select at least one service category")
        .max(20, "You can select up to 20 service categories"),
    mainCategory: z
        .string()
        .trim()
        .min(2)
        .max(80)
        .optional(),
    additionalCategories: z.array(z.string().trim().min(2).max(80)).max(12),
    workingAddress: z.string().trim().max(300).optional(),
    workingPlaceId: z.string().trim().max(200).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    travelRadiusKm: z
        .number()
        .min(1, "Coverage radius must be at least 1 km")
        .max(200, "Coverage radius must be 200 km or fewer")
        .optional(),
    skills: z
        .array(z.string().trim().min(2).max(80))
        .min(1, "Add at least one professional skill")
        .max(20, "You can add up to 20 skills"),
    yearsExperience: z
        .number({ error: "Enter your years of experience" })
        .int("Use a whole number")
        .min(0, "Experience cannot be negative")
        .max(60, "Enter 60 years or fewer"),
    serviceArea: z
        .string()
        .trim()
        .min(3, "Describe the areas you serve")
        .max(160),
    workingStart: z.string().min(1, "Select a start time"),
    workingEnd: z.string().min(1, "Select an end time"),
    expectedCharges: z
        .number({ error: "Enter your expected service charge" })
        .min(0, "Charge cannot be negative")
        .max(1_000_000, "Enter a realistic charge"),
    availability: z.enum(["available", "scheduled", "unavailable"], {
        error: "Select your availability preference",
    }),
});

export const providerKycSchema = z.object({
    identityDocumentType: z.enum(identityDocumentValues, {
        error: "Select an identity document type",
    }),
    identityDocument: requiredFile(DOCUMENT_TYPES, TEN_MB),
    panNumber: z.union([
        z.literal(""),
        z
            .string()
            .trim()
            .toUpperCase()
            .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Enter a valid PAN number"),
    ]),
    professionalCertificate: optionalFile(DOCUMENT_TYPES, TEN_MB),
    bankAccountName: z.string().trim().max(100),
    bankAccountNumber: z
        .string()
        .trim()
        .refine(
            (value) => value === "" || /^\d{9,18}$/.test(value),
            "Enter a valid 9–18 digit account number"
        ),
    bankIfsc: z
        .string()
        .trim()
        .toUpperCase()
        .refine(
            (value) => value === "" || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value),
            "Enter a valid IFSC code"
        ),
});

export const providerReviewSchema = z.object({
    termsAccepted: z
        .boolean()
        .refine(Boolean, "You must accept the Terms and Conditions"),
    privacyAcknowledged: z
        .boolean()
        .refine(Boolean, "Please acknowledge the Privacy Policy"),
    kycConsent: z
        .boolean()
        .refine(Boolean, "Please acknowledge the KYC review notice"),
});

export const providerRegistrationSchema = providerPersonalSchema
    .extend(providerProfessionalSchema.shape)
    .extend(providerKycSchema.shape)
    .extend(providerReviewSchema.shape);

export type CustomerRegistrationValues = z.infer<
    typeof customerRegistrationSchema
>;
export type ProviderRegistrationValues = z.infer<
    typeof providerRegistrationSchema
>;
export type ServiceCategory = (typeof serviceCategoryValues)[number];
