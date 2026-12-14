// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import OverviewPage from "../src/pages/admin/OverviewPage";
import * as regApi from "../src/features/admin/adminRegistrationApi";
import * as mgmtApi from "../src/features/admin/adminManagementApi";
import * as matchingApi from "../src/features/admin/matchingApi";

vi.mock("../src/features/admin/adminRegistrationApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/admin/adminRegistrationApi")
    >("../src/features/admin/adminRegistrationApi");
    return {
        ...actual,
        fetchRegistrationStats: vi.fn(),
    };
});

vi.mock("../src/features/admin/adminManagementApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/admin/adminManagementApi")
    >("../src/features/admin/adminManagementApi");
    return {
        ...actual,
        getAdminServiceRequests: vi.fn(),
        getAdminOngoingEnquiryOverview: vi.fn(),
        getAdminOngoingEngagements: vi.fn(),
        getAdminServiceCategories: vi.fn(),
    };
});

vi.mock("../src/features/admin/matchingApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/admin/matchingApi")
    >("../src/features/admin/matchingApi");
    return {
        ...actual,
        getMatchingOverview: vi.fn(),
    };
});

const showToast = vi.fn();

function renderOverviewPage() {
    return render(
        <MemoryRouter initialEntries={["/admin/overview"]}>
            <Routes>
                <Route
                    path="/admin"
                    element={<Outlet context={{ showToast }} />}
                >
                    <Route path="overview" element={<OverviewPage />} />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

describe("Admin OverviewPage Live Data Integration", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders live data from all 6 Admin APIs with zero mockAdminData fallbacks", async () => {
        vi.mocked(regApi.fetchRegistrationStats).mockResolvedValue({
            customer: {
                total: 42,
                pending: 2,
                under_review: 0,
                approved: 40,
                rejected: 0,
            },
            provider: {
                total: 18,
                pending: 1,
                under_review: 0,
                approved: 17,
                rejected: 0,
                kycPending: 3,
                kycUnderReview: 0,
                kycVerified: 14,
                kycRejected: 0,
            },
            overall: {
                totalRegistrations: 60,
                pendingApprovals: 3,
                underReview: 0,
                totalApproved: 57,
                totalRejected: 0,
            },
        });

        vi.mocked(mgmtApi.getAdminServiceRequests).mockResolvedValue({
            items: [
                {
                    id: "SR-501",
                    offerId: "SR-501",
                    customer: "Riya Ghosh",
                    customerPhone: "+91 9800000111",
                    category: "Electrician",
                    service: "Fan Installation",
                    description: "Install ceiling fan",
                    urgency: "TODAY",
                    location: "Dinhata",
                    date: "2026-12-05 10:00",
                    budget: "₹350",
                    reviewStatus: "APPROVED",
                    matchingStatus: "ASSIGNED",
                    assignedProvider: "Rajesh Karmakar",
                    bookingId: "BK-501001",
                    radiusTierKm: 5,
                    createdAt: "2026-12-04T10:00:00.000Z",
                },
            ],
            pagination: { page: 1, limit: 5, totalCount: 19, totalPages: 4 },
            stats: {
                totalRequests: 19,
                pendingReview: 4,
                activeMatching: 3,
                providerAccepted: 2,
                assignedRequests: 8,
                noMatch: 1,
                cancelledOrExpired: 1,
                emergencyCount: 2,
                autoMatchRatio: 56,
            },
        });

        vi.mocked(matchingApi.getMatchingOverview).mockResolvedValue({
            settings: {
                batchSize: 3,
                responseTimeoutSeconds: 180,
                autoReassign: true,
                round1Km: 5,
                round2Km: 10,
                round3Km: 20,
            },
            engineHealth: {
                isRunning: true,
                status: "HEALTHY",
                workerId: "worker-1",
                pendingMatchingJobs: 1,
                activeDispatches: 3,
                noMatchCount: 1,
                failedJobs: 0,
                lastSuccessfulRunAt: null,
                lastHeartbeatAt: null,
                lastError: null,
                totalCycles: 10,
                totalExpiredProcessed: 0,
                totalEscalations: 0,
            },
            feeds: [],
        });

        vi.mocked(mgmtApi.getAdminOngoingEnquiryOverview).mockResolvedValue({
            totalEnquiries: 11,
            openEnquiries: 5,
            receivingProposals: 4,
            confirmedEngagements: 6,
            expiredEnquiries: 0,
            cancelledEnquiries: 0,
            noEligibleProviders: 0,
            totalProposalsReceived: 14,
        });

        vi.mocked(mgmtApi.getAdminOngoingEngagements).mockResolvedValue({
            items: [
                {
                    _id: "eng-1",
                    engagementId: "ENG-3001",
                    enquiryId: "ENQ-3001",
                    customerId: { fullName: "Suman Roy" },
                    providerId: { fullName: "Anup Paul" },
                    agreedPrice: 1200,
                    pricingBasis: "MONTHLY",
                    agreedFrequency: "WEEKLY",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-01",
                    status: "ACTIVE",
                    recurringSchedule: {
                        frequency: "WEEKLY",
                        preferredDays: ["MON"],
                        preferredTimeWindow: "09:00 - 11:00",
                    },
                    statusHistory: [],
                },
            ],
            pagination: { page: 1, limit: 5, total: 6, totalPages: 2 },
        });

        vi.mocked(mgmtApi.getAdminServiceCategories).mockResolvedValue({
            items: [
                {
                    id: "cat-1",
                    name: "Electrician",
                    description: "Electrical work",
                    icon: "Zap",
                    startingPrice: 250,
                    active: true,
                    subcategories: [],
                    questions: [],
                    servicesCount: 5,
                    subcategoriesCount: 2,
                    bookingsCount: 8,
                },
            ],
            summary: {
                activeCategoriesCount: 1,
                totalCategoriesCount: 1,
                totalSubcategories: 2,
                totalServices: 5,
                totalMicroServices: 5,
                minBaseTariff: 250,
                minBaseTariffCategories: ["Electrician"],
                avgJobTicket: 450,
                bookingsCount: 8,
            },
        });

        renderOverviewPage();

        await waitFor(() => {
            expect(screen.getByText("42")).toBeInTheDocument();
        });

        expect(screen.getByText("18")).toBeInTheDocument();
        expect(screen.getByText("19")).toBeInTheDocument();
        expect(screen.getByText("Matching Engine: HEALTHY")).toBeInTheDocument();
        expect(screen.getAllByText("SR-501").length).toBeGreaterThan(0);
        expect(screen.getByText("ENG-3001")).toBeInTheDocument();
        expect(screen.getByText("8 bookings (100%)")).toBeInTheDocument();

        // Ensure mock data is completely gone
        expect(screen.queryByText("₹2,52,500")).not.toBeInTheDocument();
        expect(screen.queryByText("BK-8901")).not.toBeInTheDocument();
    });

    it("displays API errors and retries instead of silently swallowing failures", async () => {
        const user = userEvent.setup();
        vi.mocked(regApi.fetchRegistrationStats).mockRejectedValueOnce(
            new Error("Registration stats timeout")
        );
        vi.mocked(mgmtApi.getAdminServiceRequests).mockRejectedValue(
            new Error("Requests API error")
        );
        vi.mocked(matchingApi.getMatchingOverview).mockRejectedValue(
            new Error("Matching API error")
        );
        vi.mocked(mgmtApi.getAdminOngoingEnquiryOverview).mockRejectedValue(
            new Error("Ongoing overview error")
        );
        vi.mocked(mgmtApi.getAdminOngoingEngagements).mockRejectedValue(
            new Error("Engagements error")
        );
        vi.mocked(mgmtApi.getAdminServiceCategories).mockRejectedValue(
            new Error("Catalogue error")
        );

        renderOverviewPage();

        await waitFor(() => {
            expect(
                screen.getByText(/Registrations: Registration stats timeout/i)
            ).toBeInTheDocument();
        });

        vi.mocked(regApi.fetchRegistrationStats).mockResolvedValueOnce({
            customer: {
                total: 10,
                pending: 0,
                under_review: 0,
                approved: 10,
                rejected: 0,
            },
            provider: {
                total: 5,
                pending: 0,
                under_review: 0,
                approved: 5,
                rejected: 0,
                kycPending: 0,
                kycUnderReview: 0,
                kycVerified: 5,
                kycRejected: 0,
            },
            overall: {
                totalRegistrations: 15,
                pendingApprovals: 0,
                underReview: 0,
                totalApproved: 15,
                totalRejected: 0,
            },
        });

        await user.click(screen.getByRole("button", { name: /^Retry$/i }));

        await waitFor(() => {
            expect(screen.getByText("10 approved accounts")).toBeInTheDocument();
        });
    });
});
