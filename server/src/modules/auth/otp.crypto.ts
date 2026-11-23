import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../../config/environment.js";
import type { OtpPurpose } from "./otpChallenge.model.js";

export function generateOtp(): string {
    return randomInt(100_000, 1_000_000).toString();
}

export function createOtpVerifier(
    challengeId: string,
    normalizedEmail: string,
    purpose: OtpPurpose,
    otp: string
): string {
    return createHmac("sha256", env.OTP_HMAC_SECRET)
        .update(
            `${challengeId}\u0000${normalizedEmail}\u0000${purpose}\u0000${otp}`,
            "utf8"
        )
        .digest("hex");
}

export function safeEqualHex(left: string, right: string): boolean {
    if (!/^[a-f\d]{64}$/i.test(left) || !/^[a-f\d]{64}$/i.test(right))
        return false;
    return timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
}

export function createPrivateKey(value: string): string {
    return createHmac("sha256", env.OTP_HMAC_SECRET)
        .update(value, "utf8")
        .digest("hex");
}
