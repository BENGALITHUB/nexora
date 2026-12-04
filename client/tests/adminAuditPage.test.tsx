// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import AuditPage from "../src/pages/admin/AuditPage";
import * as mgmtApi from "../src/features/admin/adminManagementApi";

vi.mock("../src/features/admin/adminManagementApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/admin/adminManagementApi")
    >("../src/features/admin/adminManagementApi");
    return {
        ...actual,
        getAdminAuditLogs: vi.fn(),
    };
});

const showToast = vi.fn();

function renderAuditPage() {
    return render(
        <MemoryRouter initialEntries={["/admin/audit"]}>
            <Routes>
                <Route
                    path="/admin"
                    element={<Outlet context={{ showToast }} />}
                >
                    <Route path="audit" element={<AuditPage />} />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

const sampleLogs = [
    {
        id: "AUD-101",
        timestamp: "04 Dec 2026, 20:15:00",
        admin: "Monidip Admin (admin@nexora.in)",
        action: "SERVICE_REQUEST_APPROVED",
        module: "Service Requests",
        recordId: "SR-1001",
        reason: "Verified customer address and urgency.",
        ip: "127.0.0.1",
    },
    {
        id: "AUD-102",
        timestamp: "04 Dec 2026, 19:50:00",
        admin: "Monidip Admin (admin@nexora.in)",
        action: "KYC_VERIFIED",
        module: "KYC Verification",
        recordId: "PRV-204",
        reason: "Aadhaar and trade license verified.",
        ip: "127.0.0.1",
    },
];

describe("Admin AuditPage Live Persisted Data", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("loads persisted audit logs via getAdminAuditLogs(50) with zero mockAuditLogs or hardcoded KPIs", async () => {
        const user = userEvent.setup();
        vi.mocked(mgmtApi.getAdminAuditLogs).mockResolvedValue(sampleLogs);

        renderAuditPage();

        await waitFor(() => {
            expect(screen.getAllByText("AUD-101").length).toBeGreaterThan(0);
        });

        expect(mgmtApi.getAdminAuditLogs).toHaveBeenCalledWith(50);
        expect(screen.queryByText("1,492 Logs")).not.toBeInTheDocument();
        expect(screen.queryByText("28 Payouts")).not.toBeInTheDocument();
        expect(screen.queryByText("AUD-8801")).not.toBeInTheDocument();

        // Inspect entry shows reason, admin, module, recordId, and timestamp
        await user.click(
            screen.getAllByRole("button", { name: /Inspect Audit Entry/i })[0]
        );
        expect(
            screen.getByText(/Verified customer address and urgency\./i)
        ).toBeInTheDocument();
        expect(
            screen.getByText(/Audit Entry: AUD-101 \(SERVICE_REQUEST_APPROVED\)/i)
        ).toBeInTheDocument();

        // Filter by module
        const select = screen.getAllByRole("combobox")[0];
        await user.selectOptions(select, "KYC Verification");
        expect(screen.queryByText("AUD-101")).not.toBeInTheDocument();
        expect(screen.getAllByText("AUD-102").length).toBeGreaterThan(0);
    });

    it("shows error state with retry and handles empty persisted audit logs", async () => {
        const user = userEvent.setup();
        vi.mocked(mgmtApi.getAdminAuditLogs).mockRejectedValueOnce(
            new Error("Audit collection unreachable")
        );

        renderAuditPage();

        await waitFor(() => {
            expect(
                screen.getAllByText("Audit collection unreachable").length
            ).toBeGreaterThan(0);
        });

        vi.mocked(mgmtApi.getAdminAuditLogs).mockResolvedValueOnce([]);

        await user.click(
            screen.getAllByRole("button", { name: /Try again/i })[0]
        );

        await waitFor(() => {
            expect(
                screen.getAllByText("No audit logs persisted yet").length
            ).toBeGreaterThan(0);
        });
    });
});
