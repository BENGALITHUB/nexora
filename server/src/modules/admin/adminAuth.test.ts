import { describe, expect, it, vi, beforeEach } from "vitest";
import bcrypt from "bcryptjs";
import { UserModel } from "../users/user.model.js";
import {
    bootstrapAdmin,
    validatePasswordStrength,
} from "../../scripts/adminBootstrap.js";
import {
    adminLogin,
    adminVerifyOtp,
    adminResendOtp,
    getAdminMe,
    adminLogout,
} from "./adminAuth.controller.js";
import { otpService } from "../auth/otp.service.js";
import * as sessionService from "../auth/session.service.js";
import * as rateLimitService from "../auth/rateLimit.service.js";

describe("Admin Authentication and Bootstrap", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(rateLimitService, "consumeSharedRateLimit").mockResolvedValue();
    });

    describe("Password Strength Validation", () => {
        it("rejects weak passwords", () => {
            expect(validatePasswordStrength("short").isValid).toBe(false);
            expect(validatePasswordStrength("alllowercase1!").isValid).toBe(false);
            expect(validatePasswordStrength("ALLUPPERCASE1!").isValid).toBe(false);
            expect(validatePasswordStrength("NoSpecialChar1").isValid).toBe(false);
            expect(validatePasswordStrength("NoDigitSpecial!").isValid).toBe(false);
        });

        it("accepts strong passwords meeting all criteria", () => {
            expect(validatePasswordStrength("NexoraAdmin2026!").isValid).toBe(true);
        });
    });

    describe("Admin Bootstrap Script", () => {
        it("creates admin when account does not exist", async () => {
            vi.spyOn(UserModel, "findOne").mockResolvedValue(null);
            const createSpy = vi
                .spyOn(UserModel, "create")
                .mockResolvedValue({} as never);

            const result = await bootstrapAdmin({
                email: "bengalithub@gmail.com",
                password: "StrongPassword123!",
                fullName: "NEXORA Admin",
            });

            expect(result.status).toBe("created");
            expect(createSpy).toHaveBeenCalledTimes(1);
            const createdData = createSpy.mock.calls[0][0] as any;
            expect(createdData.email).toBe("bengalithub@gmail.com");
            expect(createdData.role).toBe("admin");
            expect(createdData.status).toBe("active");
            expect(createdData.passwordHash).toBeDefined();
            expect(createdData.passwordHash).not.toBe("StrongPassword123!");
        });

        it("fails safely if admin account already exists without overwriting credentials", async () => {
            vi.spyOn(UserModel, "findOne").mockResolvedValue({
                email: "bengalithub@gmail.com",
                role: "admin",
            } as never);
            const createSpy = vi
                .spyOn(UserModel, "create")
                .mockResolvedValue({} as never);

            const result = await bootstrapAdmin({
                email: "bengalithub@gmail.com",
                password: "StrongPassword123!",
            });

            expect(result.status).toBe("already_exists");
            expect(createSpy).not.toHaveBeenCalled();
        });

        it("aborts if email exists with non-admin role", async () => {
            vi.spyOn(UserModel, "findOne").mockResolvedValue({
                email: "bengalithub@gmail.com",
                role: "customer",
            } as never);

            const result = await bootstrapAdmin({
                email: "bengalithub@gmail.com",
                password: "StrongPassword123!",
            });

            expect(result.status).toBe("failed");
            expect(result.message).toContain("non-admin");
        });
    });

    describe("adminLogin", () => {
        it("rejects non-existent users with uniform error", async () => {
            vi.spyOn(UserModel, "findOne").mockReturnValue({
                select: vi.fn().mockResolvedValue(null),
            } as never);

            const req = {
                body: { email: "admin@example.com", password: "Password123!" },
                ip: "127.0.0.1",
                socket: {},
            } as any;
            const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;

            await expect(adminLogin(req, res)).rejects.toMatchObject({
                code: "AUTHENTICATION_FAILED",
                statusCode: 401,
            });
        });

        it("rejects non-admin users attempting admin login", async () => {
            vi.spyOn(UserModel, "findOne").mockReturnValue({
                select: vi.fn().mockResolvedValue({
                    role: "customer",
                    passwordHash: "somehash",
                }),
            } as never);

            const req = {
                body: { email: "customer@example.com", password: "Password123!" },
                ip: "127.0.0.1",
                socket: {},
            } as any;
            const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;

            await expect(adminLogin(req, res)).rejects.toMatchObject({
                code: "AUTHENTICATION_FAILED",
                statusCode: 401,
            });
        });

        it("rejects incorrect password", async () => {
            const hash = await bcrypt.hash("RealPassword123!", 10);
            vi.spyOn(UserModel, "findOne").mockReturnValue({
                select: vi.fn().mockResolvedValue({
                    role: "admin",
                    status: "active",
                    passwordHash: hash,
                }),
            } as never);

            const req = {
                body: { email: "bengalithub@gmail.com", password: "WrongPassword123!" },
                ip: "127.0.0.1",
                socket: {},
            } as any;
            const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;

            await expect(adminLogin(req, res)).rejects.toMatchObject({
                code: "AUTHENTICATION_FAILED",
                statusCode: 401,
            });
        });

        it("issues MFA challenge upon correct admin credentials without establishing session", async () => {
            const hash = await bcrypt.hash("RealPassword123!", 10);
            vi.spyOn(UserModel, "findOne").mockReturnValue({
                select: vi.fn().mockResolvedValue({
                    role: "admin",
                    status: "active",
                    passwordHash: hash,
                }),
            } as never);

            const issueSpy = vi.spyOn(otpService, "issue").mockResolvedValue({
                challengeId: "test-challenge-uuid",
                expiresInSeconds: 300,
                resendAvailableInSeconds: 60,
            });

            const sessionSpy = vi.spyOn(sessionService, "createAuthSession");

            const req = {
                body: { email: "bengalithub@gmail.com", password: "RealPassword123!" },
                ip: "127.0.0.1",
                socket: {},
            } as any;
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as any;

            await adminLogin(req, res);

            expect(issueSpy).toHaveBeenCalledWith("bengalithub@gmail.com", "admin_login");
            expect(sessionSpy).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        challengeId: "test-challenge-uuid",
                        email: "bengalithub@gmail.com",
                    }),
                })
            );
        });
    });

    describe("adminVerifyOtp", () => {
        it("verifies OTP with admin_login purpose and creates session", async () => {
            vi.spyOn(otpService, "verify").mockResolvedValue({
                challengeId: "test-challenge-uuid",
                normalizedEmail: "bengalithub@gmail.com",
                purpose: "admin_login",
            });

            const saveMock = vi.fn().mockResolvedValue(true);
            const mockAdmin = {
                id: "admin-123",
                email: "bengalithub@gmail.com",
                fullName: "NEXORA Admin",
                role: "admin",
                status: "active",
                emailVerified: true,
                phoneVerified: true,
                save: saveMock,
            };

            vi.spyOn(UserModel, "findOne").mockResolvedValue(mockAdmin as never);
            const sessionSpy = vi
                .spyOn(sessionService, "createAdminAuthSession")
                .mockResolvedValue({
                    expiresAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
                    idleTimeoutMs: 30 * 60_000,
                    absoluteTimeoutMs: 8 * 3_600_000,
                });

            const req = {
                body: {
                    email: "bengalithub@gmail.com",
                    challengeId: "test-challenge-uuid",
                    otp: "123456",
                },
                ip: "127.0.0.1",
                socket: {},
            } as any;
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as any;

            await adminVerifyOtp(req, res);

            expect(sessionSpy).toHaveBeenCalledWith(mockAdmin, req, res);
            expect(saveMock).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        user: expect.objectContaining({ role: "admin" }),
                        permissions: expect.arrayContaining(["all"]),
                    }),
                })
            );
        });

        it("rejects if account is suspended", async () => {
            vi.spyOn(otpService, "verify").mockResolvedValue({
                challengeId: "test-challenge-uuid",
                normalizedEmail: "bengalithub@gmail.com",
                purpose: "admin_login",
            });

            vi.spyOn(UserModel, "findOne").mockResolvedValue({
                role: "admin",
                status: "suspended",
            } as never);

            const req = {
                body: {
                    email: "bengalithub@gmail.com",
                    challengeId: "test-challenge-uuid",
                    otp: "123456",
                },
            } as any;
            const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;

            await expect(adminVerifyOtp(req, res)).rejects.toMatchObject({
                code: "ACCOUNT_SUSPENDED",
                statusCode: 403,
            });
        });
    });

    describe("adminResendOtp", () => {
        it("resends admin MFA OTP", async () => {
            vi.spyOn(UserModel, "findOne").mockResolvedValue({
                role: "admin",
                status: "active",
            } as never);

            const resendSpy = vi.spyOn(otpService, "resend").mockResolvedValue({
                challengeId: "new-challenge-uuid",
                expiresInSeconds: 300,
                resendAvailableInSeconds: 60,
            });

            const req = {
                body: {
                    email: "bengalithub@gmail.com",
                    challengeId: "old-challenge-uuid",
                },
            } as any;
            const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;

            await adminResendOtp(req, res);

            expect(resendSpy).toHaveBeenCalledWith(
                "bengalithub@gmail.com",
                "old-challenge-uuid",
                "admin_login"
            );
            expect(res.status).toHaveBeenCalledWith(200);
        });
    });

    describe("getAdminMe and adminLogout", () => {
        it("returns admin details and permissions for authenticated admin", async () => {
            const req = {
                auth: {
                    user: {
                        id: "admin-1",
                        email: "bengalithub@gmail.com",
                        fullName: "NEXORA Admin",
                        role: "admin",
                        status: "active",
                        emailVerified: true,
                        phoneVerified: true,
                    },
                },
            } as any;
            const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;

            await getAdminMe(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        user: expect.objectContaining({ email: "bengalithub@gmail.com" }),
                        permissions: expect.arrayContaining(["all"]),
                    }),
                })
            );
        });

        it("logs out and clears cookies", async () => {
            const revokeSpy = vi
                .spyOn(sessionService, "revokeAdminSessionFromRequest")
                .mockResolvedValue();
            const clearSpy = vi.spyOn(sessionService, "clearAdminAuthCookies");

            const req = {
                auth: {
                    session: { sessionId: "s-123" },
                },
            } as any;
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
                clearCookie: vi.fn(),
            } as any;

            await adminLogout(req, res);

            expect(revokeSpy).toHaveBeenCalledWith(req);
            expect(clearSpy).toHaveBeenCalledWith(res);
            expect(res.clearCookie).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
        });
    });
});
