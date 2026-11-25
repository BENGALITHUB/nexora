import crypto from "node:crypto";
import type { Request, Response } from "express";
import { UserModel, toSafeUser } from "../users/user.model.js";
import { ApiError } from "../../utils/apiError.js";
import { normalizeEmail } from "../../utils/normalization.js";
import { env } from "../../config/environment.js";
import {
    comparePassword,
    hashPassword,
    validatePasswordStrength,
} from "../../utils/passwords.js";
import { sendPasswordResetEmail } from "../../services/email/email.service.js";
import {
    OTP_MAX_REQUESTS_PER_WINDOW,
    OTP_REQUEST_WINDOW_MS,
} from "./otp.constants.js";
import type { OtpPurpose } from "./otpChallenge.model.js";
import { otpService } from "./otp.service.js";
import { consumeSharedRateLimit } from "./rateLimit.service.js";
import {
    clearAuthCookies,
    createAuthSession,
    refreshAuthSession,
    revokeSession,
    verifyCsrf,
} from "./session.service.js";

type OtpBody = {
    email: string;
    purpose: OtpPurpose;
    challengeId?: string;
    otp?: string;
};

export async function sendOtp(req: Request, res: Response): Promise<void> {
    const { email, purpose } = req.body as OtpBody;
    const normalizedEmail = normalizeEmail(email);
    await consumeSharedRateLimit(
        "otp-email",
        normalizedEmail,
        OTP_MAX_REQUESTS_PER_WINDOW,
        OTP_REQUEST_WINDOW_MS
    );

    if (
        purpose === "registration" &&
        (await UserModel.exists({ email: normalizedEmail }))
    ) {
        throw new ApiError(
            409,
            "DUPLICATE_ACCOUNT",
            "An account with this email already exists."
        );
    }

    // Login OTP delivery is intentionally identical for registered and unregistered
    // addresses. Account eligibility is checked only after inbox ownership is proven.
    const challenge = await otpService.issue(normalizedEmail, purpose);
    res.status(202).json({
        success: true,
        message:
            "If the request is eligible, a verification code has been sent.",
        data: challenge,
    });
}

export async function verifyOtp(req: Request, res: Response): Promise<void> {
    const { email, purpose, challengeId, otp } = req.body as Required<OtpBody>;
    const verified = await otpService.verify(email, challengeId, otp, purpose);

    if (purpose === "registration") {
        res.status(200).json({
            success: true,
            message: "Email verified. Complete registration to continue.",
            data: { challengeId: verified.challengeId },
        });
        return;
    }

    const user = await UserModel.findOne({ email: verified.normalizedEmail });
    if (!user || user.role === "admin" || !user.emailVerified) {
        throw new ApiError(
            401,
            "AUTHENTICATION_FAILED",
            "Sign-in could not be completed with these details."
        );
    }
    if (user.status === "suspended" || user.status === "rejected") {
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "This account is not permitted to sign in."
        );
    }

    await createAuthSession(user, req, res);
    user.lastLoginAt = new Date();
    await user.save();
    res.status(200).json({
        success: true,
        message: "Signed in successfully.",
        data: { user: toSafeUser(user) },
    });
}

export async function resendOtp(req: Request, res: Response): Promise<void> {
    const { email, purpose, challengeId } = req.body as Required<
        Omit<OtpBody, "otp">
    >;
    const normalizedEmail = normalizeEmail(email);
    await consumeSharedRateLimit(
        "otp-email",
        normalizedEmail,
        OTP_MAX_REQUESTS_PER_WINDOW,
        OTP_REQUEST_WINDOW_MS
    );
    const challenge = await otpService.resend(
        normalizedEmail,
        challengeId,
        purpose
    );
    res.status(202).json({
        success: true,
        message: "A new verification code has been sent.",
        data: challenge,
    });
}

export async function getMe(req: Request, res: Response): Promise<void> {
    const { user } = (
        req as Request & { auth: { user: InstanceType<typeof UserModel> } }
    ).auth;
    res.status(200).json({ success: true, data: { user: toSafeUser(user) } });
}

export async function logout(req: Request, res: Response): Promise<void> {
    const { session } = (
        req as Request & {
            auth: { session: { sessionId: string; csrfTokenHash: string } };
        }
    ).auth;
    verifyCsrf(session as never, req);
    await revokeSession(session.sessionId);
    clearAuthCookies(res);
    res.status(200).json({
        success: true,
        message: "Signed out successfully.",
    });
}

export async function refresh(req: Request, res: Response): Promise<void> {
    const user = await refreshAuthSession(req, res);
    res.status(200).json({ success: true, data: { user: toSafeUser(user) } });
}

