import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import bcrypt from "bcryptjs";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { UserModel } from "../modules/users/user.model.js";
import { normalizeEmail } from "../utils/normalization.js";

export const DEFAULT_ADMIN_EMAIL = "bengalithub@gmail.com";
export const BCRYPT_SALT_ROUNDS = 12;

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
            reason: "Password must contain at least one special character.",
        };
    }
    return { isValid: true };
}

export interface BootstrapAdminOptions {
    email?: string;
    password?: string;
    fullName?: string;
    mobile?: string;
}

export async function bootstrapAdmin(options: BootstrapAdminOptions = {}): Promise<{
    status: "created" | "already_exists" | "failed";
    message: string;
}> {
    const rawEmail = options.email || process.env.ADMIN_INITIAL_EMAIL || DEFAULT_ADMIN_EMAIL;
    const normalizedEmail = normalizeEmail(rawEmail);
    const fullName = options.fullName || process.env.ADMIN_INITIAL_NAME || "NEXORA Master Admin";
    const mobile = options.mobile || process.env.ADMIN_INITIAL_MOBILE || "+919876543210";

    let password = options.password || process.env.ADMIN_INITIAL_PASSWORD;

    if (!password) {
        if (process.stdin.isTTY) {
            const rl = readline.createInterface({ input, output });
            try {
                password = await rl.question(
                    `Enter initial secure password for Admin (${normalizedEmail}): `
                );
            } finally {
                rl.close();
            }
        } else {
            return {
                status: "failed",
                message:
                    "ADMIN_INITIAL_PASSWORD environment variable is missing and no interactive TTY is available.",
            };
        }
    }

    const strength = validatePasswordStrength(password);
    if (!strength.isValid) {
        return {
            status: "failed",
            message: `Password strength criteria not met: ${strength.reason}`,
        };
    }

    const existingUser = await UserModel.findOne({
        $or: [{ email: normalizedEmail }, { normalizedEmail }],
    });

    if (existingUser) {
        if (existingUser.role === "admin") {
            return {
                status: "already_exists",
                message: `Admin account for ${normalizedEmail} already exists. Existing credentials were not modified.`,
            };
        }
        return {
            status: "failed",
            message: `An account for ${normalizedEmail} exists with non-admin role '${existingUser.role}'. Aborting bootstrap.`,
        };
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    await UserModel.create({
        email: normalizedEmail,
        normalizedEmail,
        fullName,
        mobile,
        role: "admin",
        status: "active",
        passwordHash,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        phoneVerified: true,
    });

    return {
        status: "created",
        message: `Admin account provisioned successfully for ${normalizedEmail}.`,
    };
}

async function run(): Promise<void> {
    await connectDatabase();
    try {
        const result = await bootstrapAdmin();
        console.log(`[NEXORA ADMIN BOOTSTRAP] ${result.message}`);
        if (result.status === "failed") {
            process.exitCode = 1;
        }
    } finally {
        await disconnectDatabase();
    }
}

if (process.argv[1]?.endsWith("adminBootstrap.ts") || process.argv[1]?.endsWith("adminBootstrap.js")) {
    run().catch((error: unknown) => {
        console.error(
            "[NEXORA ADMIN BOOTSTRAP ERROR]",
            error instanceof Error ? error.message : "Unknown error"
        );
        process.exitCode = 1;
    });
}
