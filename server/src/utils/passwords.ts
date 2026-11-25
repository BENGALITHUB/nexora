import crypto from "node:crypto";
import bcrypt from "bcryptjs";

export const BCRYPT_SALT_ROUNDS = 12;

const UPPERCASE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // Omitted easily confused letters (I, O)
const LOWERCASE_CHARS = "abcdefghjkmnpqrstuvwxyz"; // Omitted easily confused letters (l)
const DIGIT_CHARS = "23456789"; // Omitted 0, 1
const SPECIAL_CHARS = "!@#$%&*+";

/**
 * Generates a cryptographically secure, random temporary password.
 * Guarantees at least 2 uppercase, 2 lowercase, 2 digits, and 2 special characters,
 * resulting in a 12-character strong password that is resilient and easy to read.
 */
export function generateSecureTemporaryPassword(): string {
    const chars: string[] = [];

    // Ensure character diversity
    for (let i = 0; i < 3; i++) {
        chars.push(UPPERCASE_CHARS[crypto.randomInt(0, UPPERCASE_CHARS.length)]);
        chars.push(LOWERCASE_CHARS[crypto.randomInt(0, LOWERCASE_CHARS.length)]);
    }
    for (let i = 0; i < 3; i++) {
        chars.push(DIGIT_CHARS[crypto.randomInt(0, DIGIT_CHARS.length)]);
    }
    for (let i = 0; i < 3; i++) {
        chars.push(SPECIAL_CHARS[crypto.randomInt(0, SPECIAL_CHARS.length)]);
    }

    // Fisher-Yates shuffle using cryptographically secure random integers
    for (let i = chars.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        const temp = chars[i];
        chars[i] = chars[j];
        chars[j] = temp;
    }

    return chars.join("");
}

/**
 * Hashes a plaintext password using bcrypt with 12 rounds.
 */
export async function hashPassword(plaintext: string): Promise<string> {
    return bcrypt.hash(plaintext, BCRYPT_SALT_ROUNDS);
}

/**
 * Compares a plaintext password against a stored bcrypt hash.
 */
export async function comparePassword(
    plaintext: string,
    hash: string
): Promise<boolean> {
    return bcrypt.compare(plaintext, hash);
}

/**
 * Validates password complexity:
 * - Minimum 8 characters, maximum 128 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one digit
 * - At least one special character
 */
export function validatePasswordStrength(password: string): {
    isValid: boolean;
    reason?: string;
} {
    if (!password || password.length < 8) {
        return {
            isValid: false,
            reason: "Password must be at least 8 characters in length.",
        };
    }
    if (password.length > 128) {
        return {
            isValid: false,
            reason: "Password cannot exceed 128 characters in length.",
        };
    }
    if (!/[A-Z]/.test(password)) {
        return {
            isValid: false,
            reason: "Password must contain at least one uppercase letter.",
        };
    }
    if (!/[a-z]/.test(password)) {
        return {
            isValid: false,
            reason: "Password must contain at least one lowercase letter.",
        };
    }
    if (!/\d/.test(password)) {
        return {
            isValid: false,
            reason: "Password must contain at least one digit.",
        };
    }
    if (!/[^A-Za-z0-9]/.test(password)) {
        return {
            isValid: false,
            reason: "Password must contain at least one special character (!@#$%&*+ etc.).",
        };
    }
    return { isValid: true };
}
