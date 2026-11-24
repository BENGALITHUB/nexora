import type { Request, Response } from "express";
import { UserModel, toSafeUser } from "../users/user.model.js";
import { ApiError } from "../../utils/apiError.js";
import { normalizeEmail } from "../../utils/normalization.js";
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

    if (user.status === "suspended") {
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "This account is not permitted to sign in."
        );
    }

    const approvalStatus =
        user.approvalStatus ||
        (user.status === "active" ? "approved" : "pending");

    if (approvalStatus === "pending") {
        throw new ApiError(
            403,
            "ACCOUNT_PENDING_APPROVAL",
            "Your registration is awaiting administrator approval."
        );
    }

    if (approvalStatus === "under_review") {
        throw new ApiError(
            403,
            "ACCOUNT_UNDER_REVIEW",
            "Your application is currently under review."
        );
    }

    if (approvalStatus === "rejected" || user.status === "rejected") {
        const reason = user.rejectionReason
            ? ` Reason: ${user.rejectionReason}`
            : "";
        throw new ApiError(
            403,
            "ACCOUNT_REJECTED",
            `Your registration was not approved.${reason} Please contact NEXORA support.`
        );
    }

    if (approvalStatus !== "approved" || user.status !== "active") {
        throw new ApiError(
            403,
            "ACCOUNT_NOT_ELIGIBLE",
            "Your account is not eligible to sign in at this time."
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
