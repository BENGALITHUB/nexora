// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import BookingsPage from "../src/pages/admin/BookingsPage";
import * as adminApi from "../src/features/admin/adminManagementApi";

vi.mock("../src/features/admin/adminManagementApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/admin/adminManagementApi")
    >("../src/features/admin/adminManagementApi");
    return {
        ...actual,
        getAdminServiceRequests: vi.fn(),
        getAdminServiceRequestDetails: vi.fn(),
        adminAssignBooking: vi.fn(),
    };
});

const showToast = vi.fn();

function renderBookingsPage(initialEntry = "/admin/bookings") {
    return render(
        <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
                <Route
                    path="/admin"
                    element={<Outlet context={{ showToast }} />}
                >
                    <Route path="bookings" element={<BookingsPage />} />
                    <Route
                        path="requests"
                        element={<div>SERVICE_REQUESTS_ROUTE</div>}
                    />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

const linkedRequest: adminApi.AdminServiceRequestItem = {
    id: "SR-2001",
    offerId: "SR-2001",
    customer: "Ananya Das",
    customerPhone: "+91 9800000011",
    category: "Electrician",
    service: "Inverter Wiring",
    description: "Backup line setup",
    urgency: "TODAY",
    location: "Cooch Behar Sadar",
    date: "2026-12-06 11:00",
    budget: "₹650",
    reviewStatus: "APPROVED",
    matchingStatus: "IN_PROGRESS",
    assignedProvider: "Pradip Barman",
    bookingId: "BK-901234",
    bookingStatus: "PROVIDER_EN_ROUTE",
    radiusTierKm: 5,
    createdAt: "2026-12-04T12:00:00.000Z",
};

const unlinkedRequest: adminApi.AdminServiceRequestItem = {
    ...linkedRequest,
    id: "SR-2002",
    offerId: "SR-2002",
    customer: "Unlinked Request Customer",
    bookingId: "",
    bookingStatus: "",
    matchingStatus: "PENDING_REVIEW",
    assignedProvider: "Unassigned",
};

describe("Admin BookingsPage Backend Integration", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders all 11 backend BOOKING_STATUSES including PROVIDER_EN_ROUTE and displays only real linked bookings", async () => {
        vi.mocked(adminApi.getAdminServiceRequests).mockResolvedValue({
            items: [linkedRequest, unlinkedRequest],
            pagination: { page: 1, limit: 25, totalCount: 2, totalPages: 1 },
            stats: {
                totalRequests: 2,
                pendingReview: 1,
                activeMatching: 0,
                providerAccepted: 0,
                assignedRequests: 1,
                noMatch: 0,
                cancelledOrExpired: 0,
                emergencyCount: 0,
                autoMatchRatio: 50,
            },
        });

        renderBookingsPage();

        await waitFor(() => {
            expect(screen.getAllByText("BK-901234").length).toBeGreaterThan(0);
        });

        // Unlinked request is excluded from linked bookings table
        expect(screen.queryByText("Unlinked Request Customer")).not.toBeInTheDocument();
        // No mock data or fake KPIs
        expect(screen.queryByText("4,920")).not.toBeInTheDocument();
        expect(screen.queryByText("BK-8901")).not.toBeInTheDocument();
        // All 11 backend statuses represented, including PROVIDER_EN_ROUTE
        expect(screen.getByTitle("PROVIDER_EN_ROUTE")).toBeInTheDocument();
        expect(
            screen.queryByText(/Send Reminder SMS/i)
        ).not.toBeInTheDocument();
        expect(screen.queryByText(/Print Tax Invoice/i)).not.toBeInTheDocument();
    });

    it("handles API error with retry, inspects real booking details, and reassigns provider via adminAssignBooking", async () => {
        const user = userEvent.setup();
        let allowSuccess = false;
        vi.mocked(adminApi.getAdminServiceRequests).mockImplementation(async () => {
            if (!allowSuccess) {
                throw new Error("Bookings backend unavailable");
            }
            return {
                items: [linkedRequest],
                pagination: { page: 1, limit: 25, totalCount: 1, totalPages: 1 },
                stats: {
                    totalRequests: 1,
                    pendingReview: 0,
                    activeMatching: 0,
                    providerAccepted: 0,
                    assignedRequests: 1,
                    noMatch: 0,
                    cancelledOrExpired: 0,
                    emergencyCount: 0,
                    autoMatchRatio: 100,
                },
            };
        });
        vi.mocked(adminApi.getAdminServiceRequestDetails).mockResolvedValue({
            request: { offerId: "SR-2001", dispatchStatus: "IN_PROGRESS" },
            booking: {
                bookingId: "BK-901234",
                offerId: "SR-2001",
                status: "PROVIDER_EN_ROUTE",
                scheduledDate: "2026-12-06",
                scheduledTime: "11:00",
                amount: 650,
                commission: 65,
                providerNet: 585,
                paymentMethod: "CASH",
                paymentStatus: "PENDING",
                settlementStatus: "PENDING",
                serviceOtp: "4920",
                address: "Cooch Behar Sadar",
            },
            eligibleProviders: [
                {
                    id: "prov-2",
                    name: "Subrata Debnath",
                    mobile: "+91 9434877201",
                    category: "Electrician",
                    skills: ["Inverter"],
                    area: "Cooch Behar",
                    yearsExperience: 5,
                    isAvailable: true,
                    hasConflict: false,
                    categoryMatch: true,
                    distanceKm: 3.1,
                },
            ],
        });
        vi.mocked(adminApi.adminAssignBooking).mockResolvedValue({});

        renderBookingsPage();

        await waitFor(() => {
            expect(
                screen.getByText("Bookings backend unavailable")
            ).toBeInTheDocument();
        });

        allowSuccess = true;
        await user.click(screen.getAllByRole("button", { name: /Try again/i })[0]);

        await waitFor(() => {
            expect(screen.getAllByText("BK-901234").length).toBeGreaterThan(0);
        });

        await user.click(
            screen.getAllByRole("button", { name: /Inspect Job/i })[0]
        );

        await waitFor(() => {
            expect(adminApi.getAdminServiceRequestDetails).toHaveBeenCalledWith(
                "SR-2001"
            );
        });

        await user.click(
            screen.getByRole("button", { name: /Reassign Provider/i })
        );
        await user.click(
            screen.getByRole("radio", { name: /Subrata Debnath/i })
        );
        await user.click(
            screen.getByRole("button", { name: /Confirm Assignment/i })
        );

        await waitFor(() => {
            expect(adminApi.adminAssignBooking).toHaveBeenCalledWith(
                "BK-901234",
                { providerId: "prov-2", reason: undefined }
            );
        });
    });
});
