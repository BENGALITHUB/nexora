// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { MyBookingsPage } from "../src/pages/provider/MyBookingsPage";
import { CustomerBookingsPage } from "../src/pages/customer/CustomerBookingsPage";
import * as providerApi from "../src/features/provider/providerApi";
import * as customerApi from "../src/features/customer/customerApi";
import * as manpowerApi from "../src/features/manpower/manpowerApi";

vi.mock("../src/features/provider/providerApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/provider/providerApi")
    >("../src/features/provider/providerApi");
    return {
        ...actual,
        getProviderBookings: vi.fn(),
        updateBookingStatus: vi.fn(),
    };
});

vi.mock("../src/features/customer/customerApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/customer/customerApi")
    >("../src/features/customer/customerApi");
    return {
        ...actual,
        getCustomerBookings: vi.fn(),
    };
});

vi.mock("../src/features/manpower/manpowerApi", async () => {
    const actual = await vi.importActual<
        typeof import("../src/features/manpower/manpowerApi")
    >("../src/features/manpower/manpowerApi");
    return {
        ...actual,
        fetchProviderManpowerAssignments: vi.fn(),
    };
});

const showToast = vi.fn();
const refreshData = vi.fn().mockResolvedValue(undefined);

function renderProviderBookings() {
    return render(
        <MemoryRouter initialEntries={["/provider/bookings"]}>
            <Routes>
                <Route
                    path="/provider"
                    element={
                        <Outlet
                            context={{
                                profile: { fullName: "Monidip Mukherjee" },
                                showToast,
                                refreshData,
                            }}
                        />
                    }
                >
                    <Route path="bookings" element={<MyBookingsPage />} />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

describe("Start-Job OTP Provider Portal Security", () => {
    afterEach(() => {
        cleanup();
    });

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(manpowerApi.fetchProviderManpowerAssignments).mockResolvedValue([]);
        vi.mocked(providerApi.getProviderBookings).mockResolvedValue([
            {
                id: "b1",
                bookingId: "BK-LIVE-101",
                customerName: "Siraj Ali",
                customerPhone: "+918116245321",
                serviceName: "Electrician Visit",
                category: "Electrician",
                scheduledDate: "2026-12-07",
                scheduledTime: "12:18",
                address: "Cooch Behar",
                amount: 3242,
                commission: 324,
                providerNet: 2918,
                paymentMethod: "CASH",
                paymentStatus: "PENDING",
                status: "PROVIDER_ARRIVED",
                timeline: [],
            },
        ]);
    });

    it("never renders static 4920 or demo OTP hints and handles backend OTP errors and resend", async () => {
        const user = userEvent.setup();
        renderProviderBookings();

        await waitFor(() => {
            expect(screen.getByText("BK-LIVE-101")).toBeInTheDocument();
        });

        expect(screen.queryByText(/4920/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Demo OTP/i)).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: /Enter 4-Digit OTP to Start Job/i }));

        expect(screen.queryByText(/Demo OTP/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/4920/)).not.toBeInTheDocument();

        vi.mocked(providerApi.updateBookingStatus).mockRejectedValueOnce(
            new Error("The customer start-job OTP entered is incorrect. 4 attempt(s) remaining.")
        );

        await user.type(screen.getByPlaceholderText("••••"), "9999");
        await user.click(screen.getByRole("button", { name: /Verify & Begin Work/i }));

        await waitFor(() => {
            expect(
                screen.getByText(/The customer start-job OTP entered is incorrect\. 4 attempt\(s\) remaining\./i)
            ).toBeInTheDocument();
        });

        vi.mocked(providerApi.updateBookingStatus).mockResolvedValueOnce({
            success: true,
            message: "Booking status updated to PROVIDER_ARRIVED.",
            booking: {} as any,
        });
        await user.click(screen.getByRole("button", { name: /Resend Code/i }));
        await waitFor(() => {
            expect(providerApi.updateBookingStatus).toHaveBeenCalledWith(
                "BK-LIVE-101",
                "PROVIDER_ARRIVED"
            );
        });
    });
});

describe("Start-Job OTP Customer Portal Display", () => {
    afterEach(() => {
        cleanup();
    });

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders the start-job OTP and arrival message only when status is PROVIDER_ARRIVED", async () => {
        vi.mocked(customerApi.getCustomerBookings).mockResolvedValueOnce([
            {
                id: "c-b1",
                bookingId: "BK-ARRIVED-1",
                offerId: "REQ-1",
                serviceName: "AC Servicing",
                category: "HVAC",
                providerId: "p1",
                providerName: "Monidip Mukherjee",
                providerPhone: "+919000000001",
                providerRating: 4.8,
                providerExperience: 5,
                providerServiceArea: "Cooch Behar",
                scheduledDate: "2026-12-07",
                scheduledTime: "12:18",
                address: "Cooch Behar",
                amount: 1200,
                paymentMethod: "CASH",
                paymentStatus: "PENDING",
                settlementStatus: "PENDING",
                serviceOtp: "7319",
                startJobOtp: {
                    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
                    generatedAt: new Date().toISOString(),
                    attemptsRemaining: 5,
                },
                status: "PROVIDER_ARRIVED",
                canCancel: false,
                requiresAdminCancellation: false,
                timeline: [],
                createdAt: new Date().toISOString(),
            },
            {
                id: "c-b2",
                bookingId: "BK-ACCEPTED-2",
                offerId: "REQ-2",
                serviceName: "Wiring Check",
                category: "Electrician",
                providerId: "p1",
                providerName: "Monidip Mukherjee",
                providerPhone: "+919000000001",
                providerRating: 4.8,
                providerExperience: 5,
                providerServiceArea: "Cooch Behar",
                scheduledDate: "2026-12-07",
                scheduledTime: "14:00",
                address: "Cooch Behar",
                amount: 800,
                paymentMethod: "CASH",
                paymentStatus: "PENDING",
                settlementStatus: "PENDING",
                status: "PROVIDER_ACCEPTED",
                canCancel: true,
                requiresAdminCancellation: false,
                timeline: [],
                createdAt: new Date().toISOString(),
            },
        ]);

        render(
            <MemoryRouter initialEntries={["/customer/bookings"]}>
                <Routes>
                    <Route
                        path="/customer"
                        element={
                            <Outlet
                                context={{
                                    showToast,
                                    refreshData,
                                }}
                            />
                        }
                    >
                        <Route path="bookings" element={<CustomerBookingsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("BK-ARRIVED-1")).toBeInTheDocument();
        });

        expect(
            screen.getByText(/Provider Arrived — Start-Job OTP/i)
        ).toBeInTheDocument();
        expect(screen.getByText("7319")).toBeInTheDocument();
        expect(screen.getByText(/Expires/i)).toBeInTheDocument();
    });
});
