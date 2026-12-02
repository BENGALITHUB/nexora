// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, Outlet } from "react-router-dom";
import { CustomerBookingsPage } from "../src/pages/customer/CustomerBookingsPage";

const mockBookings = [
    {
        id: "b1",
        bookingId: "BK-8101",
        offerId: "REQ-8101",
        serviceName: "Switchboard Upgrade",
        category: "Electrician",
        providerId: "p1",
        providerName: "Subrata Karmakar",
        providerPhone: "+919800001111",
        providerRating: 4.9,
        providerExperience: 6,
        providerServiceArea: "Dinhata",
        scheduledDate: "2026-12-06",
        scheduledTime: "11:00",
        address: "Station Para, Dinhata",
        amount: 550,
        paymentMethod: "CASH",
        paymentStatus: "PENDING",
        settlementStatus: "PENDING",
        serviceOtp: "4821",
        status: "PROVIDER_ACCEPTED",
        canCancel: true,
        requiresAdminCancellation: false,
        timeline: [
            {
                status: "REQUESTED",
                timestamp: "2026-12-02T08:00:00.000Z",
                note: "Request created",
            },
            {
                status: "PROVIDER_ACCEPTED",
                timestamp: "2026-12-02T08:15:00.000Z",
                note: "Provider accepted job",
            },
        ],
    },
    {
        id: "b2",
        bookingId: "BK-8102",
        serviceName: "Leak Repair",
        category: "Plumber",
        providerId: "p2",
        providerName: "Bikram Saha",
        providerPhone: "+919800002222",
        scheduledDate: "2026-12-07",
        scheduledTime: "15:00",
        address: "College Para, Dinhata",
        amount: 400,
        paymentMethod: "ONLINE",
        paymentStatus: "PAID",
        settlementStatus: "SETTLED",
        serviceOtp: "7741",
        status: "PROVIDER_ARRIVED",
        canCancel: false,
        requiresAdminCancellation: true,
        cancellationPolicyNote:
            "After PROVIDER_ARRIVED, cancellation must be handled by Admin. Contact NEXORA Support.",
        timeline: [
            {
                status: "PROVIDER_ARRIVED",
                timestamp: "2026-12-02T09:00:00.000Z",
                note: "Arrived at site",
            },
        ],
    },
    {
        id: "b3",
        bookingId: "BK-8103",
        serviceName: "AC Deep Cleaning",
        category: "AC Technician",
        providerId: "p3",
        providerName: "Arjun Roy",
        providerPhone: "+919800003333",
        scheduledDate: "2026-12-02",
        scheduledTime: "10:00",
        address: "Main Market, Dinhata",
        amount: 900,
        paymentMethod: "ONLINE",
        paymentStatus: "PAID",
        serviceOtp: "1234",
        status: "SERVICE_COMPLETED",
        canCancel: false,
        requiresAdminCancellation: false,
        timeline: [
            {
                status: "SERVICE_COMPLETED",
                timestamp: "2026-12-02T10:45:00.000Z",
                note: "Service marked complete",
            },
        ],
    },
];

function LayoutShell() {
    return (
        <Outlet
            context={{
                profile: { id: "c1", fullName: "Test Customer" },
                showToast: vi.fn(),
                refreshData: vi.fn().mockResolvedValue(undefined),
            }}
        />
    );
}

describe("Batch 5: Customer Booking Management UI", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("filters bookings by status and date, confirms completion, enforces cancellation reason & PROVIDER_ARRIVED admin restriction, and renders detail timeline", async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            const method = init?.method || "GET";

            if (url.includes("/customers/bookings/BK-8101") && method === "GET") {
                return {
                    ok: true,
                    json: async () => ({ success: true, data: mockBookings[0] }),
                } as Response;
            }
            if (url.includes("/customers/bookings/BK-8103/confirm") && method === "PUT") {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: { ...mockBookings[2], status: "CUSTOMER_CONFIRMED" },
                    }),
                } as Response;
            }
            if (url.includes("/customers/bookings/BK-8101/cancel") && method === "PUT") {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: {
                            ...mockBookings[0],
                            status: "CANCELLED",
                            canCancel: false,
                            cancellationDetails: {
                                reason: "Plan postponed by family",
                                cancelledBy: "customer",
                                cancelledAt: "2026-12-02T11:00:00.000Z",
                            },
                        },
                    }),
                } as Response;
            }
            if (url.includes("/customers/bookings")) {
                return {
                    ok: true,
                    json: async () => ({ success: true, data: mockBookings }),
                } as Response;
            }
            return {
                ok: true,
                json: async () => ({ success: true, data: [] }),
            } as Response;
        });

        vi.stubGlobal("fetch", fetchMock);

        render(
            <MemoryRouter initialEntries={["/customer/bookings"]}>
                <Routes>
                    <Route path="/customer" element={<LayoutShell />}>
                        <Route path="bookings" element={<CustomerBookingsPage />} />
                        <Route path="bookings/:bookingId" element={<CustomerBookingsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("BK-8101")).toBeTruthy();
            expect(screen.getByText("BK-8102")).toBeTruthy();
            expect(screen.getByText("BK-8103")).toBeTruthy();
        });

        // SRS PROVIDER_ARRIVED notice visible for BK-8102
        expect(
            screen.getByText(/After PROVIDER_ARRIVED, cancellation must be handled by Admin/i)
        ).toBeTruthy();

        // Filter by status and date triggers backend queries
        fireEvent.change(screen.getByLabelText("Filter by status"), {
            target: { value: "PROVIDER_ACCEPTED" },
        });
        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(([u]) =>
                    String(u).includes("status=PROVIDER_ACCEPTED")
                )
            ).toBe(true);
        });

        fireEvent.change(screen.getByLabelText("Filter by date"), {
            target: { value: "2026-12-06" },
        });
        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(([u]) => String(u).includes("date=2026-12-06"))
            ).toBe(true);
        });

        // Confirm completion action on SERVICE_COMPLETED booking
        fireEvent.click(screen.getByRole("button", { name: /Confirm Service Completed/i }));
        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(
                    ([u, i]) =>
                        String(u).includes("/customers/bookings/BK-8103/confirm") &&
                        i?.method === "PUT"
                )
            ).toBe(true);
        });

        // Cancel modal requires reason >= 5 chars before submitting
        fireEvent.click(screen.getByRole("button", { name: /Cancel Booking/i }));
        fireEvent.click(screen.getByRole("button", { name: /Confirm Cancel/i }));
        expect(
            screen.getByText(/Please enter a cancellation reason/i)
        ).toBeTruthy();

        fireEvent.change(screen.getByLabelText(/Cancellation Reason/i), {
            target: { value: "Plan postponed by family" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Confirm Cancel/i }));
        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(
                    ([u, i]) =>
                        String(u).includes("/customers/bookings/BK-8101/cancel") &&
                        i?.method === "PUT"
                )
            ).toBe(true);
        });

        // Navigate to detail view & inspect timeline with timestamps + payment info
        const detailLinks = screen.getAllByRole("link", {
            name: /View Details & Timeline/i,
        });
        fireEvent.click(detailLinks[0]);

        await waitFor(() => {
            expect(screen.getByTestId("booking-detail-view")).toBeTruthy();
            expect(screen.getByTestId("booking-timeline-section")).toBeTruthy();
            expect(screen.getByTestId("booking-payment-info")).toBeTruthy();
            expect(screen.getByText("Provider accepted job")).toBeTruthy();
        });
    });
});
