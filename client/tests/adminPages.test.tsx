// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
    getAdminProfile,
    updateAdminProfile,
    getPlatformPreferences,
    updatePlatformPreferences,
    getAdminAuditLogs,
} from "../src/features/admin/adminManagementApi";
import { AdminSidebar } from "../src/components/admin/AdminSidebar";
import { AdminProvider } from "../src/context/AdminContext";

describe("Admin Management API & Client Integrations", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("fetches admin profile successfully", async () => {
        const mockProfile = {
            id: "adm-1",
            fullName: "NEXORA Admin",
            email: "bengalithub@gmail.com",
            role: "admin",
            status: "active",
        };

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                success: true,
                data: mockProfile,
            }),
        } as Response);

        const data = await getAdminProfile();
        expect(data.email).toBe("bengalithub@gmail.com");
        expect(data.role).toBe("admin");
        expect(globalThis.fetch).toHaveBeenCalledWith(
            expect.stringContaining("/admin/profile"),
            expect.objectContaining({ credentials: "include" })
        );
    });

    it("updates admin profile details", async () => {
        const updated = {
            id: "adm-1",
            fullName: "Updated Admin Name",
            email: "bengalithub@gmail.com",
            mobile: "+919876543210",
        };

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                success: true,
                data: updated,
            }),
        } as Response);

        const data = await updateAdminProfile({
            fullName: "Updated Admin Name",
        });
        expect(data.fullName).toBe("Updated Admin Name");
        expect(globalThis.fetch).toHaveBeenCalledWith(
            expect.stringContaining("/admin/profile"),
            expect.objectContaining({
                method: "PATCH",
                body: JSON.stringify({ fullName: "Updated Admin Name" }),
            })
        );
    });

    it("fetches platform preferences", async () => {
        const mockPrefs = {
            matching: { primaryRadiusKm: 5, secondaryRadiusKm: 10 },
            commission: { standardCommissionPercent: 10 },
            cancellation: { freeCancellationWindowMinutes: 15 },
            locations: { supportedDistricts: [] },
            notifications: { otpExpiryMinutes: 5 },
        };

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                success: true,
                data: mockPrefs,
            }),
        } as Response);

        const data = await getPlatformPreferences();
        expect(data.commission.standardCommissionPercent).toBe(10);
        expect(data.matching.primaryRadiusKm).toBe(5);
    });

    it("saves updated platform preferences and audit logs", async () => {
        const updatePayload = {
            commission: {
                standardCommissionPercent: 12,
                emergencySurchargePercent: 18,
                minimumPlatformFee: 60,
                settlementCycle: "weekly" as const,
                instantPayoutFeePercent: 2,
            },
        };

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                success: true,
                data: { ...updatePayload },
            }),
        } as Response);

        const data = await updatePlatformPreferences(updatePayload);
        expect(data.commission.standardCommissionPercent).toBe(12);
        expect(globalThis.fetch).toHaveBeenCalledWith(
            expect.stringContaining("/admin/preferences"),
            expect.objectContaining({
                method: "PUT",
            })
        );
    });

    it("fetches live administrative audit logs", async () => {
        const mockLogs = [
            {
                id: "LOG-0881",
                timestamp: "20 Nov 2026 11:42:10",
                admin: "Super Admin",
                action: "UPDATE_PLATFORM_PREFERENCES",
                module: "Platform Preferences",
                recordId: "SYSTEM",
                reason: "Updated fee",
                ip: "127.0.0.1",
            },
        ];

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                success: true,
                data: mockLogs,
            }),
        } as Response);

        const data = await getAdminAuditLogs(50);
        expect(data.length).toBe(1);
        expect(data[0].id).toBe("LOG-0881");
        expect(data[0].action).toBe("UPDATE_PLATFORM_PREFERENCES");
    });

    it("renders AdminSidebar with dynamic admin profile data", () => {
        const dynamicAdmin = {
            id: "adm-99",
            fullName: "Monidip Mukherjee",
            email: "bengalithub@gmail.com",
            mobile: "+919876543210",
            role: "admin" as const,
            status: "active",
            accountStatus: "active",
            emailVerified: true,
            phoneVerified: true,
            location: { city: "Cooch Behar" },
        };

        render(
            <MemoryRouter>
                <AdminProvider initialAdmin={dynamicAdmin as any}>
                    <AdminSidebar
                        isCollapsed={false}
                        isMobileOpen={false}
                        onToggleCollapse={() => {}}
                        onCloseMobile={() => {}}
                        onSignOut={() => {}}
                    />
                </AdminProvider>
            </MemoryRouter>
        );

        // Verify dynamic admin name and initials
        expect(screen.getByText("Monidip Mukherjee")).toBeInTheDocument();
        expect(screen.getByText("MM")).toBeInTheDocument();
        expect(screen.getByText("Super Admin (HQ)")).toBeInTheDocument();

        // Verify hardcoded old name is not present
        expect(screen.queryByText("Sanjib Sen")).not.toBeInTheDocument();
    });

    it("renders AdminSidebar with admin avatar image when provided", () => {
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue({
                ok: true,
                json: async () => ({
                    success: true,
                    data: {
                        customers: 0,
                        providers: 0,
                        kycPending: 0,
                        liveServiceRequests: 0,
                        pendingManpower: 0,
                        openComplaints: 0,
                    },
                }),
            })
        );

        const adminWithPhoto = {
            id: "adm-100",
            fullName: "Monidip Mukherjee",
            email: "bengalithub@gmail.com",
            mobile: "+919876543210",
            role: "admin" as const,
            status: "active",
            accountStatus: "active",
            emailVerified: true,
            phoneVerified: true,
            profilePhoto: {
                secureUrl: "https://example.com/avatar.jpg",
            },
            location: {},
        };

        render(
            <MemoryRouter>
                <AdminProvider initialAdmin={adminWithPhoto as any}>
                    <AdminSidebar
                        isCollapsed={false}
                        isMobileOpen={false}
                        onToggleCollapse={() => {}}
                        onCloseMobile={() => {}}
                        onSignOut={() => {}}
                    />
                </AdminProvider>
            </MemoryRouter>
        );

        const img = screen.getByAltText("Monidip Mukherjee");
        expect(img).toBeInTheDocument();
        expect(img).toHaveAttribute("src", "https://example.com/avatar.jpg");
    });
});
