// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    ADMIN_SESSION_EXPIRED_EVENT,
    adminRequest,
    resetAdminRefreshState,
} from "../src/features/admin/adminApiClient";

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

describe("adminRequest 401 refresh & concurrency", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        resetAdminRefreshState();
    });

    it("refreshes once and retries on 401 SESSION_EXPIRED", async () => {
        const fetchMock = vi
            .spyOn(globalThis, "fetch")
            .mockResolvedValueOnce(
                jsonResponse(
                    {
                        success: false,
                        error: { code: "SESSION_EXPIRED", message: "Expired" },
                    },
                    401
                )
            )
            .mockResolvedValueOnce(
                jsonResponse({ success: true, data: { user: { role: "admin" } } })
            )
            .mockResolvedValueOnce(
                jsonResponse({ success: true, data: { ok: true } })
            );

        const data = await adminRequest<{ ok: boolean }>("/admin/auth/me");
        expect(data).toEqual({ ok: true });
        expect(fetchMock).toHaveBeenCalledTimes(3);
        expect(String(fetchMock.mock.calls[1][0])).toContain("/admin/auth/refresh");
    });

    it("deduplicates concurrent 401 refreshes into a single /admin/auth/refresh call", async () => {
        let refreshCalls = 0;
        let meCalls = 0;
        let statsCalls = 0;

        vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
            const url = String(input);
            if (url.endsWith("/admin/auth/refresh")) {
                refreshCalls += 1;
                return jsonResponse({ success: true, data: { ok: true } });
            }
            if (url.endsWith("/admin/auth/me")) {
                meCalls += 1;
                return meCalls === 1
                    ? jsonResponse(
                          {
                              success: false,
                              error: { code: "SESSION_EXPIRED", message: "Expired" },
                          },
                          401
                      )
                    : jsonResponse({ success: true, data: { id: "admin" } });
            }
            if (url.endsWith("/admin/registrations/stats")) {
                statsCalls += 1;
                return statsCalls === 1
                    ? jsonResponse(
                          {
                              success: false,
                              error: { code: "SESSION_EXPIRED", message: "Expired" },
                          },
                          401
                      )
                    : jsonResponse({ success: true, data: { total: 10 } });
            }
            return jsonResponse({ success: false }, 404);
        });

        const [me, stats] = await Promise.all([
            adminRequest<{ id: string }>("/admin/auth/me"),
            adminRequest<{ total: number }>("/admin/registrations/stats"),
        ]);

        expect(me).toEqual({ id: "admin" });
        expect(stats).toEqual({ total: 10 });
        expect(refreshCalls).toBe(1);
    });

    it("dispatches session-expired event and avoids infinite retry when refresh fails", async () => {
        const dispatchSpy = vi.spyOn(window, "dispatchEvent");
        const fetchMock = vi
            .spyOn(globalThis, "fetch")
            .mockResolvedValueOnce(
                jsonResponse(
                    {
                        success: false,
                        error: { code: "SESSION_EXPIRED", message: "Expired" },
                    },
                    401
                )
            )
            .mockResolvedValueOnce(
                jsonResponse(
                    {
                        success: false,
                        error: { code: "SESSION_EXPIRED", message: "Refresh expired" },
                    },
                    401
                )
            );

        await expect(adminRequest("/admin/auth/me")).rejects.toMatchObject({
            code: "SESSION_EXPIRED",
            status: 401,
        });

        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(dispatchSpy).toHaveBeenCalledWith(
            expect.objectContaining({ type: ADMIN_SESSION_EXPIRED_EVENT })
        );
    });
});
