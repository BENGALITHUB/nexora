import { z } from "zod";
import type { UserDocument, UserFilter } from "../users/user.model.js";

export const publicAccountFilter: UserFilter = {
    emailVerified: true,
    status: "active",
    accountStatus: { $in: ["active", null] },
    approvalStatus: { $in: ["approved", null] },
    $or: [
        { role: "customer" },
        { role: "provider", "providerProfile.kycStatus": "verified" },
    ],
};

export function isEligiblePublicAccount(user: UserDocument): boolean {
    return (
        user.emailVerified &&
        user.status === "active" &&
        (!user.accountStatus ||
            user.accountStatus === "active" ||
            user.$isDefault?.("accountStatus")) &&
        (!user.approvalStatus ||
            user.approvalStatus === "approved" ||
            user.$isDefault?.("approvalStatus")) &&
        (user.role === "customer" ||
            (user.role === "provider" &&
                user.providerProfile?.kycStatus === "verified"))
    );
}

const email = z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase());
const existingPassword = z
    .string()
    .min(1)
    .max(72)
    .refine(
        (value) => Buffer.byteLength(value, "utf8") <= 72,
        "Password exceeds bcrypt's 72-byte limit."
    );
const newPassword = existingPassword.refine(
    (value) => [...value].length >= 15 && value.trim().length > 0,
    "Use at least 15 characters for your password."
);

export const passwordLoginSchema = z.object({
    email,
    password: existingPassword,
});
export const passwordRequestSchema = z.object({ email });
export const passwordLinkSchema = z.object({
    token: z.string().regex(/^[a-f0-9]{64}$/),
    password: newPassword,
});
export const passwordChangeSchema = z.object({
    currentPassword: existingPassword,
    password: newPassword,
});
