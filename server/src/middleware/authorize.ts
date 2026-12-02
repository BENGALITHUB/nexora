import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/apiError.js";
import type { UserRole } from "../modules/users/user.model.js";

export function authorize(...roles: UserRole[]) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const auth = (
            req as Request & {
                auth?: {
                    user: {
                        role?: string;
                        status?: string;
                        mustChangePassword?: boolean;
                    };
                    session?: { scope?: string };
                };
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
        if (auth.user.role !== "admin") {
            const approval =
                (auth.user as any).approvalStatus ||
                (auth.user.status === "active" ? "approved" : "pending");
            if (approval !== "approved" || auth.user.status !== "active") {
                next(
                    new ApiError(
                        403,
                        "ACCOUNT_NOT_ELIGIBLE",
                        "Your account is not approved to access this resource."
                    )
                );
                return;
            }
            const isChangePasswordEndpoint =
                (req.baseUrl || "").endsWith("/auth") &&
                req.path === "/change-password";
            if (
                (auth.user.mustChangePassword === true ||
                    auth.session?.scope === "password_change") &&
                !isChangePasswordEndpoint
            ) {
                next(
                    new ApiError(
                        403,
                        "PASSWORD_CHANGE_REQUIRED",
                        "You must change your temporary password before accessing this resource."
                    )
                );
                return;
            }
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
