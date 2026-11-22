import dotenv from "dotenv";
import path from "path";
import { z } from "zod";

// Load .env file explicitly from server directory
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const environmentSchema = z.object({
    // Application
    NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),
    PORT: z.coerce
        .number()
        .int("PORT must be an integer")
        .min(1, "PORT must be >= 1")
        .max(65535, "PORT must be <= 65535")
        .default(5000),
    API_PREFIX: z
        .string()
        .regex(
            /^\//,
            "API_PREFIX must start with a forward slash (e.g. /api/v1)"
        )
        .default("/api/v1"),

    // Database
    MONGO_URI: z
        .string({
            message:
                "MONGO_URI is required. Please provide a valid MongoDB connection string.",
        })
        .min(1, "MONGO_URI cannot be empty")
        .refine(
            (val) =>
                val.startsWith("mongodb://") ||
                val.startsWith("mongodb+srv://"),
            'MONGO_URI must begin with "mongodb://" or "mongodb+srv://"'
        ),
    MONGO_DB_NAME: z.string().default("nexora"),

    // Frontend and CORS
    CLIENT_URL: z
        .string()
        .url("CLIENT_URL must be a valid URL")
        .default("http://localhost:5173"),
    CORS_ORIGIN: z.string().default("http://localhost:5173"),

    // Authentication
    JWT_ACCESS_SECRET: z
        .string({
            message:
                'JWT_ACCESS_SECRET is required. Generate one with crypto.randomBytes(32).toString("hex")',
        })
        .min(
            32,
            "JWT_ACCESS_SECRET must be at least 32 characters for cryptographic security"
        ),
    JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
    JWT_REFRESH_SECRET: z
        .string({
            message:
                'JWT_REFRESH_SECRET is required. Generate one with crypto.randomBytes(32).toString("hex")',
        })
        .min(
            32,
            "JWT_REFRESH_SECRET must be at least 32 characters for cryptographic security"
        ),
    JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
    OTP_HMAC_SECRET: z
        .string({
            message:
                'OTP_HMAC_SECRET is required. Generate it with crypto.randomBytes(32).toString("hex")',
        })
        .min(32, "OTP_HMAC_SECRET must be at least 32 characters"),

    // Transactional email
    SMTP_HOST: z.string().min(1, "SMTP_HOST is required"),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
    SMTP_USER: z
        .string()
        .email("SMTP_USER must be a valid sender email address"),
    SMTP_APP_PASSWORD: z.string().min(1, "SMTP_APP_PASSWORD is required"),
    SMTP_SMOKE_RECIPIENT: z.string().email().optional(),

    // Cookie Configuration
    COOKIE_SECRET: z
        .string({ message: "COOKIE_SECRET is required for signed cookies" })
        .min(
            32,
            "COOKIE_SECRET must be at least 32 characters for cryptographic security"
        ),
    COOKIE_SECURE: z.preprocess((val) => {
        if (typeof val === "boolean") return val;
        if (typeof val === "string") return val.toLowerCase() === "true";
        return false;
    }, z.boolean().default(false)),
    COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),

    // File Upload Configuration
    MAX_FILE_SIZE_MB: z.coerce
        .number()
        .positive("MAX_FILE_SIZE_MB must be positive")
        .default(5),

    // Logging
    LOG_LEVEL: z
        .enum(["error", "warn", "info", "http", "debug"])
        .default("debug"),

    // Cloudinary Configuration
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    CLOUDINARY_FOLDER: z.string().default("nexora"),

    // Optional External Integrations
    CLOUD_STORAGE_BUCKET: z.string().optional(),
    CLOUD_STORAGE_REGION: z.string().optional(),
    CLOUD_STORAGE_ACCESS_KEY_ID: z.string().optional(),
    CLOUD_STORAGE_SECRET_ACCESS_KEY: z.string().optional(),
    GOOGLE_MAPS_API_KEY: z.string().optional(),
    SMS_PROVIDER_API_KEY: z.string().optional(),
    PAYMENT_GATEWAY_KEY_ID: z.string().optional(),
    PAYMENT_GATEWAY_KEY_SECRET: z.string().optional(),
});

export type Environment = z.infer<typeof environmentSchema>;

/**
 * Validates process.env variables and returns a frozen, type-safe configuration object.
 * Fails safely and immediately terminates the process if required variables are missing,
 * without logging secret values.
 */
function loadAndValidateEnv(): Environment {
    // Support both MONGO_URI and MONGODB_URI seamlessly
    const rawMongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

    const rawEnv = {
        ...process.env,
        MONGO_URI: rawMongoUri,
    };

    const parsed = environmentSchema.safeParse(rawEnv);

    if (!parsed.success) {
        console.error(
            "\n======================================================"
        );
        console.error("❌ [FATAL] Environment Configuration Validation Failed");
        console.error("======================================================");

        parsed.error.issues.forEach((issue) => {
            const fieldPath = issue.path.join(".");
            console.error(` • [${fieldPath}]: ${issue.message}`);
        });

        console.error("======================================================");
        console.error(
            "Please check your server/.env file against server/.env.example"
        );
        console.error(
            "======================================================\n"
        );

        process.exit(1);
    }

    if (parsed.data.NODE_ENV === "production" && !parsed.data.COOKIE_SECURE) {
        console.warn(
            "⚠️ [SECURITY WARNING]: COOKIE_SECURE is set to false in production. Cookies should use secure: true over HTTPS."
        );
    }

    return Object.freeze(parsed.data);
}

export const env: Environment = loadAndValidateEnv();
export default env;
