import {
    createCipheriv,
    createDecipheriv,
    createHash,
    createHmac,
    randomBytes,
    randomInt,
    randomUUID,
    timingSafeEqual,
} from "node:crypto";
import { env } from "../../config/environment.js";

export const START_JOB_OTP_MAX_ATTEMPTS = 5;
export const START_JOB_OTP_RESEND_COOLDOWN_MS = 60_000;
export const START_JOB_OTP_MAX_GENERATIONS = 5;

export function getStartJobOtpTtlMs(): number {
    const rawMinutes = Number(process.env.START_JOB_OTP_TTL_MINUTES);
    const minutes =
        Number.isFinite(rawMinutes) && rawMinutes >= 1 && rawMinutes <= 120
            ? Math.floor(rawMinutes)
            : 10;
    return minutes * 60_000;
}

function getEncryptionKey(): Buffer {
    return createHash("sha256")
        .update(`nexora-start-job-otp-aes:${env.OTP_HMAC_SECRET}`, "utf8")
        .digest();
}

export function generateStartJobOtpCode(): string {
    return randomInt(1000, 10_000).toString();
}

export function hashStartJobOtp(params: {
    otpId: string;
    bookingId: string;
    customerId: string;
    providerId: string;
    otp: string;
}): string {
    return createHmac("sha256", env.OTP_HMAC_SECRET)
        .update(
            `${params.otpId}\u0000${params.bookingId}\u0000${params.customerId}\u0000${params.providerId}\u0000${params.otp}`,
            "utf8"
        )
        .digest("hex");
}

export function safeCompareStartJobOtpHash(leftHex: string, rightHex: string): boolean {
    if (!/^[a-f\d]{64}$/i.test(leftHex) || !/^[a-f\d]{64}$/i.test(rightHex)) {
        return false;
    }
    return timingSafeEqual(Buffer.from(leftHex, "hex"), Buffer.from(rightHex, "hex"));
}

export function encryptStartJobOtp(params: {
    bookingId: string;
    customerId: string;
    otpId: string;
    otp: string;
}): string {
    const iv = randomBytes(12);
    const key = getEncryptionKey();
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(
        Buffer.from(`${params.bookingId}:${params.customerId}:${params.otpId}`, "utf8")
    );
    const encrypted = Buffer.concat([cipher.update(params.otp, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptStartJobOtp(params: {
    bookingId: string;
    customerId: string;
    otpId: string;
    encryptedPayload: string;
}): string | null {
    try {
        const parts = String(params.encryptedPayload || "").split(".");
        if (parts.length !== 3) return null;
        const [ivB64, tagB64, dataB64] = parts;
        const iv = Buffer.from(ivB64, "base64url");
        const tag = Buffer.from(tagB64, "base64url");
        const data = Buffer.from(dataB64, "base64url");
        const key = getEncryptionKey();
        const decipher = createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAAD(
            Buffer.from(`${params.bookingId}:${params.customerId}:${params.otpId}`, "utf8")
        );
        decipher.setAuthTag(tag);
        const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
        return decrypted.toString("utf8");
    } catch {
        return null;
    }
}

export interface StartJobOtpSubdoc {
    otpId: string;
    otpHash: string;
    encryptedOtp: string;
    customerId: unknown;
    providerId: unknown;
    generatedAt: Date;
    expiresAt: Date;
    attempts: number;
    generationCount: number;
    lastGeneratedAt: Date;
    usedAt?: Date;
    invalidatedAt?: Date;
    invalidationReason?: string;
}

export function buildStartJobOtpRecord(params: {
    bookingId: string;
    customerId: string;
    providerId: string;
    previousGenerationCount?: number;
    now?: Date;
}): { otp: string; record: StartJobOtpSubdoc } {
    const now = params.now || new Date();
    const otpId = randomUUID();
    const otp = generateStartJobOtpCode();
    const ttlMs = getStartJobOtpTtlMs();
    const expiresAt = new Date(now.getTime() + ttlMs);

    const otpHash = hashStartJobOtp({
        otpId,
        bookingId: params.bookingId,
        customerId: params.customerId,
        providerId: params.providerId,
        otp,
    });
    const encryptedOtp = encryptStartJobOtp({
        bookingId: params.bookingId,
        customerId: params.customerId,
        otpId,
        otp,
    });

    return {
        otp,
        record: {
            otpId,
            otpHash,
            encryptedOtp,
            customerId: params.customerId,
            providerId: params.providerId,
            generatedAt: now,
            expiresAt,
            attempts: 0,
            generationCount: (params.previousGenerationCount || 0) + 1,
            lastGeneratedAt: now,
            usedAt: undefined,
            invalidatedAt: undefined,
            invalidationReason: undefined,
        },
    };
}

export interface CustomerStartJobOtpView {
    otp: string;
    expiresAt: string;
    generatedAt: string;
    attemptsRemaining: number;
}

export function extractCustomerStartJobOtpView(
    booking: any,
    authenticatedCustomerId?: string,
    now: Date = new Date()
): CustomerStartJobOtpView | null {
    if (!booking || !authenticatedCustomerId) return null;
    const bookingCustomerId = booking.customerId?._id
        ? String(booking.customerId._id)
        : booking.customerId
          ? String(booking.customerId)
          : "";
    if (!bookingCustomerId || bookingCustomerId !== String(authenticatedCustomerId)) {
        return null;
    }
    if (booking.status !== "PROVIDER_ARRIVED") {
        return null;
    }

    const meta = booking.startJobOtp;
    if (!meta || !meta.otpId || !meta.encryptedOtp) return null;
    if (meta.usedAt || meta.invalidatedAt) return null;

    const expiresAt = new Date(meta.expiresAt);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) {
        return null;
    }

    const attempts = Number(meta.attempts || 0);
    if (attempts >= START_JOB_OTP_MAX_ATTEMPTS) {
        return null;
    }

    const decrypted = decryptStartJobOtp({
        bookingId: String(booking.bookingId),
        customerId: bookingCustomerId,
        otpId: String(meta.otpId),
        encryptedPayload: String(meta.encryptedOtp),
    });
    if (!decrypted) return null;

    return {
        otp: decrypted,
        expiresAt: expiresAt.toISOString(),
        generatedAt: meta.generatedAt
            ? new Date(meta.generatedAt).toISOString()
            : now.toISOString(),
        attemptsRemaining: Math.max(0, START_JOB_OTP_MAX_ATTEMPTS - attempts),
    };
}

export function sanitizeBookingForNonCustomer<T extends Record<string, any> | null | undefined>(
    booking: T
): T {
    if (!booking || typeof booking !== "object") return booking;
    const clone: Record<string, any> = { ...booking };
    delete clone.serviceOtp;
    if (clone.startJobOtp && typeof clone.startJobOtp === "object") {
        clone.startJobOtp = {
            generatedAt: clone.startJobOtp.generatedAt,
            expiresAt: clone.startJobOtp.expiresAt,
            attempts: clone.startJobOtp.attempts ?? 0,
            generationCount: clone.startJobOtp.generationCount ?? 0,
            usedAt: clone.startJobOtp.usedAt,
            invalidatedAt: clone.startJobOtp.invalidatedAt,
            hasActiveOtp:
                Boolean(clone.startJobOtp.otpId) &&
                !clone.startJobOtp.usedAt &&
                !clone.startJobOtp.invalidatedAt &&
                new Date(clone.startJobOtp.expiresAt).getTime() > Date.now(),
        };
    }
    return clone as T;
}
