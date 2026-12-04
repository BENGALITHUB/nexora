import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { UserModel } from "../users/user.model.js";
import { SavedAddressModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { AuthSessionModel } from "./authSession.model.js";
import * as rateLimitService from "./rateLimit.service.js";
import { AuditLogModel } from "../admin/audit.model.js";
import * as otpRepo from "./otp.repository.js";
import * as emailService from "../../services/email/email.service.js";
import { renderRegistrationApprovalEmail } from "../../services/email/registrationEmailTemplate.js";
import { registerCustomer, registerProvider } from "./registration.controller.js";
import { loginWithPassword } from "./auth.controller.js";
import {
    executeCustomerMigration,
    getCustomerMigrationReport,
    listRegistrations,
    updateAccountStatus,
} from "../admin/adminRegistration.controller.js";
import { hashPassword } from "../../utils/passwords.js";

function makeRes() {
    const res: any = {
        statusCode: 200,
        body: null,
        cookies: {} as Record<string, unknown>,
        status(code: number) {
            this.statusCode = code;
            return this;
        },
        json(payload: unknown) {
            this.body = payload;
            return this;
        },
        cookie(name: string, val: unknown) {
            this.cookies[name] = val;
            return this;
        },
    };
    return res;
}

describe("Automatic Customer Account Activation", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(SavedAddressModel, "create").mockResolvedValue({} as never);
        vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);
        vi.spyOn(rateLimitService, "consumeSharedRateLimit").mockResolvedValue();
        vi.spyOn(AuthSessionModel, "create").mockResolvedValue({} as never);
        vi.spyOn(AuthSessionModel, "updateMany").mockResolvedValue({ modifiedCount: 1 } as never);
    });

    it("auto-activates verified customer registration, enforces role='customer', and sends ready email", async () => {
        vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(otpRepo, "claimRegistrationChallenge").mockResolvedValue(true);

        let createdPayload: any = null;
        const fakeUser: any = {
            _id: new Types.ObjectId("507f1f77bcf86cd799439021"),
            id: "507f1f77bcf86cd799439021",
            email: "ananya@example.com",
            normalizedEmail: "ananya@example.com",
            fullName: "Ananya Roy",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            activationSource: "automatic",
            activatedAt: new Date(),
            approvedAt: new Date(),
            emailVerified: true,
            phoneVerified: false,
            mustChangePassword: true,
        };
        vi.spyOn(UserModel, "create").mockImplementation((async (doc: any) => {
            createdPayload = doc;
            return fakeUser;
        }) as never);
        const activationSpy = vi
            .spyOn(emailService, "sendAccountActivation")
            .mockResolvedValue(true);

        const req: any = {
            body: {
                role: "admin", // Role escalation attempt must be ignored
                fullName: "Ananya Roy",
                mobile: "9876543210",
                email: "ananya@example.com",
                challengeId: "11111111-1111-4111-8111-111111111111",
                state: "West Bengal",
                district: "Cooch Behar",
                city: "Dinhata",
                pinCode: "736135",
                address: "Ward 4, Dinhata",
                termsAccepted: true,
                privacyAcknowledged: true,
            },
            files: {},
        };
        const res = makeRes();

        await registerCustomer(req, res);

        expect(res.statusCode).toBe(201);
        expect(createdPayload.role).toBe("customer");
        expect(createdPayload.status).toBe("active");
        expect(createdPayload.accountStatus).toBe("active");
        expect(createdPayload.approvalStatus).toBe("approved");
        expect(createdPayload.activationSource).toBe("automatic");
        expect(createdPayload.approvedBy).toBeUndefined();
        expect(createdPayload.emailVerified).toBe(true);
        expect(activationSpy).toHaveBeenCalledWith(fakeUser);
        expect(res.body.data.activated).toBe(true);
        expect(res.body.data.emailSent).toBe(true);
    });

    it("renders 'NEXORA — Your Account Is Ready' without 'Awaiting Admin Approval' for auto-activated customers", () => {
        const email = renderRegistrationApprovalEmail({
            fullName: "Ananya Roy",
            role: "customer",
            autoActivated: true,
            loginEmail: "ananya@example.com",
            temporaryPassword: "TempPassword!1234",
        });

        expect(email.subject).toBe("NEXORA — Your Account Is Ready");
        expect(email.text).not.toContain("Awaiting Admin Approval");
        expect(email.html).not.toContain("Awaiting Admin Approval");
        expect(email.text).toContain("ananya@example.com");
        expect(email.text).toContain("TempPassword!1234");
    });

    it("handles SMTP delivery failure gracefully without rolling back active customer account", async () => {
        vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(otpRepo, "claimRegistrationChallenge").mockResolvedValue(true);
        vi.spyOn(UserModel, "create").mockResolvedValue({
            _id: new Types.ObjectId(),
            id: "507f1f77bcf86cd799439022",
            email: "smtpfail@example.com",
            fullName: "SMTP Fail",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            activationSource: "automatic",
            emailVerified: true,
            phoneVerified: false,
        } as never);
        vi.spyOn(emailService, "sendAccountActivation").mockResolvedValue(false);

        const req: any = {
            body: {
                fullName: "SMTP Fail",
                mobile: "9876543211",
                email: "smtpfail@example.com",
                challengeId: "22222222-2222-4222-8222-222222222222",
                state: "West Bengal",
                district: "Cooch Behar",
                city: "Dinhata",
                pinCode: "736135",
                address: "Ward 2, Dinhata",
                termsAccepted: true,
                privacyAcknowledged: true,
            },
            files: {},
        };
        const res = makeRes();

        await registerCustomer(req, res);

        expect(res.statusCode).toBe(201);
        expect(res.body.data.activated).toBe(true);
        expect(res.body.data.emailSent).toBe(false);
    });

    it("rejects duplicate registration and unverified email registration", async () => {
        vi.spyOn(UserModel, "exists").mockResolvedValueOnce({ _id: "1" } as never);
        await expect(
            registerCustomer(
                {
                    body: {
                        fullName: "Dup User",
                        mobile: "9876543210",
                        email: "dup@example.com",
                        challengeId: "33333333-3333-4333-8333-333333333333",
                        state: "West Bengal",
                        district: "Cooch Behar",
                        city: "Dinhata",
                        pinCode: "736135",
<<<<<<< HEAD
                        address: "Ward 1, Dinhata",
=======
                        address: "Ward 4, Dinhata",
>>>>>>> siraj
                        termsAccepted: true,
                        privacyAcknowledged: true,
                    },
                } as any,
                makeRes()
            )
        ).rejects.toMatchObject({ code: "DUPLICATE_ACCOUNT", statusCode: 409 });

        vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(otpRepo, "claimRegistrationChallenge").mockResolvedValue(false);
        await expect(
            registerCustomer(
                {
                    body: {
                        fullName: "Unverified User",
                        mobile: "9876543219",
                        email: "unver@example.com",
                        challengeId: "44444444-4444-4444-8444-444444444444",
                        state: "West Bengal",
                        district: "Cooch Behar",
                        city: "Dinhata",
                        pinCode: "736135",
<<<<<<< HEAD
                        address: "Ward 1, Dinhata",
=======
                        address: "Ward 4, Dinhata",
>>>>>>> siraj
                        termsAccepted: true,
                        privacyAcknowledged: true,
                    },
                } as any,
                makeRes()
            )
        ).rejects.toMatchObject({
            code: "REGISTRATION_VERIFICATION_REQUIRED",
            statusCode: 409,
        });
    });

    it("allows active verified customer login with mustChangePassword flag and blocks suspended login", async () => {
        const passwordHash = await hashPassword("TempPass!1234567");
        const activeCustomer: any = {
            _id: new Types.ObjectId("507f1f77bcf86cd799439030"),
            id: "507f1f77bcf86cd799439030",
            email: "cust@example.com",
            fullName: "Active Cust",
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            emailVerified: true,
            mustChangePassword: true,
            passwordHash,
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(activeCustomer),
        } as never);

        const loginRes = makeRes();
        await loginWithPassword(
            {
                body: {
                    email: "cust@example.com",
                    password: "TempPass!1234567",
                    role: "customer",
                },
                headers: {},
                socket: { remoteAddress: "127.0.0.1" },
                get: () => "vitest",
            } as any,
            loginRes
        );
        expect(loginRes.statusCode).toBe(200);
        expect(loginRes.body.data.mustChangePassword).toBe(true);

        // Suspended customer must be blocked
        activeCustomer.status = "suspended";
        activeCustomer.accountStatus = "suspended";
        await expect(
            loginWithPassword(
                {
                    body: {
                        email: "cust@example.com",
                        password: "TempPass!1234567",
                        role: "customer",
                    },
                    headers: {},
                    socket: { remoteAddress: "127.0.0.1" },
                    get: () => "vitest",
                } as any,
                makeRes()
            )
        ).rejects.toMatchObject({ code: "ACCOUNT_SUSPENDED", statusCode: 403 });
    });

    it("preserves pending approval for Service Provider registration", async () => {
        vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(otpRepo, "claimRegistrationChallenge").mockResolvedValue(true);
        let providerPayload: any = null;
        vi.spyOn(UserModel, "create").mockImplementation((async (doc: any) => {
            providerPayload = doc;
            return {
                _id: new Types.ObjectId(),
                id: "507f1f77bcf86cd799439040",
                ...doc,
            };
        }) as never);
        vi.spyOn(emailService, "queueAccountEmail").mockResolvedValue(true);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);

        const req: any = {
            body: {
                fullName: "Rahul Electrician",
                mobile: "9876543222",
                email: "rahul@example.com",
                challengeId: "55555555-5555-4555-8555-555555555555",
                state: "West Bengal",
                district: "Cooch Behar",
                city: "Dinhata",
                pinCode: "736135",
                address: "Station Road, Ward 1",
                mainCategory: "Electrician",
                additionalCategories: [],
                skills: ["Wiring"],
                yearsExperience: 5,
                serviceArea: "Dinhata",
                workingStart: "09:00",
                workingEnd: "18:00",
                expectedCharges: 350,
                availability: "available",
                identityDocumentType: "Aadhaar Card",
                panNumber: "ABCDE1234F",
                bankAccountName: "Rahul Electrician",
                bankAccountNumber: "123456789012",
                bankIfsc: "SBIN0001234",
                termsAccepted: true,
                privacyAcknowledged: true,
                kycConsent: true,
            },
            files: {
                profilePhoto: [{ buffer: Buffer.from("img") }],
                identityDocument: [{ buffer: Buffer.from("doc") }],
            },
        };
        const res = makeRes();
        await registerProvider(req, res);

        expect(res.statusCode).toBe(201);
        expect(providerPayload.status).toBe("pending");
        expect(providerPayload.approvalStatus).toBe("pending");
        expect(providerPayload.providerProfile.kycStatus).toBe("pending");
    });

    it("supports Admin Customers directory listing, suspension, and safe migration", async () => {
        vi.spyOn(UserModel, "countDocuments").mockResolvedValue(1 as never);
        vi.spyOn(UserModel, "find").mockReturnValue({
            sort: () => ({
                skip: () => ({
                    limit: () => ({
                        select: () => ({
                            populate: () => ({
                                populate: () => ({
                                    lean: async () => [
                                        {
                                            _id: new Types.ObjectId("507f1f77bcf86cd799439050"),
                                            fullName: "Auto Cust",
                                            email: "auto@example.com",
                                            mobile: "9876543233",
                                            role: "customer",
                                            status: "active",
                                            approvalStatus: "approved",
                                            activationSource: "automatic",
                                            emailVerified: true,
                                            createdAt: new Date(),
                                        },
                                    ],
                                }),
                            }),
                        }),
                    }),
                }),
            }),
        } as never);

        const listRes = makeRes();
        await listRegistrations(
            { query: { role: "customer" }, auth: { user: { id: "a1", email: "a@n.in", role: "admin" } } } as any,
            listRes
        );
        expect(listRes.body.data.items[0].activationSource).toBe("automatic");

        // Suspend customer & revoke sessions
        const targetId = new Types.ObjectId("507f1f77bcf86cd799439050");
        vi.spyOn(UserModel, "findOne").mockResolvedValue({
            _id: targetId,
            id: String(targetId),
            fullName: "Auto Cust",
            role: "customer",
            status: "active",
        } as never);
        vi.spyOn(UserModel, "findByIdAndUpdate").mockResolvedValue({
            status: "suspended",
            accountStatus: "suspended",
        } as never);
        const suspRes = makeRes();
        await updateAccountStatus(
            {
                params: { id: String(targetId) },
                body: { action: "suspend", reason: "Suspicious activity review" },
                auth: { user: { id: "a1", email: "a@n.in", role: "admin" } },
                get: () => "vitest",
            } as any,
            suspRes
        );
        expect(suspRes.statusCode).toBe(200);
        expect(suspRes.body.data.status).toBe("suspended");

        // Migration dry-run and explicit confirmation check
        const repRes = makeRes();
        await getCustomerMigrationReport(
            { auth: { user: { id: "a1", email: "a@n.in", role: "admin" } } } as any,
            repRes
        );
        expect(repRes.body.data.dryRun).toBe(true);

        await expect(
            executeCustomerMigration(
                {
                    body: { confirmBulkMigration: false, reason: "Test run" },
                    auth: { user: { id: "a1", email: "a@n.in", role: "admin" } },
                } as any,
                makeRes()
            )
        ).rejects.toMatchObject({ code: "MIGRATION_CONFIRMATION_REQUIRED", statusCode: 400 });

        const updateManySpy = vi
            .spyOn(UserModel, "updateMany")
            .mockResolvedValue({ matchedCount: 2, modifiedCount: 2 } as never);
        const migRes = makeRes();
        await executeCustomerMigration(
            {
                body: {
                    confirmBulkMigration: true,
                    reason: "Approved legacy verified customer migration",
                },
                auth: { user: { id: "a1", email: "a@n.in", role: "admin" } },
                get: () => "vitest",
            } as any,
            migRes
        );
        expect(migRes.statusCode).toBe(200);
        expect(updateManySpy).toHaveBeenCalledWith(
            expect.objectContaining({
                role: "customer",
                emailVerified: true,
                status: { $nin: ["suspended", "rejected"] },
            }),
            expect.objectContaining({
                $set: expect.objectContaining({ activationSource: "migration" }),
            })
        );
    });
});
