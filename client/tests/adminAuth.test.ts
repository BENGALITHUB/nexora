import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
    adminLogin,
    adminVerifyOtp,
    adminResendOtp,
    getAdminMe,
    adminLogout,
    AdminAuthApiError,
} from "../src/features/admin/adminAuthApi";

describe("Admin Auth API Client", () => {
    const originalFetch = global.fetch;

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    afterEach(() => {
        global.fetch = originalFetch;
    });

    it("submits admin login credentials and returns MFA challenge data", async () => {
        const mockResponse = {
            success: true,
            data: {
                challengeId: "test-challenge-uuid",
                expiresInSeconds: 300,
                resendAvailableInSeconds: 60,
                email: "bengalithub@gmail.com",
            },
        };

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const result = await adminLogin("bengalithub@gmail.com", "SecretPass123!");

        expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining("/admin/auth/login"),
            expect.objectContaining({
                method: "POST",
                credentials: "include",
                body: JSON.stringify({
                    email: "bengalithub@gmail.com",
                    password: "SecretPass123!",
                }),
            })
        );
        expect(result.challengeId).toBe("test-challenge-uuid");
        expect(result.email).toBe("bengalithub@gmail.com");
    });

    it("verifies admin OTP and returns session payload", async () => {
        const mockResponse = {
            success: true,
            data: {
                user: {
                    id: "admin-1",
                    email: "bengalithub@gmail.com",
                    fullName: "NEXORA Administrator",
                    role: "admin",
                    status: "active",
                    emailVerified: true,
                    phoneVerified: true,
                },
                permissions: ["all", "manage_users"],
            },
        };

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const result = await adminVerifyOtp(
            "bengalithub@gmail.com",
            "test-challenge-uuid",
            "123456"
        );

        expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining("/admin/auth/verify-otp"),
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({
                    email: "bengalithub@gmail.com",
                    challengeId: "test-challenge-uuid",
                    otp: "123456",
                }),
            })
        );
        expect(result.user.role).toBe("admin");
        expect(result.permissions).toContain("all");
    });

    it("handles admin resend OTP", async () => {
        const mockResponse = {
            success: true,
            data: {
                challengeId: "new-challenge-uuid",
                expiresInSeconds: 300,
                resendAvailableInSeconds: 60,
                email: "bengalithub@gmail.com",
            },
        };

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const result = await adminResendOtp(
            "bengalithub@gmail.com",
            "old-challenge-uuid"
        );

        expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining("/admin/auth/resend-otp"),
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({
                    email: "bengalithub@gmail.com",
                    challengeId: "old-challenge-uuid",
                }),
            })
        );
        expect(result.challengeId).toBe("new-challenge-uuid");
    });

    it("fetches current admin me session", async () => {
        const mockResponse = {
            success: true,
            data: {
                user: {
                    id: "admin-1",
                    email: "bengalithub@gmail.com",
                    role: "admin",
                },
                permissions: ["all"],
            },
        };

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const result = await getAdminMe();
        expect(result.user.role).toBe("admin");
    });

    it("terminates admin session on logout", async () => {
        const mockResponse = {
            success: true,
            message: "Administrative session terminated successfully.",
            data: {},
        };

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        await adminLogout();
        expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining("/admin/auth/logout"),
            expect.objectContaining({ method: "POST" })
        );
    });

    it("throws AdminAuthApiError when backend returns error envelope", async () => {
        const errorResponse = {
            success: false,
            error: {
                code: "AUTHENTICATION_FAILED",
                message: "Invalid administrative credentials.",
            },
        };

        global.fetch = vi.fn().mockResolvedValue({
            ok: false,
            status: 401,
            json: async () => errorResponse,
        } as Response);

        await expect(
            adminLogin("bengalithub@gmail.com", "WrongPassword!")
        ).rejects.toThrowError(AdminAuthApiError);
    });
});
