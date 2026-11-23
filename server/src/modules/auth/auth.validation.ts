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
