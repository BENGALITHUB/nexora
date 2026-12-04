import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { createPrivateKey } from "./otp.crypto.js";
import { OtpRateLimitModel } from "./otpRateLimit.model.js";

export async function consumeSharedRateLimit(
    namespace: string,
    subject: string,
    limit: number,
    windowMs: number
): Promise<void> {
    const now = Date.now();
    const windowStartMs = Math.floor(now / windowMs) * windowMs;
    const windowStart = new Date(windowStartMs);
    const keyHash = createPrivateKey(`${namespace}:${subject}`);
    const filter = { keyHash, windowStart };
    const update = {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date(windowStartMs + windowMs * 2) },
    };
    let record;
    try {
        record = await OtpRateLimitModel.findOneAndUpdate(filter, update, {
            upsert: true,
            returnDocument: "after",
            setDefaultsOnInsert: true,
        }).lean();
    } catch (error) {
        // Two first requests can race on the unique bucket key. Retrying
        // without upsert preserves the increment.
        if ((error as { code?: number }).code !== 11000) throw error;
        record = await OtpRateLimitModel.findOneAndUpdate(
            filter,
            { $inc: { count: 1 } },
            { returnDocument: "after" }
        ).lean();
    }

    if (!record) {
        throw new ApiError(
            503,
            "RATE_LIMIT_UNAVAILABLE",
            "The verification service is temporarily unavailable."
        );
    }

    if (Number(record.count) > limit) {
        throw new ApiError(
            429,
            "RATE_LIMITED",
            "Too many requests. Please try again later.",
            {
                retryAfterSeconds: Math.ceil(
                    (windowStartMs + windowMs - now) / 1000
                ),
            }
        );
    }
}

export function sharedIpRateLimit(
    namespace: string,
    limit: number,
    windowMs: number
) {
    return async (
        req: Request,
        _res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await consumeSharedRateLimit(
                namespace,
                req.ip || req.socket.remoteAddress || "unknown",
                limit,
                windowMs
            );
            next();
        } catch (error) {
            next(error);
        }
    };
}
