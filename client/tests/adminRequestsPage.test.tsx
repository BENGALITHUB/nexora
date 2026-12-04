// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import RequestsPage from "../src/pages/admin/RequestsPage";
import * as adminApi from "../src/features/admin/adminManagementApi";

vi.mock("../src/features/admin/adminManagementApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/admin/adminManagementApi")
    >("../src/features/admin/adminManagementApi");
    return {
        ...actual,
        getAdminServiceRequests: vi.fn(),
        getAdminServiceRequestDetails: vi.fn(),
        reviewAdminServiceRequest: vi.fn(),
        matchAdminServiceRequest: vi.fn(),
        assignAdminServiceRequestProvider: vi.fn(),
        cancelAdminServiceRequest: vi.fn(),
    };
});

const showToast = vi.fn();

function renderRequestsPage() {
    return render(
        <MemoryRouter initialEntries={["/admin/requests"]}>
            <Routes>
                <Route
                    path="/admin"
                    element={<Outlet context={{ showToast }} />}
                >
                    <Route path="requests" element={<RequestsPage />} />
                    <Route
                        path="bookings"
                        element={<div>MOCK_BOOKINGS_ROUTE</div>}
                    />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

const sampleRequestItem: adminApi.AdminServiceRequestItem = {
    id: "SR-1001",
    offerId: "SR-1001",
    customer: "Arijit Sen",
    customerPhone: "+91 9800000001",
    customerEmail: "arijit@example.com",
    category: "Electrician",
    subcategory: "Wiring",
    service: "MCB Replacement",
    description: "Main MCB trips repeatedly",
    urgency: "HIGH",
    location: "Dinhata Ward 4",
    date: "2026-12-05 10:00",
    budget: "₹500",
    reviewStatus: "APPROVED",
    matchingStatus: "ASSIGNED",
    assignedProvider: "Rajesh Karmakar",
    bookingId: "BK-771201",
    bookingStatus: "PROVIDER_ASSIGNED",
    radiusTierKm: 5,
    offersCount: 1,
    createdAt: "2026-12-04T10:00:00.000Z",
};

const sampleDetailsResponse: adminApi.AdminServiceRequestDetailsResponse = {
    request: {
        offerId: "SR-1001",
        dispatchStatus: "ASSIGNED",
        reviewStatus: "APPROVED",
        subcategory: "Wiring",
        providerId: {
            fullName: "Rajesh Karmakar",
            mobile: "+91 9832100412",
            email: "rajesh@example.com",
        },
    },
    booking: {
        bookingId: "BK-771201",
        offerId: "SR-1001",
        status: "PROVIDER_ASSIGNED",
        serviceName: "MCB Replacement",
        category: "Electrician",
        customerName: "Arijit Sen",
        customerPhone: "+91 9800000001",
        address: "Dinhata Ward 4",
        scheduledDate: "2026-12-05",
        scheduledTime: "10:00",
        amount: 500,
        commission: 50,
        providerNet: 450,
        paymentMethod: "CASH",
        paymentStatus: "PENDING",
        settlementStatus: "PENDING",
        serviceOtp: "4920",
        timeline: [
            {
                status: "PROVIDER_ASSIGNED",
                note: "Assigned by Admin",
            },
        ],
    },
    eligibleProviders: [
        {
            id: "prov-1",
            name: "Rajesh Karmakar",
            mobile: "+91 9832100412",
            category: "Electrician",
            skills: ["MCB", "Wiring"],
            area: "Dinhata",
            yearsExperience: 6,
            isAvailable: true,
            hasConflict: false,
            categoryMatch: true,
            distanceKm: 2.3,
        },
    ],
};

describe("Admin RequestsPage Backend Integration", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(adminApi.getAdminServiceRequests).mockResolvedValue({
            items: [sampleRequestItem],
            pagination: { page: 1, limit: 10, totalCount: 1, totalPages: 1 },
            stats: {
                totalRequests: 1,
                pendingReview: 0,
                activeMatching: 0,
                providerAccepted: 0,
                assignedRequests: 1,
                noMatch: 0,
                cancelledOrExpired: 0,
                emergencyCount: 1,
                autoMatchRatio: 100,
            },
        });
    });

    it("includes IN_PROGRESS, COMPLETED, and CUSTOMER_CONFIRMED in status filters and passes them to getAdminServiceRequests", async () => {
        const user = userEvent.setup();
        renderRequestsPage();

        await waitFor(() => {
            expect(screen.getByText("SR-1001")).toBeInTheDocument();
        });

        const select = screen.getAllByRole("combobox")[0];
        expect(screen.getByRole("option", { name: "In Progress" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Completed" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Customer Confirmed" })).toBeInTheDocument();

        await user.selectOptions(select, "IN_PROGRESS");

        await waitFor(() => {
            expect(adminApi.getAdminServiceRequests).toHaveBeenCalledWith(
                expect.objectContaining({ status: "IN_PROGRESS" })
            );
        });
    });

    it("supports search, matching rounds, manual assign, direct offer, and cancellation", async () => {
        const user = userEvent.setup();
        vi.mocked(adminApi.getAdminServiceRequestDetails).mockResolvedValue({
            ...sampleDetailsResponse,
            request: {
                ...sampleDetailsResponse.request,
                dispatchStatus: "NO_MATCH",
            },
            booking: null,
        });
        vi.mocked(adminApi.matchAdminServiceRequest).mockResolvedValue({});
        vi.mocked(adminApi.assignAdminServiceRequestProvider).mockResolvedValue({});
        vi.mocked(adminApi.cancelAdminServiceRequest).mockResolvedValue({});

        renderRequestsPage();

        await waitFor(() => {
            expect(screen.getAllByText("SR-1001").length).toBeGreaterThan(0);
        });

        const searchInput = screen.getAllByPlaceholderText(/Search/i)[0];
        await user.type(searchInput, "MCB");

        await waitFor(() => {
            expect(adminApi.getAdminServiceRequests).toHaveBeenCalledWith(
                expect.objectContaining({ search: "MCB" })
            );
        });

        await user.click(
            screen.getAllByRole("button", { name: /Inspect & Verify/i })[0]
        );

        await waitFor(() => {
            expect(adminApi.getAdminServiceRequestDetails).toHaveBeenCalledWith("SR-1001");
        });

        await user.click(screen.getByRole("button", { name: /Retry Round 2/i }));
        await waitFor(() => {
            expect(adminApi.matchAdminServiceRequest).toHaveBeenCalledWith("SR-1001", 2);
        });

        await user.click(screen.getByRole("button", { name: /^Assign Provider$/i }));
        await user.click(screen.getByRole("radio", { name: /Rajesh Karmakar/i }));
        await user.click(screen.getByRole("radio", { name: /Send Job Offer/i }));
        await user.click(screen.getByRole("button", { name: /Send Offer/i }));

        await waitFor(() => {
            expect(adminApi.assignAdminServiceRequestProvider).toHaveBeenCalledWith(
                "SR-1001",
                { providerId: "prov-1", mode: "OFFER" }
            );
        });

        await user.click(
            screen.getAllByRole("button", { name: /Inspect & Verify/i })[0]
        );
        await waitFor(() => {
            expect(screen.getByRole("button", { name: /Cancel Request/i })).toBeInTheDocument();
        });
        await user.click(screen.getByRole("button", { name: /Cancel Request/i }));
        await waitFor(() => {
            expect(adminApi.cancelAdminServiceRequest).toHaveBeenCalledWith(
                "SR-1001",
                "Cancelled by Admin Operations."
            );
        });
    });

    it("shows loading, displays API error on detail fetch failure, retries, and opens real linked booking modal instead of mock /admin/bookings", async () => {
        const user = userEvent.setup();
        let rejectFirst = true;
        vi.mocked(adminApi.getAdminServiceRequestDetails).mockImplementation(async () => {
            if (rejectFirst) {
                rejectFirst = false;
                throw new Error("Database timeout loading request details");
            }
            return sampleDetailsResponse;
        });

        renderRequestsPage();

        await waitFor(() => {
            expect(screen.getAllByText("SR-1001").length).toBeGreaterThan(0);
        });

        await user.click(
            screen.getAllByRole("button", { name: /Inspect & Verify/i })[0]
        );

        await waitFor(() => {
            expect(
                screen.getByText("Database timeout loading request details")
            ).toBeInTheDocument();
        });
        expect(showToast).toHaveBeenCalledWith(
            "Database timeout loading request details",
            "error"
        );

        await user.click(screen.getByRole("button", { name: /^Retry$/i }));

        await waitFor(() => {
            expect(
                screen.queryByText("Database timeout loading request details")
            ).not.toBeInTheDocument();
        });

        await user.click(screen.getByRole("button", { name: /View Booking \(BK-771201\)/i }));

        await waitFor(() => {
            expect(screen.getByText(/Linked Booking — BK-771201/i)).toBeInTheDocument();
        });
        expect(screen.getByText("4920")).toBeInTheDocument();
        expect(screen.getByText("Assigned by Admin")).toBeInTheDocument();
        expect(screen.queryByText("MOCK_BOOKINGS_ROUTE")).not.toBeInTheDocument();
    });
});
