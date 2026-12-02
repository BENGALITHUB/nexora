import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { UserModel, toSafeUser } from "../users/user.model.js";
import { ApiError } from "../../utils/apiError.js";
import { normalizeEmail } from "../../utils/normalization.js";
import { otpService } from "../auth/otp.service.js";
import { consumeSharedRateLimit } from "../auth/rateLimit.service.js";
import {
    ADMIN_ABSOLUTE_TIMEOUT_MS,
    ADMIN_IDLE_TIMEOUT_MS,
    clearAdminAuthCookies,
    createAdminAuthSession,
    refreshAdminAuthSession,
    revokeAdminSessionFromRequest,
} from "../auth/session.service.js";

const ADMIN_LOGIN_LIMIT = 5;
const ADMIN_LOGIN_WINDOW_MS = 15 * 60_000; // 15 minutes

export const ADMIN_PERMISSIONS = [
    "all",
    "manage_users",
    "manage_providers",
    "manage_bookings",
    "manage_settings",
    "manage_finance",
] as const;

export async function adminLogin(req: Request, res: Response): Promise<void> {
    const { email, password } = req.body as { email: string; password: string };
    const normalizedEmail = normalizeEmail(email);

    await consumeSharedRateLimit(
        "admin-login-ip",
        req.ip || req.socket.remoteAddress || "unknown",
        ADMIN_LOGIN_LIMIT,
        ADMIN_LOGIN_WINDOW_MS
    );
    await consumeSharedRateLimit(
        "admin-login-email",
        normalizedEmail,
        ADMIN_LOGIN_LIMIT,
        ADMIN_LOGIN_WINDOW_MS
    );

    const user = await UserModel.findOne({
        $or: [{ email: normalizedEmail }, { normalizedEmail }],
    }).select("+passwordHash");

    const authFailed = () =>
        new ApiError(
            401,
            "AUTHENTICATION_FAILED",
            "Invalid administrative credentials."
        );

    if (!user || user.role !== "admin" || !user.passwordHash) {
        // Run dummy hash comparison to minimize timing discrepancies
        await bcrypt.compare(
            password,
            "$2a$12$e80yvU8yHlD12FqQfMpmSu9kM6cT8HhO03lPZt7H5H8oT5qC.Z6eW"
        );
        throw authFailed();
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
        throw authFailed();
    }

    if (user.status !== "active") {
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "Administrative privileges for this account are currently suspended."
        );
    }

    // Passwords match and account is active -> issue Admin MFA challenge
    const challenge = await otpService.issue(normalizedEmail, "admin_login");

    res.status(200).json({
        success: true,
        message: "Credentials verified. Administrative MFA code dispatched.",
        data: {
            challengeId: challenge.challengeId,
            expiresInSeconds: challenge.expiresInSeconds,
            resendAvailableInSeconds: challenge.resendAvailableInSeconds,
            email: normalizedEmail,
        },
    });
}

export async function adminVerifyOtp(req: Request, res: Response): Promise<void> {
    const { email, challengeId, otp } = req.body as {
        email: string;
        challengeId: string;
        otp: string;
    };
    const normalizedEmail = normalizeEmail(email);

    const verified = await otpService.verify(
        normalizedEmail,
        challengeId,
        otp,
        "admin_login"
    );

    const user = await UserModel.findOne({
        $or: [
            { email: verified.normalizedEmail },
            { normalizedEmail: verified.normalizedEmail },
        ],
    });

    if (!user || user.role !== "admin") {
        throw new ApiError(
            401,
            "AUTHENTICATION_FAILED",
            "Administrative authentication failed."
        );
    }

    if (user.status !== "active") {
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "Administrative privileges for this account are currently suspended."
        );
    }

    const sessionMeta = await createAdminAuthSession(user, req, res);
    user.lastLoginAt = new Date();
    await user.save();

    res.status(200).json({
        success: true,
        message: "Administrative session established successfully.",
        data: {
            user: toSafeUser(user),
            permissions: ADMIN_PERMISSIONS,
            session: sessionMeta,
        },
    });
}

export async function adminRefresh(req: Request, res: Response): Promise<void> {
    const { user, sessionMeta } = await refreshAdminAuthSession(req, res);

    res.status(200).json({
        success: true,
        message: "Administrative session refreshed.",
        data: {
            user: toSafeUser(user),
            permissions: ADMIN_PERMISSIONS,
            session: sessionMeta,
        },
    });
}

export async function adminResendOtp(req: Request, res: Response): Promise<void> {
    const { email, challengeId } = req.body as {
        email: string;
        challengeId: string;
    };
    const normalizedEmail = normalizeEmail(email);

    const user = await UserModel.findOne({
        $or: [{ email: normalizedEmail }, { normalizedEmail }],
    });

    if (!user || user.role !== "admin" || user.status !== "active") {
        throw new ApiError(
            401,
            "AUTHENTICATION_FAILED",
            "Administrative request is not authorized."
        );
    }

    const challenge = await otpService.resend(
        normalizedEmail,
        challengeId,
        "admin_login"
    );

    res.status(200).json({
        success: true,
        message: "A new administrative verification code has been dispatched.",
        data: {
            challengeId: challenge.challengeId,
            expiresInSeconds: challenge.expiresInSeconds,
            resendAvailableInSeconds: challenge.resendAvailableInSeconds,
            email: normalizedEmail,
        },
    });
}

export async function getAdminMe(req: Request, res: Response): Promise<void> {
    const auth = (req as Request & { auth?: { user: any; session?: any } }).auth;
    if (!auth || !auth.user || auth.user.role !== "admin") {
        throw new ApiError(
            403,
            "FORBIDDEN",
            "Administrative access required."
        );
    }

    res.status(200).json({
        success: true,
        data: {
            user: toSafeUser(auth.user),
            permissions: ADMIN_PERMISSIONS,
            session: auth.session?.expiresAt
                ? {
                      expiresAt: new Date(auth.session.expiresAt).toISOString(),
                      idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS,
                      absoluteTimeoutMs: ADMIN_ABSOLUTE_TIMEOUT_MS,
                  }
                : undefined,
        },
    });
}

export async function adminLogout(req: Request, res: Response): Promise<void> {
    await revokeAdminSessionFromRequest(req);
    clearAdminAuthCookies(res);

    res.status(200).json({
        success: true,
        message: "Administrative session terminated successfully.",
    });
}
