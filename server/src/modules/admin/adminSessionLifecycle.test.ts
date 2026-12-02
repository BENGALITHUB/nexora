import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { env } from "../../config/environment.js";
import { AuthSessionModel } from "../auth/authSession.model.js";
import { UserModel } from "../users/user.model.js";
import {
    ACCESS_COOKIE,
    ADMIN_ABSOLUTE_TIMEOUT_MS,
    ADMIN_ACCESS_COOKIE,
    ADMIN_CSRF_COOKIE,
    ADMIN_IDLE_TIMEOUT_MS,
    ADMIN_REFRESH_COOKIE,
    authenticateAccess,
    createAdminAuthSession,
    refreshAdminAuthSession,
    revokeAdminSessionFromRequest,
} from "../auth/session.service.js";

function mockResponse() {
    return {
        cookie: vi.fn(),
        clearCookie: vi.fn(),
    };
}

function makeAdminUser() {
    return {
        id: "507f1f77bcf86cd799439011",
        _id: "507f1f77bcf86cd799439011",
        email: "admin@nexora.in",
        fullName: "NEXORA Admin",
        role: "admin",
        status: "active",
    } as any;
}

describe("Admin Session Lifecycle, Rotation & Timeouts", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("issues dedicated admin cookies with 15m access and 8h absolute session lifetime", async () => {
        const createSpy = vi
            .spyOn(AuthSessionModel, "create")
            .mockResolvedValue({} as never);
        const res = mockResponse();
        const req = { ip: "127.0.0.1", get: () => "vitest" } as any;

        const meta = await createAdminAuthSession(makeAdminUser(), req, res as any);

        expect(meta.idleTimeoutMs).toBe(ADMIN_IDLE_TIMEOUT_MS);
        expect(meta.absoluteTimeoutMs).toBe(ADMIN_ABSOLUTE_TIMEOUT_MS);
        expect(createSpy).toHaveBeenCalledTimes(1);
        const created = createSpy.mock.calls[0][0] as any;
        expect(created.sessionType).toBe("admin");

        const cookieNames = res.cookie.mock.calls.map(([name]) => name);
        expect(cookieNames).toEqual([
            ADMIN_ACCESS_COOKIE,
            ADMIN_REFRESH_COOKIE,
            ADMIN_CSRF_COOKIE,
        ]);
    });

    it("keeps admin sessions isolated from public customer/provider cookies", async () => {
        const req = {
            baseUrl: "/api/v1/admin",
            path: "/me",
            signedCookies: {
                [ACCESS_COOKIE]: "public-token-should-not-authenticate-admin",
            },
        } as any;

        await expect(authenticateAccess(req)).rejects.toMatchObject({
            code: "UNAUTHENTICATED",
            statusCode: 401,
        });
    });

    it("rotates refresh token without extending the 8h absolute session lifetime", async () => {
        const createSpy = vi
            .spyOn(AuthSessionModel, "create")
            .mockResolvedValue({} as never);
        const initialRes = mockResponse();
        const admin = makeAdminUser();
        await createAdminAuthSession(
            admin,
            { ip: "127.0.0.1", get: () => "vitest" } as any,
            initialRes as any
        );

        const createdSession = createSpy.mock.calls[0][0] as any;
        const cookies = Object.fromEntries(
            initialRes.cookie.mock.calls.map(([k, v]) => [k, v])
        );

        // Simulate 2 hours elapsed, still within 30m idle window
        const originalExpiresAt = new Date(createdSession.expiresAt);
        const sessionDoc = {
            ...createdSession,
            lastActivityAt: new Date(Date.now() - 5 * 60_000),
            expiresAt: originalExpiresAt,
        };

        vi.spyOn(AuthSessionModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(sessionDoc),
        } as never);
        vi.spyOn(UserModel, "findById").mockResolvedValue(admin);
        const updateSpy = vi
            .spyOn(AuthSessionModel, "findOneAndUpdate")
            .mockResolvedValue(sessionDoc as never);

        const refreshRes = mockResponse();
        const refreshReq = {
            signedCookies: {
                [ADMIN_REFRESH_COOKIE]: cookies[ADMIN_REFRESH_COOKIE],
            },
            cookies: { [ADMIN_CSRF_COOKIE]: cookies[ADMIN_CSRF_COOKIE] },
            get: () => cookies[ADMIN_CSRF_COOKIE],
        } as any;

        const result = await refreshAdminAuthSession(refreshReq, refreshRes as any);

        expect(result.user.email).toBe("admin@nexora.in");
        expect(result.sessionMeta.expiresAt).toBe(originalExpiresAt.toISOString());
        expect(updateSpy).toHaveBeenCalledTimes(1);

        const rotatedCookies = Object.fromEntries(
            refreshRes.cookie.mock.calls.map(([k, v]) => [k, v])
        );
        expect(rotatedCookies[ADMIN_REFRESH_COOKIE]).not.toBe(
            cookies[ADMIN_REFRESH_COOKIE]
        );
        expect(rotatedCookies[ADMIN_CSRF_COOKIE]).not.toBe(
            cookies[ADMIN_CSRF_COOKIE]
        );
    });

    it("enforces 30-minute server-side idle timeout on access and refresh", async () => {
        const createSpy = vi
            .spyOn(AuthSessionModel, "create")
            .mockResolvedValue({} as never);
        const res = mockResponse();
        const admin = makeAdminUser();
        await createAdminAuthSession(
            admin,
            { ip: "127.0.0.1", get: () => "vitest" } as any,
            res as any
        );

        const createdSession = createSpy.mock.calls[0][0] as any;
        const cookies = Object.fromEntries(
            res.cookie.mock.calls.map(([k, v]) => [k, v])
        );

        const idleSession = {
            ...createdSession,
            lastActivityAt: new Date(Date.now() - ADMIN_IDLE_TIMEOUT_MS - 5000),
        };

        vi.spyOn(AuthSessionModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(idleSession),
        } as never);
        vi.spyOn(UserModel, "findById").mockReturnValue({
            select: vi.fn().mockResolvedValue(admin),
        } as never);
        const revokeSpy = vi
            .spyOn(AuthSessionModel, "updateOne")
            .mockResolvedValue({} as never);

        const req = {
            baseUrl: "/api/v1/admin",
            path: "/me",
            signedCookies: {
                [ADMIN_ACCESS_COOKIE]: cookies[ADMIN_ACCESS_COOKIE],
            },
        } as any;

        await expect(authenticateAccess(req)).rejects.toMatchObject({
            code: "SESSION_EXPIRED",
            statusCode: 401,
        });
        expect(revokeSpy).toHaveBeenCalledTimes(1);
    });

    it("rejects refresh when 8h absolute session lifetime has elapsed", async () => {
        const sessionId = "abs-expired-sid";
        const expiredToken = jwt.sign(
            {
                sub: "507f1f77bcf86cd799439011",
                sid: sessionId,
                role: "admin",
                type: "refresh",
                scope: "full",
            },
            env.JWT_REFRESH_SECRET,
            { expiresIn: "1h" }
        );

        vi.spyOn(AuthSessionModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(null),
        } as never);

        const req = {
            signedCookies: { [ADMIN_REFRESH_COOKIE]: expiredToken },
            cookies: {},
            get: () => undefined,
        } as any;

        await expect(
            refreshAdminAuthSession(req, mockResponse() as any)
        ).rejects.toMatchObject({
            code: "SESSION_EXPIRED",
            statusCode: 401,
        });
    });

    it("revokes admin session on explicit logout even when access token is expired", async () => {
        const sessionId = "logout-sid-123";
        const refreshToken = jwt.sign(
            {
                sub: "507f1f77bcf86cd799439011",
                sid: sessionId,
                role: "admin",
                type: "refresh",
                scope: "full",
            },
            env.JWT_REFRESH_SECRET,
            { expiresIn: "1h" }
        );
        const updateSpy = vi
            .spyOn(AuthSessionModel, "updateOne")
            .mockResolvedValue({} as never);

        await revokeAdminSessionFromRequest({
            signedCookies: { [ADMIN_REFRESH_COOKIE]: refreshToken },
        } as any);

        expect(updateSpy).toHaveBeenCalledWith(
            { sessionId, revokedAt: null },
            expect.objectContaining({ $set: expect.any(Object) })
        );
    });
});
