import type { NextFunction, Request, Response } from "express";
import { env } from "../config/environment.js";
import { ApiError } from "../utils/apiError.js";

const allowedOrigins = new Set(
    [env.CLIENT_URL, ...env.CORS_ORIGIN.split(",")].map((value) =>
        value.trim().replace(/\/$/, "")
    )
);

export function requireTrustedOrigin(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
    const origin = req.get?.("origin");
    if (origin && !allowedOrigins.has(origin.replace(/\/$/, ""))) {
        next(
            new ApiError(
                403,
                "UNTRUSTED_ORIGIN",
                "This request origin is not allowed."
            )
        );
        return;
    }
    next();
}
