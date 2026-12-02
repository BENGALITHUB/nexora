import { describe, expect, it, vi, beforeEach } from "vitest";
import {
    generateSecureTemporaryPassword,
    hashPassword,
    comparePassword,
    validatePasswordStrength,
} from "../../utils/passwords.js";
import { UserModel } from "../users/user.model.js";
import * as rateLimitService from "./rateLimit.service.js";
import * as sessionService from "./session.service.js";
import * as emailService from "../../services/email/email.service.js";
import {
    loginWithPassword,
    changePassword,
    forgotPassword,
    resetPassword,
} from "./auth.controller.js";
import crypto from "crypto";

describe("Password Utilities", () => {
    it("generates a secure temporary password satisfying complexity rules", () => {
        const password = generateSecureTemporaryPassword();
        expect(password.length).toBeGreaterThanOrEqual(12);
        expect(validatePasswordStrength(password).isValid).toBe(true);
    });

    it("hashes and verifies passwords correctly using bcrypt", async () => {
        const password = "ValidSecurePassword@2026";
        const hash = await hashPassword(password);
        expect(hash).not.toBe(password);
        expect(await comparePassword(password, hash)).toBe(true);
        expect(await comparePassword("WrongPassword", hash)).toBe(false);
    });

    it("validates password strength according to NEXORA security requirements", () => {
        expect(validatePasswordStrength("short").isValid).toBe(false);
        expect(validatePasswordStrength("alllowercase123!").isValid).toBe(false);
        expect(validatePasswordStrength("ALLUPPERCASE123!").isValid).toBe(false);
        expect(validatePasswordStrength("NoSpecialChar123").isValid).toBe(false);
        expect(validatePasswordStrength("NoNumberChar!@#A").isValid).toBe(false);
        expect(validatePasswordStrength("ValidPassword123!").isValid).toBe(true);
    });
});

describe("Email & Password Login Controller", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(rateLimitService, "consumeSharedRateLimit").mockResolvedValue({
            remainingAttempts: 5,
            retryAfterSeconds: 0,
        } as never);
        vi.spyOn(sessionService, "createAuthSession").mockResolvedValue({} as never);
    });

    it("successfully authenticates customer with valid email and password", async () => {
        const password = "ValidPassword123!";
        const passwordHash = await hashPassword(password);

        const mockUser = {
            _id: "user-cust-123",
            email: "customer@example.com",
            fullName: "Customer User",
            role: "customer",
            status: "active",
            passwordHash,
            mustChangePassword: false,
            emailVerified: true,
            phoneVerified: true,
            save: vi.fn().mockResolvedValue(true),
            toSafeUser: () => ({
                id: "user-cust-123",
                email: "customer@example.com",
                fullName: "Customer User",
                role: "customer",
                status: "active",
                mustChangePassword: false,
            }),
        };

        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(mockUser),
        } as never);

        const req = {
            body: { email: "customer@example.com", password, role: "customer" },
            ip: "127.0.0.1",
            socket: {},
            get: () => "vitest",
        };
        const res = {
            cookie: vi.fn(),
            status: vi.fn().mockReturnThis(),
            json: vi.fn(),
        };

        await loginWithPassword(req as never, res as never);

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                data: expect.objectContaining({
                    user: expect.objectContaining({
                        email: "customer@example.com",
                        role: "customer",
                    }),
                }),
            })
        );
    });

    it("rejects login when password does not match", async () => {
        const passwordHash = await hashPassword("CorrectPassword123!");

        const mockUser = {
            email: "customer@example.com",
            role: "customer",
            status: "active",
            passwordHash,
        };

        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(mockUser),
        } as never);

        const req = {
            body: {
                email: "customer@example.com",
                password: "WrongPassword123!",
            },
            ip: "127.0.0.1",
            socket: {},
            get: () => "vitest",
        };

        await expect(
            loginWithPassword(req as never, {} as never)
        ).rejects.toMatchObject({
            code: "AUTHENTICATION_FAILED",
            statusCode: 401,
        });
    });

    it("blocks provider from logging in when status is not active (e.g. pending KYC)", async () => {
        const password = "ProviderPassword123!";
        const passwordHash = await hashPassword(password);

        const mockUser = {
            email: "provider@example.com",
            role: "provider",
            status: "pending",
            passwordHash,
        };

        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(mockUser),
        } as never);

        const req = {
            body: { email: "provider@example.com", password },
            ip: "127.0.0.1",
            socket: {},
            get: () => "vitest",
        };

        await expect(
            loginWithPassword(req as never, {} as never)
        ).rejects.toMatchObject({
            code: "PROVIDER_NOT_ACTIVE",
            statusCode: 403,
        });
    });

    it("blocks login when temporary password has expired", async () => {
        const password = "TempPassword123!";
        const passwordHash = await hashPassword(password);

        const mockUser = {
            email: "customer@example.com",
            role: "customer",
            status: "active",
            passwordHash,
            mustChangePassword: true,
            temporaryPasswordExpiresAt: new Date(Date.now() - 1000 * 60), // Expired 1 min ago
        };

        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(mockUser),
        } as never);

        const req = {
            body: { email: "customer@example.com", password },
            ip: "127.0.0.1",
            socket: {},
            get: () => "vitest",
        };

        await expect(
            loginWithPassword(req as never, {} as never)
        ).rejects.toMatchObject({
            code: "TEMPORARY_PASSWORD_EXPIRED",
            statusCode: 403,
        });
    });
});

