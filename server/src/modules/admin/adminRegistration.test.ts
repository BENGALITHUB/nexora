import { describe, expect, it, vi, beforeEach } from "vitest";
import { UserModel } from "../users/user.model.js";
import { AuthSessionModel } from "../auth/authSession.model.js";
import { AuditLogModel } from "./audit.model.js";
import { EmailNotificationModel } from "./emailNotification.model.js";
import * as emailService from "../../services/email/email.service.js";
import {
    getRegistrationStats,
    listRegistrations,
    reviewRegistration,
    approveRegistration,
    rejectRegistration,
    decideProviderKyc,
} from "./adminRegistration.controller.js";

describe("Admin Registration Approval, Rejection & Decision Workflows", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    const mockAdminReq = (extra: Record<string, unknown> = {}) => ({
        auth: {
            user: {
                id: "admin_user_001",
                email: "admin@nexora.in",
                role: "admin",
            },
        },
        params: {},
        query: {},
        body: {},
        ip: "127.0.0.1",
        get: () => "TestAgent",
        ...extra,
    });

    describe("1. Registration Statistics (GET /stats)", () => {
        it("aggregates live real customer and provider metrics", async () => {
            vi.spyOn(UserModel, "aggregate")
                .mockResolvedValueOnce([
                    { _id: "pending", count: 5 },
                    { _id: "approved", count: 20 },
                    { _id: "rejected", count: 2 },
                ] as never)
                .mockResolvedValueOnce([
                    { _id: { approvalStatus: "pending", kycStatus: "pending" }, count: 8 },
                    { _id: { approvalStatus: "approved", kycStatus: "verified" }, count: 15 },
                ] as never);

            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await getRegistrationStats(mockAdminReq() as never, res as never);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        customer: expect.objectContaining({
                            total: 27,
                            pending: 5,
                            approved: 20,
                            rejected: 2,
                        }),
                        provider: expect.objectContaining({
                            total: 23,
                            pending: 8,
                            approved: 15,
                            kycPending: 8,
                            kycVerified: 15,
                        }),
                        overall: expect.objectContaining({
                            totalRegistrations: 50,
                            pendingApprovals: 13,
                        }),
                    }),
                })
            );
        });
    });

    describe("2. Security and Privilege Checks", () => {
        it("rejects non-admin users attempting to approve registrations", async () => {
            const nonAdminReq = {
                auth: {
                    user: { id: "cust_123", email: "cust@nexora.in", role: "customer" },
                },
                params: { id: "target_cust" },
                body: {},
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(
                approveRegistration(nonAdminReq as never, res as never)
            ).rejects.toMatchObject({
                statusCode: 403,
                code: "FORBIDDEN",
            });
        });
    });

    describe("3. Application Review & Under Review State", () => {
        it("allows admin to mark a pending application as under review", async () => {
            vi.spyOn(UserModel, "findOneAndUpdate").mockResolvedValue({
                id: "target_cust",
                _id: "target_cust",
                fullName: "Aarav Sharma",
                approvalStatus: "under_review",
                role: "customer",
            } as never);

            const auditSpy = vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);

            const req = mockAdminReq({
                params: { id: "target_cust" },
                body: { remarks: "Checking proof of address" },
            });
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await reviewRegistration(req as never, res as never);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        id: "target_cust",
                        approvalStatus: "under_review",
                    }),
                })
            );
            expect(auditSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: "REVIEW_REGISTRATION",
                    adminEmail: "admin@nexora.in",
                })
            );
        });
    });

    describe("4. Approval Decision & Transactional Email Outbox", () => {
        it("approves customer registration, updates status to active, and queues approval email", async () => {
            const mockUser = {
                id: "cust_999",
                _id: "cust_999",
                fullName: "Rohan Sen",
                email: "rohan@example.com",
                role: "customer",
                approvalStatus: "pending",
                status: "pending",
            };

            vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);
            vi.spyOn(UserModel, "findOneAndUpdate").mockResolvedValue({
                ...mockUser,
                status: "active",
                accountStatus: "active",
                emailVerified: true,
                approvalStatus: "approved",
                approvedBy: "admin_user_001",
                approvedAt: new Date(),
            } as never);

            const emailSpy = vi
                .spyOn(emailService, "sendAccountActivation")
                .mockResolvedValue(true);

            const auditSpy = vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);

            const req = mockAdminReq({
                params: { id: "cust_999" },
                body: { remarks: "All credentials verified." },
            });
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await approveRegistration(req as never, res as never);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        approvalStatus: "approved",
                        emailQueued: true,
                        emailSent: true,
                    }),
                })
            );
            expect(emailSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: "rohan@example.com",
                    approvalStatus: "approved",
                    role: "customer",
                })
            );
            expect(auditSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: "APPROVE_REGISTRATION",
                })
            );
        });

        it("preserves admin approval decision even if email delivery encounters transient SMTP failure", async () => {
            const mockUser = {
                id: "cust_999",
                _id: "cust_999",
                fullName: "Rohan Sen",
                email: "rohan@example.com",
                role: "customer",
                approvalStatus: "pending",
                status: "pending",
            };

            vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);
            vi.spyOn(UserModel, "findOneAndUpdate").mockResolvedValue({
                ...mockUser,
                status: "active",
                approvalStatus: "approved",
            } as never);

            vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);

            // Simulating SMTP timeout
            vi.spyOn(emailService, "queueAndDispatchRegistrationEmail").mockResolvedValue({
                notification: { id: "notif_failed" } as never,
                sent: false,
            });

            const req = mockAdminReq({ params: { id: "cust_999" } });
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await approveRegistration(req as never, res as never);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        approvalStatus: "approved",
                        emailQueued: true,
                        emailSent: false,
                    }),
                })
            );
        });

        it("blocks provider live dispatch availability when approved without KYC verification", async () => {
            const mockProvider = {
                id: "prov_111",
                _id: "prov_111",
                fullName: "Kalyan Ghosh",
                email: "kalyan@example.com",
                role: "provider",
                approvalStatus: "pending",
                providerProfile: {
                    kycStatus: "pending", // KYC is NOT verified yet
                    isAvailable: false,
                },
            };

            vi.spyOn(UserModel, "findById").mockResolvedValue(mockProvider as never);

            let updateArgs: any = null;
            vi.spyOn(UserModel, "findOneAndUpdate").mockImplementation((_filter: any, update: any) => {
                updateArgs = update;
                return Promise.resolve({
                    ...mockProvider,
                    approvalStatus: "approved",
                    providerProfile: {
                        ...mockProvider.providerProfile,
                        isAvailable: false, // remains false
                    },
                }) as never;
            });

            vi.spyOn(emailService, "queueAndDispatchRegistrationEmail").mockResolvedValue({
                notification: {} as never,
                sent: true,
            });
            vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);

            const req = mockAdminReq({ params: { id: "prov_111" } });
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await approveRegistration(req as never, res as never);

            expect(updateArgs["providerProfile.isAvailable"]).toBe(false);
        });
    });

    describe("5. Rejection Decision & Session Revocation", () => {
        it("rejects registration with mandatory reason, revokes active sessions, and queues rejection email", async () => {
            const mockUser = {
                id: "cust_888",
                _id: "cust_888",
                fullName: "Aniket Paul",
                email: "aniket@example.com",
                role: "customer",
                approvalStatus: "pending",
            };

            vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);
            vi.spyOn(UserModel, "findByIdAndUpdate").mockResolvedValue({
                ...mockUser,
                approvalStatus: "rejected",
                status: "rejected",
                rejectionReason: "Incomplete address verification documents.",
            } as never);

            const sessionRevokeSpy = vi
                .spyOn(AuthSessionModel, "updateMany")
                .mockResolvedValue({ modifiedCount: 2 } as never);

            const emailSpy = vi
                .spyOn(emailService, "queueAndDispatchRegistrationEmail")
                .mockResolvedValue({
                    notification: {} as never,
                    sent: true,
                });

            vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);

            const req = mockAdminReq({
                params: { id: "cust_888" },
                body: { reason: "Incomplete address verification documents." },
            });
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await rejectRegistration(req as never, res as never);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        approvalStatus: "rejected",
                        rejectionReason: "Incomplete address verification documents.",
                    }),
                })
            );
            expect(sessionRevokeSpy).toHaveBeenCalledWith(
                expect.objectContaining({ userId: "cust_888" }),
                expect.any(Object)
            );
            expect(emailSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    recipient: "aniket@example.com",
                    decision: "rejected",
                    reason: "Incomplete address verification documents.",
                })
            );
        });
    });

});
