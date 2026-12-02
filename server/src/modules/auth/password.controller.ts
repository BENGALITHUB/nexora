import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { queueAccountEmail } from "../../services/email/email.service.js";
import { ApiError } from "../../utils/apiError.js";
import {
    UserModel,
    toSafeUser,
    type UserDocument,
} from "../users/user.model.js";
import {
    bcryptCost,
    clearPasswordLink,
    consumePasswordLink,
    hasPassword,
    newPasswordFields,
    type PasswordLinkPurpose,
} from "./passwordLink.service.js";
import {
    isEligiblePublicAccount,
    publicAccountFilter,
} from "./passwordPolicy.js";
import { consumeSharedRateLimit } from "./rateLimit.service.js";
import { AuthSessionModel } from "./authSession.model.js";
import { createAuthSession, verifyCsrf } from "./session.service.js";

export const passwordWindowMs = 15 * 60_000;
const dummyHash =
    "$2b$12$KYV9.03lPGX5oB0qH6r2jeCtm2xUxz064Fl7hmZpVsU0MYRaM6vHO";
const invalidCredentials = () =>
    new ApiError(
        401,
        "AUTHENTICATION_FAILED",
        "Sign-in could not be completed with these details."
    );

export async function passwordLogin(
    req: Request,
    res: Response
): Promise<void> {
    const { email, password } = req.body;
    await consumeSharedRateLimit(
        "password-login-email",
        email,
        10,
        passwordWindowMs
    );
    const user = await UserModel.findOne({
        email,
        role: { $in: ["customer", "provider"] },
    }).select("+passwordHash +passwordVersion");
    const usable = user && hasPassword(user);
    const matches = await bcrypt.compare(
        password,
        usable ? user.passwordHash! : dummyHash
    );
    if (!user || !usable || !matches || !isEligiblePublicAccount(user)) {
        throw invalidCredentials();
    }

    const current = await UserModel.findOneAndUpdate(
        {
            ...publicAccountFilter,
            _id: user._id,
            email,
            passwordHash: user.passwordHash,
        },
        { $set: { lastLoginAt: new Date() } },
        { returnDocument: "after" }
    ).select("+passwordVersion");
    if (!current) throw invalidCredentials();
    await createAuthSession(current, req, res);
    res.json({ success: true, data: { user: toSafeUser(current) } });
}

export async function requestPasswordLink(
    req: Request,
    res: Response
): Promise<void> {
    const { email } = req.body;
    await consumeSharedRateLimit(
        "password-link-email",
        email,
        3,
        passwordWindowMs
    );
    const user = await UserModel.findOne({
        ...publicAccountFilter,
        email,
    }).select("+passwordHash");
    if (user) {
        await queueAccountEmail(
            user,
            hasPassword(user) ? "reset" : "setup"
        ).catch(() => {
            console.error("[EmailService] Could not queue password recovery.");
        });
    }
    res.status(202).json({
        success: true,
        message: "If your account is eligible, we’ll email a password link.",
        data: {},
    });
}

export function completePasswordLink(purpose: PasswordLinkPurpose) {
    return async (req: Request, res: Response): Promise<void> => {
        const { token, password } = req.body;
        await consumePasswordLink(token, password, purpose);
        res.json({ success: true, data: {} });
    };
}

export async function changePassword(
    req: Request,
    res: Response
): Promise<void> {
    const { auth } = req as Request & {
        auth: { user: UserDocument; session: Parameters<typeof verifyCsrf>[0] };
    };
    verifyCsrf(auth.session, req);
    await consumeSharedRateLimit(
        "password-change-user",
        auth.user.id,
        8,
        passwordWindowMs
    );
    const { currentPassword, password } = req.body;
    const user = await UserModel.findOne({
        ...publicAccountFilter,
        _id: auth.user._id,
        passwordVersion: auth.session.passwordVersion ?? null,
    }).select("+passwordHash");
    if (
        !user ||
        !hasPassword(user) ||
        !(await bcrypt.compare(currentPassword, user.passwordHash!))
    ) {
        throw new ApiError(
            401,
            "CURRENT_PASSWORD_INVALID",
            "The current password is incorrect."
        );
    }
    if (currentPassword === password) {
        throw new ApiError(
            400,
            "PASSWORD_UNCHANGED",
            "Choose a different new password."
        );
    }
    const hash = await bcrypt.hash(password, bcryptCost);
    const updated = await UserModel.findOneAndUpdate(
        {
            ...publicAccountFilter,
            _id: user._id,
            passwordHash: user.passwordHash,
            passwordVersion: auth.session.passwordVersion ?? null,
        },
        {
            $set: { ...newPasswordFields(hash), mustChangePassword: false },
            $unset: clearPasswordLink,
        },
        { returnDocument: "after" }
    ).select("+passwordVersion");
    if (!updated)
        throw new ApiError(
            409,
            "PASSWORD_UPDATE_CONFLICT",
            "Your account changed. Sign in again and retry."
        );

    // Invalidate all existing sessions before issuing a fresh full-access session
    await AuthSessionModel.updateMany(
        { userId: updated._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
    );

    await createAuthSession(updated, req, res);
    res.json({ success: true, data: { user: toSafeUser(updated) } });
}