export async function loginWithPassword(
    req: Request,
    res: Response
): Promise<void> {
    const { email, password, role } = req.body as {
        email: string;
        password: string;
        role?: "customer" | "provider";
    };
    const normalizedEmail = normalizeEmail(email);

    await consumeSharedRateLimit(
        "login-email",
        normalizedEmail,
        5,
        15 * 60_000
    );

    const user = await UserModel.findOne({
        $or: [{ email: normalizedEmail }, { normalizedEmail }],
    }).select("+passwordHash");

    const authFailed = () =>
        new ApiError(401, "AUTHENTICATION_FAILED", "Invalid email or password.");

    if (!user || user.role === "admin" || !user.passwordHash) {
        // Run dummy hash compare to prevent timing attacks
        await comparePassword(
            password,
            "$2a$12$e80yvU8yHlD12FqQfMpmSu9kM6cT8HhO03lPZt7H5H8oT5qC.Z6eW"
        );
        throw authFailed();
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
        throw authFailed();
    }

    // Role check if client explicitly supplied intended portal role
    if (role && user.role !== role) {
        const actualRoleName =
            user.role === "customer" ? "Customer" : "Service Professional";
        throw new ApiError(
            401,
            "ROLE_MISMATCH",
            `This account is registered as a ${actualRoleName}. Please select the ${actualRoleName} portal.`
        );
    }

    // Account status check
    if (user.status === "suspended" || user.status === "rejected") {
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "This account is not permitted to sign in."
        );
    }

    // Only approved, active Providers can access provider functionality
    if (user.role === "provider" && user.status !== "active") {
        throw new ApiError(
            403,
            "PROVIDER_NOT_ACTIVE",
            "Your professional account is currently pending verification. You will be able to log in once your application is approved."
        );
    }

    // Temporary password expiry check
    if (
        (user as any).mustChangePassword &&
        (user as any).temporaryPasswordExpiresAt &&
        new Date() > new Date((user as any).temporaryPasswordExpiresAt)
    ) {
        throw new ApiError(
            403,
            "TEMPORARY_PASSWORD_EXPIRED",
            "Your temporary password has expired. Please use the 'Forgot Password' option to reset your password."
        );
    }

    await createAuthSession(user, req, res);
    user.lastLoginAt = new Date();
    await user.save();

    res.status(200).json({
        success: true,
        message: "Signed in successfully.",
        data: {
            user: toSafeUser(user),
            mustChangePassword: Boolean((user as any).mustChangePassword),
        },
    });
}

export async function changePassword(
    req: Request,
    res: Response
): Promise<void> {
    const { user: authUser } = (
        req as Request & { auth: { user: InstanceType<typeof UserModel> } }
    ).auth;
    const { currentPassword, newPassword } = req.body as {
        currentPassword: string;
        newPassword: string;
    };

    const user = await UserModel.findById(authUser.id).select("+passwordHash");
    if (!user || !user.passwordHash) {
        throw new ApiError(404, "USER_NOT_FOUND", "User not found.");
    }

    const isMatch = await comparePassword(currentPassword, user.passwordHash);
    if (!isMatch) {
        throw new ApiError(
            400,
            "INVALID_CURRENT_PASSWORD",
            "The current password you entered is incorrect."
        );
    }

    const strength = validatePasswordStrength(newPassword);
    if (!strength.isValid) {
        throw new ApiError(
            400,
            "WEAK_PASSWORD",
            strength.reason || "Password does not meet complexity requirements."
        );
    }

    const isSamePassword = await comparePassword(newPassword, user.passwordHash);
    if (isSamePassword) {
        throw new ApiError(
            400,
            "PASSWORD_REUSED",
            "Your new password must be different from your current password."
        );
    }

    user.passwordHash = await hashPassword(newPassword);
    (user as any).mustChangePassword = false;
    (user as any).temporaryPasswordExpiresAt = undefined;
    await user.save();

    res.status(200).json({
        success: true,
        message: "Your password has been changed successfully.",
        data: { user: toSafeUser(user) },
    });
}

export async function forgotPassword(
    req: Request,
    res: Response
): Promise<void> {
    const { email } = req.body as { email: string };
    const normalizedEmail = normalizeEmail(email);

    await consumeSharedRateLimit(
        "forgot-password-email",
        normalizedEmail,
        3,
        15 * 60_000
    );

    const user = await UserModel.findOne({
        $or: [{ email: normalizedEmail }, { normalizedEmail }],
    }).select("+resetPasswordTokenHash +resetPasswordExpiresAt");

    if (user && user.role !== "admin") {
        const rawToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");

        (user as any).resetPasswordTokenHash = tokenHash;
        (user as any).resetPasswordExpiresAt = new Date(Date.now() + 60 * 60_000);
        await user.save();

        const clientBaseUrl = env.CLIENT_URL || "http://localhost:5173";
        const resetUrl = `${clientBaseUrl}/reset-password?token=${rawToken}&email=${encodeURIComponent(user.email)}`;

        try {
            await sendPasswordResetEmail(user.email, {
                fullName: user.fullName,
                email: user.email,
                resetUrl,
                expiresInMinutes: 60,
            });
        } catch (emailErr) {
            console.error(
                "[ForgotPassword] Failed to dispatch reset email:",
                emailErr
            );
        }
    }

    res.status(200).json({
        success: true,
        message:
            "If an active account exists with that email address, password reset instructions have been dispatched.",
    });
}

export async function resetPassword(
    req: Request,
    res: Response
): Promise<void> {
    const { token, email, newPassword } = req.body as {
        token: string;
        email: string;
        newPassword: string;
    };
    const normalizedEmail = normalizeEmail(email);
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    const user = await UserModel.findOne({
        $or: [{ email: normalizedEmail }, { normalizedEmail }],
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: { $gt: new Date() },
    }).select("+passwordHash +resetPasswordTokenHash +resetPasswordExpiresAt");

    if (!user) {
        throw new ApiError(
            400,
            "INVALID_OR_EXPIRED_RESET_TOKEN",
            "This password reset link is invalid or has expired. Please request a new one."
        );
    }

    const strength = validatePasswordStrength(newPassword);
    if (!strength.isValid) {
        throw new ApiError(
            400,
            "WEAK_PASSWORD",
            strength.reason || "Password does not meet complexity requirements."
        );
    }

    user.passwordHash = await hashPassword(newPassword);
    (user as any).mustChangePassword = false;
    (user as any).temporaryPasswordExpiresAt = undefined;
    (user as any).resetPasswordTokenHash = undefined;
    (user as any).resetPasswordExpiresAt = undefined;
    await user.save();

    res.status(200).json({
        success: true,
        message:
            "Your password has been reset successfully. You can now log in with your new credentials.",
    });
}
