import { z } from "zod";
import { indianMobileSchema } from "../registration/registrationSchemas";

export const mobileLoginSchema = z.object({
    mobile: indianMobileSchema,
});

export const emailLoginSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Enter a valid email address")
        .max(254)
        .transform((value) => value.toLowerCase()),
});

export const passwordLoginSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Enter a valid email address")
        .max(254)
        .transform((value) => value.toLowerCase()),
    password: z
        .string()
        .min(1, "Password is required"),
});

export const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1, "Current password is required"),
        newPassword: z
            .string()
            .min(8, "Password must be at least 8 characters long")
            .regex(/[A-Z]/, "Password must include at least one uppercase letter")
            .regex(/[a-z]/, "Password must include at least one lowercase letter")
            .regex(/\d/, "Password must include at least one number")
            .regex(/[^A-Za-z0-9]/, "Password must include at least one special character"),
        confirmPassword: z.string().min(1, "Please confirm your new password"),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: "New passwords do not match",
        path: ["confirmPassword"],
    });

export const forgotPasswordSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Enter a valid email address")
        .max(254)
        .transform((value) => value.toLowerCase()),
});

export const resetPasswordSchema = z
    .object({
        newPassword: z
            .string()
            .min(8, "Password must be at least 8 characters long")
            .regex(/[A-Z]/, "Password must include at least one uppercase letter")
            .regex(/[a-z]/, "Password must include at least one lowercase letter")
            .regex(/\d/, "Password must include at least one number")
            .regex(/[^A-Za-z0-9]/, "Password must include at least one special character"),
        confirmPassword: z.string().min(1, "Please confirm your new password"),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: "Passwords do not match",
        path: ["confirmPassword"],
    });

export const otpVerificationSchema = z.object({
    otp: z
        .string()
        .trim()
        .regex(/^\d{6}$/, "Enter the complete six-digit verification code"),
});

export type MobileLoginValues = z.infer<typeof mobileLoginSchema>;
export type EmailLoginValues = z.infer<typeof emailLoginSchema>;
export type PasswordLoginValues = z.infer<typeof passwordLoginSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type OtpVerificationValues = z.infer<typeof otpVerificationSchema>;

export function normalizeIndianMobile(value: string): string {
    const digits = value.replace(/\D/g, "");
    return digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : digits;
}

export function toIndianE164(value: string): string {
    return `+91${normalizeIndianMobile(value)}`;
}

export function maskIndianMobile(value: string): string {
    const normalized = normalizeIndianMobile(value);
    return `+91 ••••••${normalized.slice(-4)}`;
}

export function maskEmail(value: string): string {
    const [local = "", domain = ""] = value.split("@");
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}${"•".repeat(Math.max(3, local.length - visible.length))}@${domain}`;
}

export type PublicLoginRole = "customer" | "provider";

export type AuthFailureCode =
    | "idle"
    | "service-unavailable"
    | "network-error"
    | "account-unavailable"
    | "account-suspended"
    | "provider-not-active"
    | "temporary-password-expired"
    | "invalid-credentials"
    | "invalid-otp"
    | "expired-otp"
    | "too-many-attempts"
    | "resend-limit"
    | "session-expired";

export type PendingVerificationRequest = {
    email: string;
    selectedContext: PublicLoginRole;
};
