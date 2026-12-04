import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateAdminPlatformPreferences } from "./adminManagement.controller.js";
import * as preferencesModule from "./platformPreferences.model.js";
import * as auditModule from "./adminAuditLog.model.js";
import { getRegistrationLegalPolicies } from "../auth/registration.controller.js";

describe("Admin & Registration Legal Policies", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("saves customer and provider Terms & Conditions point-by-point without overwriting Privacy Policy", async () => {
        const fakePrefs: any = {
            _id: "prefs_1",
            matching: { primaryRadiusKm: 5 },
            commission: { standardCommissionPercent: 10 },
            cancellation: {},
            locations: { supportedDistricts: [{ active: true }] },
            notifications: {},
            legalPolicies: {
                customer: {
                    termsAndConditions: ["Old customer term"],
                    privacyPolicy: ["Existing customer privacy 1", "Existing customer privacy 2"],
                },
                provider: {
                    termsAndConditions: ["Old provider term"],
                    privacyPolicy: ["Existing provider privacy 1"],
                },
            },
            save: vi.fn().mockResolvedValue(undefined),
            markModified: vi.fn(),
        };

        vi.spyOn(preferencesModule, "getPlatformPreferences").mockResolvedValue(fakePrefs);
        vi.spyOn(auditModule, "recordAuditLog").mockResolvedValue(undefined as never);

        const req = {
            auth: {
                user: {
                    id: "admin_1",
                    fullName: "Super Admin",
                    email: "admin@nexora.test",
                    role: "admin",
                },
            },
            body: {
                legalPolicies: {
                    customer: {
                        termsAndConditions: [
                            "Customer rule 1",
                            "Customer rule 2",
                            "Customer rule 3",
                        ],
                    },
                    provider: {
                        termsAndConditions: [
                            "Provider rule 1",
                            "Provider rule 2",
                        ],
                    },
                },
            },
            ip: "127.0.0.1",
        };
        const res = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn().mockReturnThis(),
        };

        await updateAdminPlatformPreferences(req as never, res as never);

        expect(fakePrefs.save).toHaveBeenCalledOnce();
        expect(fakePrefs.legalPolicies.customer.termsAndConditions).toEqual([
            "Customer rule 1",
            "Customer rule 2",
            "Customer rule 3",
        ]);
        expect(fakePrefs.legalPolicies.customer.privacyPolicy).toEqual([
            "Existing customer privacy 1",
            "Existing customer privacy 2",
        ]);
        expect(fakePrefs.legalPolicies.provider.termsAndConditions).toEqual([
            "Provider rule 1",
            "Provider rule 2",
        ]);
        expect(fakePrefs.legalPolicies.provider.privacyPolicy).toEqual([
            "Existing provider privacy 1",
        ]);
        expect(res.status).toHaveBeenCalledWith(200);
    });

    it("returns separate customer and provider legal policies for registration", async () => {
        const fakePrefs: any = {
            legalPolicies: {
                customer: {
                    termsAndConditions: ["C-T1", "C-T2", "C-T3"],
                    privacyPolicy: ["C-P1", "C-P2"],
                    updatedAt: new Date("2026-12-01T00:00:00Z"),
                },
                provider: {
                    termsAndConditions: ["P-T1", "P-T2"],
                    privacyPolicy: ["P-P1", "P-P2", "P-P3"],
                    updatedAt: new Date("2026-12-02T00:00:00Z"),
                },
            },
        };

        vi.spyOn(preferencesModule, "getPlatformPreferences").mockResolvedValue(fakePrefs);

        const res = {
            status: vi.fn().mockReturnThis(),
            json: vi.fn().mockReturnThis(),
        };

        await getRegistrationLegalPolicies({} as never, res as never);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: {
                customer: {
                    termsAndConditions: ["C-T1", "C-T2", "C-T3"],
                    privacyPolicy: ["C-P1", "C-P2"],
                    updatedAt: new Date("2026-12-01T00:00:00Z"),
                },
                provider: {
                    termsAndConditions: ["P-T1", "P-T2"],
                    privacyPolicy: ["P-P1", "P-P2", "P-P3"],
                    updatedAt: new Date("2026-12-02T00:00:00Z"),
                },
            },
        });
    });
});
