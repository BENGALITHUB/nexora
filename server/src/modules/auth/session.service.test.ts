import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { AuthSessionModel } from "./authSession.model.js";
import {
    ACCESS_COOKIE,
    CSRF_COOKIE,
    REFRESH_COOKIE,
    clearAuthCookies,
    createAuthSession,
    revokeSession,
    verifyCsrf,
} from "./session.service.js";

describe("authentication sessions", () => {
    it("creates only HttpOnly JWT cookies while exposing a separate CSRF cookie", async () => {
        vi.spyOn(AuthSessionModel, "create").mockResolvedValue({} as never);
        const cookies: Array<{
            name: string;
            options: Record<string, unknown>;
        }> = [];
        const response = {
            cookie: (
                name: string,
                _value: string,
                options: Record<string, unknown>
            ) => {
                cookies.push({ name, options });
            },
        };
        const request = {
            ip: "127.0.0.1",
            socket: {},
            get: () => "test-agent",
        };
        const user = {
            id: "507f1f77bcf86cd799439011",
            _id: "507f1f77bcf86cd799439011",
            role: "customer",
        };
        await createAuthSession(
            user as never,
            request as never,
            response as never
        );
        expect(
            cookies.find((cookie) => cookie.name === ACCESS_COOKIE)?.options
                .httpOnly
        ).toBe(true);
        expect(
            cookies.find((cookie) => cookie.name === REFRESH_COOKIE)?.options
                .httpOnly
        ).toBe(true);
        expect(
            cookies.find((cookie) => cookie.name === CSRF_COOKIE)?.options
                .httpOnly
        ).toBe(false);
    });

    it("validates CSRF tokens and revokes logout sessions", async () => {
        const token = "csrf-token-for-test";
        const session = {
            csrfTokenHash: createHash("sha256").update(token).digest("hex"),
        };
        const request = {
            cookies: { [CSRF_COOKIE]: token },
            get: (name: string) =>
                name === "x-csrf-token" ? token : undefined,
        };
        expect(() =>
            verifyCsrf(session as never, request as never)
        ).not.toThrow();

        const update = vi
            .spyOn(AuthSessionModel, "updateOne")
            .mockResolvedValue({ modifiedCount: 1 } as never);
        await revokeSession("session-id");
        expect(update).toHaveBeenCalledWith(
            { sessionId: "session-id", revokedAt: null },
            expect.any(Object)
        );

        const cleared: string[] = [];
        clearAuthCookies({
            clearCookie: (name: string) => {
                cleared.push(name);
            },
        } as never);
        expect(cleared).toEqual([ACCESS_COOKIE, REFRESH_COOKIE, CSRF_COOKIE]);
    });
});
