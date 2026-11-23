import { z } from "zod";

const email = z
    .string()
    .trim()
    .email("Enter a valid administrative email address")
    .max(254)
    .transform((value) => value.toLowerCase());

export const adminLoginSchema = z.object({
    email,
    password: z.string().min(1, "Password is required").max(128),
});

export const adminVerifyOtpSchema = z.object({
    email,
    challengeId: z.string().uuid("Invalid challenge identifier"),
    otp: z.string().regex(/^\d{6}$/, "Administrative code must contain exactly six digits"),
});

export const adminResendOtpSchema = z.object({
    email,
    challengeId: z.string().uuid("Invalid challenge identifier"),
});
