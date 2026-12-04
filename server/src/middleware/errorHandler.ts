import type { NextFunction, Request, Response } from "express";
import { env } from "../config/environment.js";
import { ApiError } from "../utils/apiError.js";

export function notFoundHandler(_req: Request, res: Response): void {
    res.status(404).json({
        success: false,
        error: {
            code: "NOT_FOUND",
            message: "The requested resource was not found.",
        },
    });
}

export function errorHandler(
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
): void {
    if (error instanceof ApiError) {
        res.status(error.statusCode).json({
            success: false,
            error: {
                code: error.code,
                message: error.message,
                ...(error.details ? { details: error.details } : {}),
            },
        });
        return;
    }

    const maybeMulterError = error as {
        name?: string;
        code?: string;
        message?: string;
    };
    if (maybeMulterError?.name === "MulterError") {
        const message =
            maybeMulterError.code === "LIMIT_FILE_SIZE"
                ? `Uploaded file exceeds the maximum allowed size (${env.MAX_FILE_SIZE_MB} MB).`
                : maybeMulterError.message || "File upload failed.";
        res.status(400).json({
            success: false,
            error: {
                code: maybeMulterError.code || "UPLOAD_ERROR",
                message,
            },
        });
        return;
    }
    const maybeMongoError = error as {
        code?: number;
        name?: string;
        keyPattern?: Record<string, unknown>;
        keyValue?: Record<string, unknown>;
    };
    if (maybeMongoError?.code === 11000) {
        const keys = Object.keys(
            maybeMongoError.keyPattern || maybeMongoError.keyValue || {}
        );
        const isAccountDuplicate =
            keys.length === 0 ||
            keys.includes("email") ||
            keys.includes("normalizedEmail") ||
            keys.includes("mobile");
        res.status(409).json({
            success: false,
            error: {
                code: isAccountDuplicate ? "DUPLICATE_ACCOUNT" : "DUPLICATE_RECORD",
                message: isAccountDuplicate
                    ? "An account with these details already exists."
                    : "A record with these unique details already exists.",
            },
        });
        return;
    }

    if (env.NODE_ENV !== "test") {
        console.error(
            "Unhandled application error:",
            error instanceof Error ? error.message : "Unknown error"
        );
    }
    res.status(500).json({
        success: false,
        error: {
            code: "INTERNAL_ERROR",
            message: "An unexpected error occurred.",
        },
    });
}
