// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, Outlet } from "react-router-dom";
import { CustomerPaymentsPage } from "../src/pages/customer/CustomerPaymentsPage";
import { CustomerReviewsPage } from "../src/pages/customer/CustomerReviewsPage";

function LayoutShell() {
    return (
        <Outlet
            context={{
                showToast: vi.fn(),
                refreshData: vi.fn().mockResolvedValue(undefined),
            }}
        />
    );
}

describe("Batch 8: Payments Coming Soon UI & Ratings/Reviews Eligibility", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("renders Payments Coming Soon UI with upcoming options, disabled button, and no fake transaction history", () => {
        render(
            <MemoryRouter initialEntries={["/customer/payments"]}>
                <Routes>
                    <Route path="/customer/payments" element={<CustomerPaymentsPage />} />
                </Routes>
            </MemoryRouter>
        );

        expect(screen.getByText("Payments Coming Soon")).toBeTruthy();
        expect(screen.getByText(/UPI & Instant QR/i)).toBeTruthy();
        expect(screen.getByText(/Credit & Debit Cards/i)).toBeTruthy();

        const disabledBtn = screen.getByRole("button", {
            name: /Online Payments Unavailable/i,
        }) as HTMLButtonElement;
        expect(disabledBtn.disabled).toBe(true);
        expect(screen.queryByText(/Transaction History/i)).toBeNull();
    });

    it("shows empty eligible notice when no PAYMENT_COMPLETED booking exists, and allows star-only optional-comment review when paid booking exists", async () => {
        const fetchEmpty = vi.fn(async () => ({
            ok: true,
            json: async () => ({ success: true, data: [] }),
        })) as unknown as typeof fetch;
        vi.stubGlobal("fetch", fetchEmpty);

        const { unmount } = render(
            <MemoryRouter initialEntries={["/customer/reviews"]}>
                <Routes>
                    <Route path="/customer" element={<LayoutShell />}>
                        <Route path="reviews" element={<CustomerReviewsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByTestId("no-eligible-bookings-notice")).toBeTruthy();
        });
        unmount();

        // With an eligible PAYMENT_COMPLETED booking awaiting rating
        const fetchWithPaid = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            if (url.includes("/customers/reviews") && init?.method === "POST") {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: {
                            id: "rev-1",
                            reviewId: "REV-910",
                            bookingId: "BK-910",
                            serviceName: "AC Servicing",
                            providerName: "Arjun Roy",
                            rating: 4,
                            comment: "",
                            date: "2026-12-02T12:00:00.000Z",
                            verifiedBooking: true,
                        },
                    }),
                } as Response;
            }
            if (url.includes("/customers/bookings")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: [
                            {
                                id: "b910",
                                bookingId: "BK-910",
                                serviceName: "AC Servicing",
                                category: "AC Technician",
                                providerName: "Arjun Roy",
                                providerPhone: "+919800003333",
                                scheduledDate: "2026-12-01",
                                scheduledTime: "10:00",
                                address: "Dinhata",
                                amount: 650,
                                paymentMethod: "ONLINE",
                                paymentStatus: "PAID",
                                serviceOtp: "1111",
                                hasReview: false,
                                status: "PAYMENT_COMPLETED",
                                timeline: [],
                            },
                        ],
                    }),
                } as Response;
            }
            return {
                ok: true,
                json: async () => ({ success: true, data: [] }),
            } as Response;
        });
        vi.stubGlobal("fetch", fetchWithPaid);

        render(
            <MemoryRouter initialEntries={["/customer/reviews"]}>
                <Routes>
                    <Route path="/customer" element={<LayoutShell />}>
                        <Route path="reviews" element={<CustomerReviewsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByTestId("rating-reminder-banner")).toBeTruthy();
        });

        fireEvent.click(screen.getByRole("button", { name: /Rate & Review/i }));
        fireEvent.click(screen.getByRole("button", { name: "Rate 4 stars" }));
        fireEvent.click(screen.getByRole("button", { name: /Submit Review/i }));

        await waitFor(() => {
            expect(
                screen.getByText(/Rated 4\/5 stars \(no written comment added\)/i)
            ).toBeTruthy();
        });
        expect(screen.queryByTestId("rating-reminder-banner")).toBeNull();
    });
});
