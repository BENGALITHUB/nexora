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
import { isEligiblePublicAccount } from "./passwordPolicy.js";

export const ACCESS_COOKIE = "nexora_access";
export const REFRESH_COOKIE = "nexora_refresh";
export const CSRF_COOKIE = "nexora_csrf";

export const ADMIN_ACCESS_COOKIE = "nexora_admin_access";
export const ADMIN_REFRESH_COOKIE = "nexora_admin_refresh";
export const ADMIN_CSRF_COOKIE = "nexora_admin_csrf";

export const ADMIN_ACCESS_EXPIRES_IN = "15m";
export const ADMIN_ACCESS_TTL_MS = 15 * 60_000;
export const ADMIN_IDLE_TIMEOUT_MS = 30 * 60_000;
export const ADMIN_ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60_000;
const ADMIN_ACTIVITY_TOUCH_INTERVAL_MS = 60_000;

function logAdminSessionEvent(
    event: string,
    details: { sessionId?: string; reason?: string }
): void {
    if (process.env.NODE_ENV === "test") return;
    const sidPrefix = details.sessionId ? details.sessionId.slice(0, 8) : "none";
    console.info(
        `[admin-auth] event=${event} sid=${sidPrefix}${details.reason ? ` reason=${details.reason}` : ""}`
    );
}

type TokenPayload = jwt.JwtPayload & {
    sub: string;
    sid: string;
    role: UserRole;
    type: "access" | "refresh";
    scope?: "full" | "password_change";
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
    const scope: "full" | "password_change" =
        role !== "admin" && user.mustChangePassword === true
            ? "password_change"
            : "full";
    const accessToken = signToken(
        { sub: subject, sid: sessionId, role, type: "access", scope },
        env.JWT_ACCESS_SECRET,
        env.JWT_ACCESS_EXPIRES_IN
    );
    const refreshToken = signToken(
        { sub: subject, sid: sessionId, role, type: "refresh", scope },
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
        scope,
        passwordVersion: role === "admin" ? undefined : user.passwordVersion,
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

export function clearAdminAuthCookies(res: Response): void {
    res.clearCookie(ADMIN_ACCESS_COOKIE, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
    });
    res.clearCookie(ADMIN_REFRESH_COOKIE, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
    });
    res.clearCookie(ADMIN_CSRF_COOKIE, { ...cookieBase(), httpOnly: false });
}

export type AdminSessionMetadata = {
    expiresAt: string;
    idleTimeoutMs: number;
    absoluteTimeoutMs: number;
};

export async function createAdminAuthSession(
    user: UserDocument,
    req: Request,
    res: Response
): Promise<AdminSessionMetadata> {
    const sessionId = randomUUID();
    const csrfToken = randomBytes(32).toString("base64url");
    const subject = user.id as string;
    const now = Date.now();
    const expiresAt = new Date(now + ADMIN_ABSOLUTE_TIMEOUT_MS);

    const accessToken = signToken(
        { sub: subject, sid: sessionId, role: "admin", type: "access", scope: "full" },
        env.JWT_ACCESS_SECRET,
        ADMIN_ACCESS_EXPIRES_IN
    );
    const refreshToken = signToken(
        { sub: subject, sid: sessionId, role: "admin", type: "refresh", scope: "full" },
        env.JWT_REFRESH_SECRET,
        `${Math.floor(ADMIN_ABSOLUTE_TIMEOUT_MS / 1000)}s`
    );

    await AuthSessionModel.create({
        sessionId,
        userId: user._id,
        sessionType: "admin",
        scope: "full",
        refreshTokenHash: hash(refreshToken),
        csrfTokenHash: hash(csrfToken),
        expiresAt,
        lastActivityAt: new Date(now),
        ipHash: createPrivateKey(
            req.ip || req.socket?.remoteAddress || "unknown"
        ),
        userAgent: String(req.get?.("user-agent") || "").slice(0, 500),
    });

    res.cookie(ADMIN_ACCESS_COOKIE, accessToken, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
        maxAge: ADMIN_ACCESS_TTL_MS,
    });
    res.cookie(ADMIN_REFRESH_COOKIE, refreshToken, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
        maxAge: ADMIN_ABSOLUTE_TIMEOUT_MS,
    });
    res.cookie(ADMIN_CSRF_COOKIE, csrfToken, {
        ...cookieBase(),
        httpOnly: false,
        maxAge: ADMIN_ABSOLUTE_TIMEOUT_MS,
    });

    logAdminSessionEvent("session_created", { sessionId });

    return {
        expiresAt: expiresAt.toISOString(),
        idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS,
        absoluteTimeoutMs: ADMIN_ABSOLUTE_TIMEOUT_MS,
    };
}

function isAdminRequest(req: Request): boolean {
    const url = `${req.baseUrl || ""}${req.path || ""}`;
    if (url.includes("/admin")) return true;
    return Boolean(
        req.signedCookies?.[ADMIN_ACCESS_COOKIE] &&
        !req.signedCookies?.[ACCESS_COOKIE]
    );
}

