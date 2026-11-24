import {
    createHash,
    randomBytes,
    randomUUID,
    timingSafeEqual,
} from "node:crypto";
import jwt from "jsonwebtoken";
import type { Request, Response } from "express";
import { env } from "../../config/environment.js";
import { ApiError } from "../../utils/apiError.js";
import {
    UserModel,
    type UserDocument,
    type UserRole,
} from "../users/user.model.js";
import { AuthSessionModel } from "./authSession.model.js";
import { createPrivateKey } from "./otp.crypto.js";

export const ACCESS_COOKIE = "nexora_access";
export const REFRESH_COOKIE = "nexora_refresh";
export const CSRF_COOKIE = "nexora_csrf";

type TokenPayload = jwt.JwtPayload & {
    sub: string;
    sid: string;
    role: UserRole;
    type: "access" | "refresh";
};

function hash(value: string): string {
    return createHash("sha256").update(value, "utf8").digest("hex");
}

function durationMs(value: string, fallback: number): number {
    const match = /^(\d+)([smhd])$/.exec(value);
    if (!match) return fallback;
    const amount = Number(match[1]);
    const multipliers = {
        s: 1000,
        m: 60_000,
        h: 3_600_000,
        d: 86_400_000,
    } as const;
    return amount * multipliers[match[2] as keyof typeof multipliers];
}

function cookieBase() {
    return {
        secure: env.COOKIE_SECURE,
        sameSite: env.COOKIE_SAME_SITE,
        path: "/",
    } as const;
}

function signToken(
    payload: Omit<TokenPayload, keyof jwt.JwtPayload>,
    secret: string,
    expiresIn: string
): string {
    return jwt.sign(payload, secret, { expiresIn } as jwt.SignOptions);
}

export async function createAuthSession(
    user: UserDocument,
    req: Request,
    res: Response
): Promise<string> {
    const sessionId = randomUUID();
    const csrfToken = randomBytes(32).toString("base64url");
    const subject = user.id as string;
    const role = user.role as UserRole;
    const accessToken = signToken(
        { sub: subject, sid: sessionId, role, type: "access" },
        env.JWT_ACCESS_SECRET,
        env.JWT_ACCESS_EXPIRES_IN
    );
    const refreshToken = signToken(
        { sub: subject, sid: sessionId, role, type: "refresh" },
        env.JWT_REFRESH_SECRET,
        env.JWT_REFRESH_EXPIRES_IN
    );
    const refreshLifetime = durationMs(
        env.JWT_REFRESH_EXPIRES_IN,
        7 * 86_400_000
    );

    await AuthSessionModel.create({
        sessionId,
        userId: user._id,
        refreshTokenHash: hash(refreshToken),
        csrfTokenHash: hash(csrfToken),
        expiresAt: new Date(Date.now() + refreshLifetime),
        ipHash: createPrivateKey(
            req.ip || req.socket.remoteAddress || "unknown"
        ),
        userAgent: String(req.get?.("user-agent") || "").slice(0, 500),
    });

    res.cookie(ACCESS_COOKIE, accessToken, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
        maxAge: durationMs(env.JWT_ACCESS_EXPIRES_IN, 15 * 60_000),
    });
    res.cookie(REFRESH_COOKIE, refreshToken, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
        maxAge: refreshLifetime,
    });
    res.cookie(CSRF_COOKIE, csrfToken, {
        ...cookieBase(),
        httpOnly: false,
        maxAge: refreshLifetime,
    });
    return csrfToken;
}

export function clearAuthCookies(res: Response): void {
    res.clearCookie(ACCESS_COOKIE, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
    });
    res.clearCookie(REFRESH_COOKIE, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
    });
    res.clearCookie(CSRF_COOKIE, { ...cookieBase(), httpOnly: false });
}

export async function authenticateAccess(req: Request): Promise<{
    user: UserDocument;
    session: InstanceType<typeof AuthSessionModel>;
}> {
    const token = req.signedCookies?.[ACCESS_COOKIE];
    if (!token || typeof token !== "string") {
        throw new ApiError(
            401,
            "UNAUTHENTICATED",
            "Authentication is required."
        );
    }
    let payload: TokenPayload;
    try {
        payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as TokenPayload;
    } catch {
        throw new ApiError(401, "SESSION_EXPIRED", "Your session has expired.");
    }
    if (payload.type !== "access" || !payload.sid || !payload.sub) {
        throw new ApiError(
            401,
            "UNAUTHENTICATED",
            "Authentication is required."
        );
    }
    const [session, user] = await Promise.all([
        AuthSessionModel.findOne({
            sessionId: payload.sid,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
        }).select("+csrfTokenHash +refreshTokenHash"),
        UserModel.findById(payload.sub),
    ]);
    if (!session || !user)
        throw new ApiError(401, "SESSION_EXPIRED", "Your session has expired.");
    if (user.status === "suspended" || user.status === "rejected") {
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "This account is not permitted to sign in."
        );
    }
    if (user.role !== "admin") {
        const approval =
            user.approvalStatus ||
            (user.status === "active" ? "approved" : "pending");
        if (approval !== "approved" || user.status !== "active") {
            throw new ApiError(
                403,
                "ACCOUNT_NOT_APPROVED",
                "This account is not permitted to access this resource."
            );
        }
    }
    return { user, session };
}

export function verifyCsrf(
    session: InstanceType<typeof AuthSessionModel>,
    req: Request
): void {
    const header = req.get?.("x-csrf-token");
    const cookie = req.cookies?.[CSRF_COOKIE];
    if (!header || !cookie || header !== cookie) {
        throw new ApiError(
            403,
            "CSRF_VALIDATION_FAILED",
            "The security token is invalid."
        );
    }
    const candidate = hash(header);
    const stored = String(session.csrfTokenHash || "");
    if (
        candidate.length !== stored.length ||
        !timingSafeEqual(Buffer.from(candidate), Buffer.from(stored))
    ) {
        throw new ApiError(
            403,
            "CSRF_VALIDATION_FAILED",
            "The security token is invalid."
        );
    }
}

export async function revokeSession(sessionId: string): Promise<void> {
    await AuthSessionModel.updateOne(
        { sessionId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
    );
}

export async function refreshAuthSession(
    req: Request,
    res: Response
): Promise<UserDocument> {
    const token = req.signedCookies?.[REFRESH_COOKIE];
    if (!token || typeof token !== "string")
        throw new ApiError(401, "SESSION_EXPIRED", "Your session has expired.");
    let payload: TokenPayload;
    try {
        payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload;
    } catch {
        throw new ApiError(401, "SESSION_EXPIRED", "Your session has expired.");
    }
    const session = await AuthSessionModel.findOne({
        sessionId: payload.sid,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
    }).select("+refreshTokenHash +csrfTokenHash");
    if (
        !session ||
        payload.type !== "refresh" ||
        hash(token) !== session.refreshTokenHash
    ) {
        throw new ApiError(401, "SESSION_EXPIRED", "Your session has expired.");
    }
    verifyCsrf(session, req);
    const user = await UserModel.findById(payload.sub);
    if (!user || user.status === "suspended" || user.status === "rejected") {
        await revokeSession(payload.sid);
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "This account is not permitted to sign in."
        );
    }
    await revokeSession(payload.sid);
    await createAuthSession(user, req, res);
    return user;
}
