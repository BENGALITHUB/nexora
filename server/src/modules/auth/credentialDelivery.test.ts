import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import { UserModel } from "../users/user.model.js";
import { EmailNotificationModel } from "../admin/emailNotification.model.js";
import { AuthSessionModel } from "./authSession.model.js";
import { AuditLogModel } from "../admin/audit.model.js";
import { OtpChallengeModel } from "./otpChallenge.model.js";
import { SavedAddressModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import * as rateLimitService from "./rateLimit.service.js";
import * as sessionService from "./session.service.js";
import { registerCustomer, registerProvider } from "./registration.controller.js";
import { approveRegistration, rejectRegistration } from "../admin/adminRegistration.controller.js";
import { changePassword, passwordLogin, requestPasswordLink } from "./password.controller.js";
import { generateSecureTemporaryPassword, queueAccountEmail, sendAccountActivation } from "../../services/email/email.service.js";
import { authorize } from "../../middleware/authorize.js";

describe("NEXORA Registration Email & Automatic Login Credential Delivery", () => {
    const sendMailMock = vi.fn();

    beforeEach(() => {
        vi.restoreAllMocks();
        sendMailMock.mockReset();
        sendMailMock.mockResolvedValue({ accepted: ["user@example.com"], rejected: [], messageId: "<msg@nexora>" });
        vi.spyOn(nodemailer, "createTransport").mockReturnValue({
            sendMail: sendMailMock,
            verify: vi.fn().mockResolvedValue(true),
        } as never);
        vi.spyOn(rateLimitService, "consumeSharedRateLimit").mockResolvedValue();
    });

    it("generates a strong temporary password with upper, lower, digits, and special characters", () => {
        const pwd = generateSecureTemporaryPassword(16);
        expect(pwd.length).toBe(16);
        expect(/[A-Z]/.test(pwd)).toBe(true);
        expect(/[a-z]/.test(pwd)).toBe(true);
        expect(/[0-9]/.test(pwd)).toBe(true);
        expect(/[!@#$%^&*_\-+=]/.test(pwd)).toBe(true);
    });

    it("auto-activates new customer and dispatches ready email with login credentials", async () => {
        vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(OtpChallengeModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
        const mockUser = {
            id: "cust_001",
            _id: "cust_001",
            email: "aarav@example.com",
            fullName: "Aarav Sharma",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            activationSource: "automatic",
            activatedAt: new Date(),
            approvedAt: new Date(),
            emailVerified: true,
            phoneVerified: false,
        };
        vi.spyOn(UserModel, "create").mockResolvedValue(mockUser as never);
        vi.spyOn(UserModel, "findOneAndUpdate").mockResolvedValue({
            ...mockUser,
            mustChangePassword: true,
        } as never);
        vi.spyOn(SavedAddressModel, "create").mockResolvedValue({} as never);
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        let storedDoc: any = null;
        vi.spyOn(EmailNotificationModel, "findOneAndUpdate")
            .mockImplementationOnce((_key: any, update: any) => {
                storedDoc = {
                    _id: "notif_1",
                    id: "notif_1",
                    ...update.$setOnInsert,
                    status: "pending",
                    attempts: 0,
                    createdAt: new Date(),
                };
                return { orFail: vi.fn().mockResolvedValue(storedDoc) } as never;
            })
            .mockImplementationOnce(() =>
                Promise.resolve({ ...storedDoc, attempts: 1 }) as never
            );
        vi.spyOn(EmailNotificationModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const req = {
            body: {
                data: {
                    challengeId: "11111111-1111-4111-8111-111111111111",
                    fullName: "Aarav Sharma",
                    email: "aarav@example.com",
                    mobile: "9876543210",
                    address: "Flat 4B, Park Street",
                    state: "West Bengal",
                    district: "Kolkata",
                    city: "Kolkata",
                    pinCode: "700016",
                    termsAccepted: true,
                    privacyAcknowledged: true,
                },
            },
            files: {},
        };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

        await registerCustomer(req as never, res as never);

        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                data: expect.objectContaining({ activated: true }),
            })
        );
        expect(sendMailMock).toHaveBeenCalledTimes(1);
        const mailArg = sendMailMock.mock.calls[0][0];
        expect(mailArg.to).toBe("aarav@example.com");
        expect(mailArg.subject).toBe("NEXORA — Your Account Is Ready");
        expect(mailArg.text).not.toContain("awaiting Administrator approval");
        expect(mailArg.text).toContain("Temporary Password:");
    });

    it("dispatches registration confirmation email immediately for new provider", async () => {
        vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(OtpChallengeModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
        const mockProvider = {
            id: "prov_001",
            _id: "prov_001",
            email: "biswajit@example.com",
            fullName: "Biswajit Roy",
            role: "provider",
            status: "pending",
            approvalStatus: "pending",
            emailVerified: true,
            phoneVerified: false,
            providerProfile: { kycStatus: "pending" },
        };
        vi.spyOn(UserModel, "create").mockResolvedValue(mockProvider as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const notificationDoc = {
            _id: "notif_2",
            id: "notif_2",
            recipient: "biswajit@example.com",
            recipientId: "prov_001",
            recipientName: "Biswajit Roy",
            template: "REGISTRATION_RECEIVED",
            subject: "NEXORA — Registration Successfully Received",
            bodyText: "Service Provider",
            bodyHtml: "<p>Service Provider</p>",
            status: "pending",
            attempts: 0,
            createdAt: new Date(),
        };
        vi.spyOn(EmailNotificationModel, "findOneAndUpdate")
            .mockReturnValueOnce({ orFail: vi.fn().mockResolvedValue(notificationDoc) } as never)
            .mockResolvedValueOnce({ ...notificationDoc, attempts: 1 } as never);
        vi.spyOn(EmailNotificationModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const req = {
            body: {
                data: {
                    challengeId: "22222222-2222-4222-8222-222222222222",
                    fullName: "Biswajit Roy",
                    email: "biswajit@example.com",
                    mobile: "9832145678",
                    address: "Station Road",
                    state: "West Bengal",
                    district: "Cooch Behar",
                    city: "Dinhata",
                    pinCode: "736135",
                    mainCategory: "Electrician",
                    additionalCategories: [],
                    skills: ["Wiring"],
                    yearsExperience: 5,
                    serviceArea: "Dinhata",
                    workingStart: "09:00",
                    workingEnd: "18:00",
                    expectedCharges: 300,
                    availability: "available",
                    identityDocumentType: "Aadhaar Card",
                    panNumber: "ABCDE1234F",
                    bankAccountName: "Biswajit Roy",
                    bankAccountNumber: "123456789012",
                    bankIfsc: "SBIN0001234",
                    termsAccepted: true,
                    kycConsent: true,
                },
            },
            files: {
                profilePhoto: [{ buffer: Buffer.from("photo") }],
                identityDocument: [{ buffer: Buffer.from("id") }],
            },
        };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

        await registerProvider(req as never, res as never);
        expect(sendMailMock).toHaveBeenCalledTimes(1);
        expect(sendMailMock.mock.calls[0][0].subject).toBe("NEXORA — Registration Successfully Received");
    });

    it("rejects login for pending users and invalid passwords", async () => {
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue({
                _id: "cust_pending",
                email: "pending@example.com",
                role: "customer",
                status: "pending",
                approvalStatus: "pending",
                emailVerified: true,
            }),
        } as never);

        await expect(
            passwordLogin(
                { body: { email: "pending@example.com", password: "SomePassword123!" } } as never,
                {} as never
            )
        ).rejects.toMatchObject({ statusCode: 401, code: "AUTHENTICATION_FAILED" });
    });

    it("blocks provider login when KYC is not verified", async () => {
        const hash = await bcrypt.hash("ValidTempPass#1234", 4);
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue({
                _id: "prov_nokyc",
                email: "prov@example.com",
                role: "provider",
                status: "active",
                accountStatus: "active",
                approvalStatus: "approved",
                emailVerified: true,
                passwordHash: hash,
                providerProfile: { kycStatus: "pending" },
            }),
        } as never);

        await expect(
            passwordLogin(
                { body: { email: "prov@example.com", password: "ValidTempPass#1234" } } as never,
                {} as never
            )
        ).rejects.toMatchObject({ statusCode: 401, code: "AUTHENTICATION_FAILED" });
    });

    it("generates bcrypt-hashed temporary password on approval, sets mustChangePassword=true, and sends credential email without storing plaintext in outbox", async () => {
        const mockUser = {
            id: "cust_approve_1",
            _id: "cust_approve_1",
            fullName: "Priya Das",
            email: "priya@example.com",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            emailVerified: true,
            approvedAt: new Date(),
        };

        let capturedHashUpdate: any = null;
        let capturedOutboxInsert: any = null;

        vi.spyOn(UserModel, "findOneAndUpdate").mockImplementation((_filter: any, update: any) => {
            capturedHashUpdate = update;
            return Promise.resolve({
                ...mockUser,
                passwordHash: update.$set.passwordHash,
                mustChangePassword: update.$set.mustChangePassword,
            }) as never;
        });

        const notifDoc = {
            _id: "notif_act_1",
            id: "notif_act_1",
            recipient: "priya@example.com",
            status: "pending",
            attempts: 0,
        };
        vi.spyOn(EmailNotificationModel, "findOneAndUpdate")
            .mockImplementationOnce((_key: any, update: any) => {
                capturedOutboxInsert = update.$setOnInsert;
                return { orFail: vi.fn().mockResolvedValue(notifDoc) } as never;
            })
            .mockResolvedValueOnce({ ...notifDoc, attempts: 1 } as never);
        vi.spyOn(EmailNotificationModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const sent = await sendAccountActivation(mockUser as never);

        expect(sent).toBe(true);
        expect(capturedHashUpdate.$set.mustChangePassword).toBe(true);
        expect(capturedHashUpdate.$set.passwordHash).toMatch(/^\$2[aby]\$/);

        expect(sendMailMock).toHaveBeenCalledTimes(1);
        const mail = sendMailMock.mock.calls[0][0];
        expect(mail.to).toBe("priya@example.com");
        expect(mail.subject).toBe("NEXORA — Account Approved & Your Login Credentials");
        expect(mail.text).toContain("Login Email: priya@example.com");
        expect(mail.text).toContain("Temporary Password:");

        // Extract temporary password from email and verify it matches stored bcrypt hash
        const match = /Temporary Password:\s*(.+)/.exec(mail.text);
        expect(match).not.toBeNull();
        const plainTempPassword = match![1]!.trim();
        expect(await bcrypt.compare(plainTempPassword, capturedHashUpdate.$set.passwordHash)).toBe(true);

        // Verify plaintext password is NEVER stored in the outbox record
        expect(capturedOutboxInsert.bodyText).not.toContain(plainTempPassword);
        expect(capturedOutboxInsert.bodyHtml).not.toContain(plainTempPassword);
    });

    it("does not regenerate credentials on repeated approval requests", async () => {
        const alreadyApproved = {
            id: "cust_dup",
            _id: "cust_dup",
            fullName: "Suman Roy",
            email: "suman@example.com",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            emailVerified: true,
        };
        vi.spyOn(UserModel, "findById").mockResolvedValue(alreadyApproved as never);
        // Simulate existing passwordHash in DB -> conditional findOneAndUpdate returns null
        vi.spyOn(UserModel, "findOneAndUpdate").mockResolvedValue(null as never);

        const req = {
            auth: { user: { id: "admin_1", email: "admin@nexora.in", role: "admin" } },
            params: { id: "cust_dup" },
            body: {},
        };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

        await approveRegistration(req as never, res as never);

        expect(sendMailMock).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                data: expect.objectContaining({ emailSent: false }),
            })
        );
    });

    it("does not generate any credentials when an account is rejected", async () => {
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            id: "cust_rej",
            _id: "cust_rej",
            fullName: "Rohan Sen",
            email: "rohan@example.com",
            role: "customer",
            approvalStatus: "pending",
        } as never);

        let updatePayload: any = null;
        vi.spyOn(UserModel, "findByIdAndUpdate").mockImplementation((_id: any, update: any) => {
            updatePayload = update;
            return Promise.resolve({
                id: "cust_rej",
                _id: "cust_rej",
                fullName: "Rohan Sen",
                email: "rohan@example.com",
                role: "customer",
                approvalStatus: "rejected",
                rejectionReason: "Invalid documents",
            }) as never;
        });
        vi.spyOn(AuthSessionModel, "updateMany").mockResolvedValue({ modifiedCount: 0 } as never);
        vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);
        const notifDoc = { _id: "n_rej", id: "n_rej", recipient: "rohan@example.com", status: "pending", attempts: 0, subject: "NEXORA — Registration Review Update", bodyText: "rejected", bodyHtml: "<p>rejected</p>" };
        vi.spyOn(EmailNotificationModel, "findOneAndUpdate")
            .mockReturnValueOnce({ orFail: vi.fn().mockResolvedValue(notifDoc) } as never)
            .mockResolvedValueOnce({ ...notifDoc, attempts: 1 } as never);
        vi.spyOn(EmailNotificationModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const req = {
            auth: { user: { id: "admin_1", email: "admin@nexora.in", role: "admin" } },
            params: { id: "cust_rej" },
            body: { reason: "Invalid documents" },
            ip: "127.0.0.1",
            get: () => "test",
        };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

        await rejectRegistration(req as never, res as never);
        expect(updatePayload.$set.passwordHash).toBeUndefined();
        expect(sendMailMock.mock.calls[0][0].subject).toBe("NEXORA — Registration Review Update");
    });

    it("handles SMTP failures without retaining plaintext password in outbox", async () => {
        sendMailMock.mockRejectedValueOnce(new Error("SMTP connection refused"));
        const mockUser = {
            id: "cust_smtp_fail",
            _id: "cust_smtp_fail",
            fullName: "Neha Pal",
            email: "neha@example.com",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            emailVerified: true,
            approvedAt: new Date(),
        };

        let outboxPayload: any = null;
        vi.spyOn(UserModel, "findOneAndUpdate").mockResolvedValue(mockUser as never);
        const notifDoc = { _id: "n_fail", id: "n_fail", recipient: "neha@example.com", status: "pending", attempts: 0 };
        vi.spyOn(EmailNotificationModel, "findOneAndUpdate")
            .mockImplementationOnce((_k: any, u: any) => {
                outboxPayload = u.$setOnInsert;
                return { orFail: vi.fn().mockResolvedValue(notifDoc) } as never;
            })
            .mockResolvedValueOnce({ ...notifDoc, attempts: 1 } as never);
        const notifUpdate = vi.spyOn(EmailNotificationModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const sent = await sendAccountActivation(mockUser as never);
        expect(sent).toBe(false);
        expect(outboxPayload.bodyText).toContain("redacted");
        expect(notifUpdate).toHaveBeenCalledWith(
            { _id: "n_fail", attempts: 1 },
            { $set: { status: "failed", error: "Credential email delivery attempt failed." } }
        );
    });

    it("blocks temporary-password sessions from accessing normal dashboard APIs and unlocks after mandatory password change", async () => {
        const tempPwd = "TempPass#12345678";
        const tempHash = await bcrypt.hash(tempPwd, 4);
        const userWithTemp = {
            id: "cust_temp",
            _id: "cust_temp",
            email: "temp@example.com",
            fullName: "Temp User",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            emailVerified: true,
            mustChangePassword: true,
            passwordHash: tempHash,
            passwordVersion: "v1",
        };

        // 1. Login creates a password_change scoped session
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(userWithTemp),
        } as never);
        vi.spyOn(UserModel, "findOneAndUpdate").mockReturnValue({
            select: vi.fn().mockResolvedValue(userWithTemp),
        } as never);
        const sessionCreateSpy = vi.spyOn(AuthSessionModel, "create").mockResolvedValue({} as never);

        const loginRes = { cookie: vi.fn(), json: vi.fn() };
        const loginReq = {
            body: { email: "temp@example.com", password: tempPwd },
            ip: "127.0.0.1",
            socket: {},
            get: () => "test-agent",
        };
        await passwordLogin(loginReq as never, loginRes as never);

        expect(sessionCreateSpy).toHaveBeenCalledWith(
            expect.objectContaining({ scope: "password_change" })
        );
        expect(loginRes.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                data: { user: expect.objectContaining({ mustChangePassword: true }) },
            })
        );

        // 2. Authorize middleware blocks normal dashboard routes for temporary-password session
        const nextSpy = vi.fn();
        authorize("customer")(
            {
                baseUrl: "/api/v1/customers",
                path: "/overview",
                auth: { user: userWithTemp, session: { scope: "password_change" } },
            } as never,
            {} as never,
            nextSpy
        );
        expect(nextSpy.mock.calls[0][0]).toMatchObject({
            statusCode: 403,
            code: "PASSWORD_CHANGE_REQUIRED",
        });

        // 3. Mandatory password change clears mustChangePassword, revokes old sessions, and issues full session
        vi.spyOn(sessionService, "verifyCsrf").mockImplementation(() => {});
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(userWithTemp),
        } as never);
        vi.spyOn(UserModel, "findOneAndUpdate").mockReturnValue({
            select: vi.fn().mockResolvedValue({
                ...userWithTemp,
                mustChangePassword: false,
                passwordVersion: "v2",
            }),
        } as never);
        const revokeSpy = vi.spyOn(AuthSessionModel, "updateMany").mockResolvedValue({ modifiedCount: 1 } as never);

        const changeRes = { cookie: vi.fn(), json: vi.fn() };
        await changePassword(
            {
                auth: { user: userWithTemp, session: { passwordVersion: "v1" } },
                body: {
                    currentPassword: tempPwd,
                    password: "MyNewStrongPassphrase#2026!",
                },
                ip: "127.0.0.1",
                socket: {},
                get: () => "test-agent",
            } as never,
            changeRes as never
        );

        expect(revokeSpy).toHaveBeenCalledTimes(1);
        expect(sessionCreateSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ scope: "full" })
        );
        expect(changeRes.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                data: { user: expect.objectContaining({ mustChangePassword: false }) },
            })
        );
    });

    it("dispatches forgot password email immediately", async () => {
        const activeUser = {
            id: "cust_fp",
            _id: "cust_fp",
            email: "fp@example.com",
            fullName: "Forgot User",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            emailVerified: true,
            passwordHash: "$2b$12$existinghash",
        };
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(activeUser),
        } as never);
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({ matchedCount: 1 } as never);

        const notifDoc = {
            _id: "n_fp",
            id: "n_fp",
            recipient: "fp@example.com",
            recipientId: "cust_fp",
            recipientName: "Forgot User",
            template: "PASSWORD_RESET",
            subject: "NEXORA — Reset Your Password",
            bodyText: "Reset",
            bodyHtml: "<p>Reset</p>",
            status: "pending",
            attempts: 0,
            metadata: { linkNonce: "nonce-123" },
            createdAt: new Date(),
        };
        vi.spyOn(EmailNotificationModel, "findOneAndUpdate")
            .mockReturnValueOnce({ orFail: vi.fn().mockResolvedValue(notifDoc) } as never)
            .mockResolvedValueOnce({ ...notifDoc, attempts: 1 } as never);
        vi.spyOn(EmailNotificationModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        await requestPasswordLink({ body: { email: "fp@example.com" } } as never, res as never);

        expect(sendMailMock).toHaveBeenCalledTimes(1);
        expect(sendMailMock.mock.calls[0][0].subject).toBe("NEXORA — Reset Your Password");
        expect(sendMailMock.mock.calls[0][0].text).toContain("/reset-password#token=");
    });
});
