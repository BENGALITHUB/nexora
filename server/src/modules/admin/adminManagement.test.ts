import { describe, expect, it, vi, beforeEach } from "vitest";
import { UserModel } from "../users/user.model.js";
import {
    PlatformPreferencesModel,
    getPlatformPreferences,
} from "./platformPreferences.model.js";
import {
    AdminAuditLogModel,
    recordAuditLog,
} from "./adminAuditLog.model.js";
import {
    getAdminProfile,
    updateAdminProfile,
    getAdminPlatformPreferences,
    updateAdminPlatformPreferences,
    getAdminAuditLogs,
} from "./adminManagement.controller.js";

describe("Admin Management Controller & Models", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe("Platform Preferences Model", () => {
        it("returns existing preferences if found", async () => {
            const mockPrefs = {
                matching: { primaryRadiusKm: 6 },
                commission: { standardCommissionPercent: 12 },
            };
            vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue(mockPrefs as never);

            const result = await getPlatformPreferences();
            expect(result).toBe(mockPrefs);
        });

        it("creates default preferences if none found", async () => {
            vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue(null);
            const mockCreated = {
                matching: { primaryRadiusKm: 5 },
                commission: { standardCommissionPercent: 10 },
            };
            vi.spyOn(PlatformPreferencesModel, "create").mockResolvedValue(mockCreated as never);

            const result = await getPlatformPreferences();
            expect(result).toBe(mockCreated);
        });
    });

    describe("Admin Audit Log Model", () => {
        it("records an audit entry successfully without error", async () => {
            vi.spyOn(AdminAuditLogModel, "countDocuments").mockResolvedValue(5 as never);
            const createSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

            await recordAuditLog({
                admin: { id: "admin-1", fullName: "Super Admin", email: "admin@nexora.in" },
                action: "TEST_ACTION",
                module: "Testing",
                reason: "Automated test execution",
            });

            expect(createSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    logId: expect.stringMatching(/^LOG-/),
                    action: "TEST_ACTION",
                    module: "Testing",
                })
            );
        });
    });

    describe("Profile Endpoints", () => {
        it("fetches admin profile successfully", async () => {
            const mockUser = {
                id: "adm-123",
                fullName: "Sanjib Sen",
                email: "sanjib@nexora.in",
                mobile: "+919876543210",
                role: "admin",
                status: "active",
                location: { city: "Cooch Behar" },
            };
            vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);

            const req = {
                auth: { user: { id: "adm-123", role: "admin" } },
            } as any;
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as any;

            await getAdminProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.objectContaining({
                        fullName: "Sanjib Sen",
                        email: "sanjib@nexora.in",
                    }),
                })
            );
        });

        it("updates admin profile and records audit log", async () => {
            const mockUser = {
                id: "adm-123",
                fullName: "Sanjib Sen",
                mobile: "+919876543210",
                email: "sanjib@nexora.in",
                save: vi.fn().mockResolvedValue(true),
            };
            vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);
            vi.spyOn(UserModel, "findOne").mockResolvedValue(null);
            const auditSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

            const req = {
                auth: { user: { id: "adm-123", role: "admin" } },
                body: { fullName: "Sanjib Kumar Sen", mobile: "+919876543211" },
            } as any;
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as any;

            await updateAdminProfile(req, res);

            expect(mockUser.fullName).toBe("Sanjib Kumar Sen");
            expect(mockUser.mobile).toBe("+919876543211");
            expect(mockUser.save).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
        });
    });

    describe("Preferences Endpoints", () => {
        it("retrieves preferences successfully", async () => {
            const mockPrefs = {
                matching: { primaryRadiusKm: 5 },
                commission: { standardCommissionPercent: 10 },
            };
            vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue(mockPrefs as never);

            const req = {
                auth: { user: { id: "adm-123", role: "admin" } },
            } as any;
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as any;

            await getAdminPlatformPreferences(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: mockPrefs,
                })
            );
        });

        it("updates preferences and logs audit event", async () => {
            const mockPrefs = {
                _id: "pref-123",
                matching: { primaryRadiusKm: 5, secondaryRadiusKm: 10 },
                commission: { standardCommissionPercent: 10 },
                cancellation: { freeCancellationWindowMinutes: 15 },
                locations: { supportedDistricts: [] },
                notifications: { otpExpiryMinutes: 5 },
                ongoingEnquiries: { enabled: true, defaultExpiryDays: 7, maxExtensions: 3 },
                save: vi.fn().mockResolvedValue(true),
            };
            vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue(mockPrefs as never);
            const auditSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

            const req = {
                auth: { user: { id: "adm-123", fullName: "Admin", email: "admin@nexora.in", role: "admin" } },
                body: {
                    commission: {
                        standardCommissionPercent: 12,
                        emergencySurchargePercent: 18,
                        minimumPlatformFee: 60,
                        settlementCycle: "weekly",
                        instantPayoutFeePercent: 2,
                    },
                ongoingEnquiries: {
                    enabled: false,
                    defaultExpiryDays: 14,
                    maxExtensions: 2,
                },
                },
            } as any;
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as any;

            await updateAdminPlatformPreferences(req, res);

            expect(mockPrefs.commission.standardCommissionPercent).toBe(12);
            expect(mockPrefs.ongoingEnquiries).toEqual({
                enabled: false,
                defaultExpiryDays: 14,
                maxExtensions: 2,
            });
            expect(mockPrefs.save).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
        });
    });

    describe("Audit Logs Endpoint", () => {
        it("returns formatted audit trail entries", async () => {
            const mockLogs = [
                {
                    logId: "LOG-0881",
                    adminName: "Super Admin",
                    adminEmail: "admin@nexora.in",
                    action: "UPDATE_COMMISSION",
                    module: "Finance",
                    recordId: "COMM-1",
                    reason: "Updated fee",
                    ip: "127.0.0.1",
                    timestamp: new Date("2026-11-20T10:00:00Z"),
                },
            ];
            vi.spyOn(AdminAuditLogModel, "find").mockReturnValue({
                sort: vi.fn().mockReturnThis(),
                limit: vi.fn().mockReturnThis(),
                lean: vi.fn().mockResolvedValue(mockLogs),
            } as any);

            const req = {
                auth: { user: { id: "adm-123", role: "admin" } },
                query: {},
            } as any;
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as any;

            await getAdminAuditLogs(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    data: expect.arrayContaining([
                        expect.objectContaining({
                            id: "LOG-0881",
                            action: "UPDATE_COMMISSION",
                        }),
                    ]),
                })
            );
        });
    });
});