export async function authenticateAccess(req: Request): Promise<{
    user: UserDocument;
    session: InstanceType<typeof AuthSessionModel>;
}> {
    const adminReq = isAdminRequest(req);
    const token = adminReq
        ? req.signedCookies?.[ADMIN_ACCESS_COOKIE]
        : req.signedCookies?.[ACCESS_COOKIE];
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
        UserModel.findById(payload.sub).select("+passwordVersion"),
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
    if (adminReq) {
        if (user.role !== "admin" || session.sessionType === "public") {
            throw new ApiError(
                401,
                "UNAUTHENTICATED",
                "Administrative authentication is required."
            );
        }
        const now = Date.now();
        const lastActivity = session.lastActivityAt
            ? new Date(session.lastActivityAt).getTime()
            : now;
        if (now - lastActivity > ADMIN_IDLE_TIMEOUT_MS) {
            await revokeSession(session.sessionId);
            logAdminSessionEvent("idle_timeout_revoked", {
                sessionId: session.sessionId,
                reason: "idle_exceeded",
            });
            throw new ApiError(
                401,
                "SESSION_EXPIRED",
                "Your administrative session expired due to inactivity."
            );
        }
        if (now - lastActivity >= ADMIN_ACTIVITY_TOUCH_INTERVAL_MS) {
            void AuthSessionModel.updateOne(
                { sessionId: session.sessionId, revokedAt: null },
                { $set: { lastActivityAt: new Date(now) } }
            ).catch(() => {});
        }
        return { user, session };
    }
    validatePublicSession(user, session, req);
    return { user, session };
}

function isPasswordChangeAllowedRoute(req: Request): boolean {
    const base = req.baseUrl || "";
    const path = req.path || "";
    const full = `${base}${path}`;
    return (
        full.endsWith("/auth/me") ||
        full.endsWith("/auth/change-password") ||
        full.endsWith("/auth/logout") ||
        full.endsWith("/auth/refresh")
    );
}

function validatePublicSession(
    user: UserDocument,
    session: InstanceType<typeof AuthSessionModel>,
    req: Request
): void {
    if (user.role === "admin") return;
    if (!isEligiblePublicAccount(user)) {
        throw new ApiError(403, "ACCOUNT_NOT_APPROVED", "This account is not permitted to access this resource.");
    }
    if ((session.passwordVersion ?? null) !== (user.passwordVersion ?? null)) {
        throw new ApiError(401, "SESSION_EXPIRED", "Your session has expired.");
    }
    if (
        (user.mustChangePassword === true || session.scope === "password_change") &&
        !isPasswordChangeAllowedRoute(req)
    ) {
        throw new ApiError(
            403,
            "PASSWORD_CHANGE_REQUIRED",
            "You must change your temporary password before accessing your account."
        );
    }
}

export function verifyCsrf(
    session: InstanceType<typeof AuthSessionModel>,
    req: Request,
    csrfCookieName: string = CSRF_COOKIE
): void {
    const header = req.get?.("x-csrf-token");
    const cookie = req.cookies?.[csrfCookieName];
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
    const user = await UserModel.findById(payload.sub).select("+passwordVersion");
    if (!user || user.status === "suspended" || user.status === "rejected") {
        await revokeSession(payload.sid);
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "This account is not permitted to sign in."
        );
    }
    validatePublicSession(user, session, req);
    await revokeSession(payload.sid);
    await createAuthSession(user, req, res);
    return user;
}

