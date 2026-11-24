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

export const otpVerificationSchema = z.object({
    otp: z
        .string()
        .trim()
        .regex(/^\d{6}$/, "Enter the complete six-digit verification code"),
});

export type MobileLoginValues = z.infer<typeof mobileLoginSchema>;
export type EmailLoginValues = z.infer<typeof emailLoginSchema>;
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
    | "account-pending-approval"
    | "account-under-review"
    | "account-rejected"
    | "invalid-otp"
    | "expired-otp"
    | "too-many-attempts"
    | "resend-limit"
    | "session-expired";

export type PendingVerificationRequest = {
    email: string;
    selectedContext: PublicLoginRole;
};
