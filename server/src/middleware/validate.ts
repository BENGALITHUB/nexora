import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { ApiError } from "../utils/apiError.js";

export function validateBody(schema: ZodType) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            next(
                new ApiError(
                    400,
                    "VALIDATION_ERROR",
                    "The request contains invalid data.",
                    result.error.issues.map((issue) => ({
                        path: issue.path.join("."),
                        message: issue.message,
                    }))
                )
            );
            return;
        }
        req.body = result.data;
        next();
    };
}