export async function refreshAdminAuthSession(
    req: Request,
    res: Response
): Promise<{ user: UserDocument; sessionMeta: AdminSessionMetadata }> {
    const token = req.signedCookies?.[ADMIN_REFRESH_COOKIE];
    if (!token || typeof token !== "string") {
        logAdminSessionEvent("refresh_failed", { reason: "missing_refresh_cookie" });
        throw new ApiError(401, "SESSION_EXPIRED", "Your administrative session has expired.");
    }

    let payload: TokenPayload;
    try {
        payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload;
    } catch {
        logAdminSessionEvent("refresh_failed", { reason: "invalid_or_expired_jwt" });
        throw new ApiError(401, "SESSION_EXPIRED", "Your administrative session has expired.");
    }

    if (payload.type !== "refresh" || payload.role !== "admin" || !payload.sid || !payload.sub) {
        logAdminSessionEvent("refresh_failed", {
            sessionId: payload.sid,
            reason: "invalid_token_claims",
        });
        throw new ApiError(401, "SESSION_EXPIRED", "Your administrative session has expired.");
    }

    const session = await AuthSessionModel.findOne({
        sessionId: payload.sid,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
    }).select("+refreshTokenHash +csrfTokenHash");

    if (!session || session.sessionType === "public") {
        logAdminSessionEvent("refresh_failed", {
            sessionId: payload.sid,
            reason: "session_not_found_or_expired",
        });
        throw new ApiError(401, "SESSION_EXPIRED", "Your administrative session has expired.");
    }

    const presentedHash = hash(token);
    if (presentedHash !== session.refreshTokenHash) {
        // Refresh token reuse or mismatch — revoke the session immediately
        await revokeSession(payload.sid);
        logAdminSessionEvent("refresh_reuse_detected", {
            sessionId: payload.sid,
            reason: "token_hash_mismatch",
        });
        throw new ApiError(401, "SESSION_EXPIRED", "Your administrative session has expired.");
    }

    const now = Date.now();
    const lastActivity = session.lastActivityAt
        ? new Date(session.lastActivityAt).getTime()
        : now;
    if (now - lastActivity > ADMIN_IDLE_TIMEOUT_MS) {
        await revokeSession(payload.sid);
        logAdminSessionEvent("idle_timeout_revoked", {
            sessionId: payload.sid,
            reason: "idle_exceeded_on_refresh",
        });
        throw new ApiError(
            401,
            "SESSION_EXPIRED",
            "Your administrative session expired due to inactivity."
        );
    }

    verifyCsrf(session, req, ADMIN_CSRF_COOKIE);

    const user = await UserModel.findById(payload.sub);
    if (!user || user.role !== "admin" || user.status !== "active") {
        await revokeSession(payload.sid);
        throw new ApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "Administrative privileges for this account are not active."
        );
    }

    const remainingMs = new Date(session.expiresAt).getTime() - now;
    if (remainingMs <= 1000) {
        await revokeSession(payload.sid);
        logAdminSessionEvent("absolute_timeout_revoked", {
            sessionId: payload.sid,
            reason: "absolute_lifetime_reached",
        });
        throw new ApiError(
            401,
            "SESSION_EXPIRED",
            "Your administrative session has reached its maximum lifetime. Please sign in again."
        );
    }

    const nextCsrfToken = randomBytes(32).toString("base64url");
    const nextAccessToken = signToken(
        { sub: user.id as string, sid: session.sessionId, role: "admin", type: "access", scope: "full" },
        env.JWT_ACCESS_SECRET,
        ADMIN_ACCESS_EXPIRES_IN
    );
    const nextRefreshToken = signToken(
        { sub: user.id as string, sid: session.sessionId, role: "admin", type: "refresh", scope: "full" },
        env.JWT_REFRESH_SECRET,
        `${Math.max(1, Math.floor(remainingMs / 1000))}s`
    );

    // Atomically rotate refresh & CSRF hashes while preserving original absolute expiresAt
    const rotated = await AuthSessionModel.findOneAndUpdate(
        {
            sessionId: session.sessionId,
            revokedAt: null,
            refreshTokenHash: presentedHash,
            expiresAt: { $gt: new Date(now) },
        },
        {
            $set: {
                refreshTokenHash: hash(nextRefreshToken),
                csrfTokenHash: hash(nextCsrfToken),
                lastActivityAt: new Date(now),
            },
        },
        { returnDocument: "after" }
    );

    if (!rotated) {
        logAdminSessionEvent("refresh_race_conflict", {
            sessionId: session.sessionId,
            reason: "concurrent_rotation_conflict",
        });
        throw new ApiError(401, "SESSION_EXPIRED", "Your administrative session has expired.");
    }

    res.cookie(ADMIN_ACCESS_COOKIE, nextAccessToken, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
        maxAge: ADMIN_ACCESS_TTL_MS,
    });
    res.cookie(ADMIN_REFRESH_COOKIE, nextRefreshToken, {
        ...cookieBase(),
        httpOnly: true,
        signed: true,
        maxAge: remainingMs,
    });
    res.cookie(ADMIN_CSRF_COOKIE, nextCsrfToken, {
        ...cookieBase(),
        httpOnly: false,
        maxAge: remainingMs,
    });

    logAdminSessionEvent("session_refreshed", { sessionId: session.sessionId });

    return {
        user,
        sessionMeta: {
            expiresAt: new Date(session.expiresAt).toISOString(),
            idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS,
            absoluteTimeoutMs: ADMIN_ABSOLUTE_TIMEOUT_MS,
        },
    };
}

export async function revokeAdminSessionFromRequest(req: Request): Promise<void> {
    const auth = (req as Request & { auth?: { session?: { sessionId?: string } | string } }).auth;
    if (auth?.session) {
        const sid = typeof auth.session === "string" ? auth.session : auth.session.sessionId;
        if (sid) {
            await revokeSession(sid);
            logAdminSessionEvent("session_logged_out", { sessionId: sid });
            return;
        }
    }

    const token =
        req.signedCookies?.[ADMIN_REFRESH_COOKIE] ||
        req.signedCookies?.[ADMIN_ACCESS_COOKIE];
    if (!token || typeof token !== "string") return;

    const secrets = [env.JWT_REFRESH_SECRET, env.JWT_ACCESS_SECRET];
    for (const secret of secrets) {
        try {
            const payload = jwt.verify(token, secret) as TokenPayload;
            if (payload?.sid) {
                await revokeSession(payload.sid);
                logAdminSessionEvent("session_logged_out", { sessionId: payload.sid });
                return;
            }
        } catch {
            // Try next secret
        }
    }
}
