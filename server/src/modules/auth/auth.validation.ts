import { z } from "zod";
import { otpPurposes } from "./otpChallenge.model.js";

export const publicOtpPurposes = ["login", "registration"] as const;

const email = z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase());

export const sendOtpSchema = z.object({
    email,
    purpose: z.enum(publicOtpPurposes),
});

export const verifyOtpSchema = sendOtpSchema.extend({
    challengeId: z.string().uuid(),
    otp: z.string().regex(/^\d{6}$/, "OTP must contain exactly six digits"),
});

export const resendOtpSchema = sendOtpSchema.extend({
    challengeId: z.string().uuid(),
});

export const loginSchema = z.object({
    email,
    password: z.string().min(1, "Password is required").max(128),
    role: z.enum(["customer", "provider"]).optional(),
});

export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(128)
        .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
        .regex(/[a-z]/, "Password must contain at least one lowercase letter")
        .regex(/\d/, "Password must contain at least one digit")
        .regex(
            /[^A-Za-z0-9]/,
            "Password must contain at least one special character"
        ),
});

export const forgotPasswordSchema = z.object({
    email,
});

export const resetPasswordSchema = z.object({
    token: z.string().min(1, "Reset token is required"),
    email,
    newPassword: z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(128)
        .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
        .regex(/[a-z]/, "Password must contain at least one lowercase letter")
        .regex(/\d/, "Password must contain at least one digit")
        .regex(
            /[^A-Za-z0-9]/,
            "Password must contain at least one special character"
        ),
});