describe("Change Password Controller", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("successfully changes password when current password matches", async () => {
        const oldPassword = "OldPassword123!";
        const newPassword = "NewPassword@2026";
        const passwordHash = await hashPassword(oldPassword);

        const mockUser = {
            _id: "user-123",
            passwordHash,
            mustChangePassword: true,
            temporaryPasswordExpiresAt: new Date(Date.now() + 100000),
            save: vi.fn().mockResolvedValue(true),
            toSafeUser: () => ({
                id: "user-123",
                mustChangePassword: false,
            }),
        };

        vi.spyOn(UserModel, "findById").mockReturnValue({
            select: vi.fn().mockResolvedValue(mockUser),
        } as never);

        const req = {
            auth: { user: mockUser },
            body: { currentPassword: oldPassword, newPassword },
        };
        const res = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn(),
        };

        await changePassword(req as never, res as never);

        expect(mockUser.mustChangePassword).toBe(false);
        expect(mockUser.temporaryPasswordExpiresAt).toBeUndefined();
        expect(mockUser.save).toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
            })
        );
    });

    it("rejects password change if current password is wrong", async () => {
        const passwordHash = await hashPassword("CorrectPassword123!");

        const mockUser = {
            _id: "user-123",
            passwordHash,
        };

        vi.spyOn(UserModel, "findById").mockReturnValue({
            select: vi.fn().mockResolvedValue(mockUser),
        } as never);

        const req = {
            auth: { user: mockUser },
            body: {
                currentPassword: "WrongPassword!",
                newPassword: "NewValidPassword123!",
            },
        };

        await expect(
            changePassword(req as never, {} as never)
        ).rejects.toMatchObject({
            code: "INVALID_CURRENT_PASSWORD",
            statusCode: 400,
        });
    });
});

describe("Forgot & Reset Password Controller", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(rateLimitService, "consumeSharedRateLimit").mockResolvedValue({
            remainingAttempts: 5,
            retryAfterSeconds: 0,
        } as never);
        vi.spyOn(emailService, "sendPasswordResetEmail").mockResolvedValue();
    });

    it("generates a reset token and saves hash in database on forgotPassword", async () => {
        const mockUser = {
            email: "user@example.com",
            role: "customer",
            resetPasswordTokenHash: undefined,
            resetPasswordExpiresAt: undefined,
            save: vi.fn().mockResolvedValue(true),
        };

        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(mockUser),
        } as never);

        const req = { body: { email: "user@example.com" } };
        const res = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn(),
        };

        await forgotPassword(req as never, res as never);

        expect(mockUser.resetPasswordTokenHash).toBeDefined();
        expect(mockUser.resetPasswordExpiresAt).toBeDefined();
        expect(mockUser.save).toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: true })
        );
    });

    it("resets password successfully when valid token is supplied", async () => {
        const rawToken = "sample-32-byte-hex-token";
        const tokenHash = crypto
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");

        const mockUser = {
            email: "user@example.com",
            resetPasswordTokenHash: tokenHash,
            resetPasswordExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
            passwordHash: "old-hash",
            mustChangePassword: true,
            save: vi.fn().mockResolvedValue(true),
        };

        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(mockUser),
        } as never);

        const req = {
            body: {
                email: "user@example.com",
                token: rawToken,
                newPassword: "BrandNewPassword123!",
            },
        };
        const res = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn(),
        };

        await resetPassword(req as never, res as never);

        expect(mockUser.resetPasswordTokenHash).toBeUndefined();
        expect(mockUser.resetPasswordExpiresAt).toBeUndefined();
        expect(mockUser.mustChangePassword).toBe(false);
        expect(mockUser.save).toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ success: true })
        );
    });

    it("rejects resetPassword when token is invalid or expired", async () => {
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(null),
        } as never);

        const req = {
            body: {
                email: "user@example.com",
                token: "invalid-token",
                newPassword: "BrandNewPassword123!",
            },
        };

        await expect(
            resetPassword(req as never, {} as never)
        ).rejects.toMatchObject({
            code: "INVALID_OR_EXPIRED_RESET_TOKEN",
            statusCode: 400,
        });
    });
});
