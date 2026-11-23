import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/apiError.js";
import type { UserRole } from "../modules/users/user.model.js";

export function authorize(...roles: UserRole[]) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const auth = (
            req as Request & {
                auth?: { user: { role?: string; status?: string } };
            }
        ).auth;
        if (!auth || !roles.includes(auth.user.role as UserRole)) {
            next(
                new ApiError(
                    403,
                    "FORBIDDEN",
                    "You do not have permission to access this resource."
                )
            );
            return;
        }
        if (auth.user.role === "provider" && auth.user.status === "suspended") {
            next(
                new ApiError(
                    403,
                    "PROVIDER_SUSPENDED",
                    "Provider access has been suspended. Please contact operations support."
                )
            );
            return;
        }
        next();
    };
}
