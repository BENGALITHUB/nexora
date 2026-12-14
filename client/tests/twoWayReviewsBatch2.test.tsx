// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { CustomerReviewsPage } from "../src/pages/customer/CustomerReviewsPage";
import { ReviewsRatingsPage } from "../src/pages/provider/ReviewsRatingsPage";

function CustomerShell() {
    return (
        <Outlet
            context={{
                showToast: vi.fn(),
                refreshData: vi.fn().mockResolvedValue(undefined),
            }}
        />
    );
}

function ProviderShell() {
    return <Outlet context={{ showToast: vi.fn() }} />;
}

describe("Batch 2: Two-Way Customer & Provider Review Interfaces", () => {
    beforeEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it("CustomerReviewsPage shows CUSTOMER_CONFIRMED bookings, 30-day deadline, moderation status, and private received feedback", async () => {
        const expiresAt = new Date(Date.now() + 20 * 86_400_000).toISOString();
        vi.stubGlobal(
            "fetch",
            vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/customers/reviews") && init?.method === "POST") {
                    return {
                        ok: true,
                        json: async () => ({
                            success: true,
                            data: {
                                id: "r-new",
                                reviewId: "REV-501",
                                bookingId: "BK-501",
                                serviceName: "Pipe Repair",
                                providerName: "Ramesh Das",
                                rating: 5,
                                comment: "Punctual",
                                moderationStatus: "PUBLISHED",
                                date: new Date().toISOString(),
                                verifiedBooking: true,
                            },
                        }),
                    } as Response;
                }
                if (url.includes("/customers/reviews")) {
                    return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
                }
                if (url.includes("/reviews/received")) {
                    return {
                        ok: true,
                        json: async () => ({
                            success: true,
                            data: {
                                summary: { totalReviews: 1, averageRating: 5 },
                                items: [
                                    {
                                        id: "r-priv",
                                        reviewId: "REV-PRIV",
                                        bookingId: "BK-400",
                                        serviceName: "Fan Fix",
                                        reviewerName: "Subrata Karmakar",
                                        rating: 5,
                                        comment: "Cooperative customer",
                                        date: new Date().toISOString(),
                                        verifiedBooking: true,
                                    },
                                ],
                            },
                        }),
                    } as Response;
                }
                if (url.includes("/reviews/eligibility/BK-501")) {
                    return {
                        ok: true,
                        json: async () => ({
                            success: true,
                            data: {
                                bookingId: "BK-501",
                                eligible: true,
                                reasonCode: "ELIGIBLE",
                                reason: "Eligible",
                                reviewerRole: "customer",
                                revieweeId: "prov-1",
                                revieweeRole: "provider",
                                revieweeName: "Ramesh Das",
                                confirmedAt: new Date().toISOString(),
                                expiresAt,
                                remainingDays: 20,
                                remainingHours: 480,
                                windowDays: 30,
                                alreadyReviewed: false,
                                existingReviewId: null,
                            },
                        }),
                    } as Response;
                }
                if (url.includes("status=CUSTOMER_CONFIRMED")) {
                    return {
                        ok: true,
                        json: async () => ({
                            success: true,
                            data: [
                                {
                                    id: "b-501",
                                    bookingId: "BK-501",
                                    serviceName: "Pipe Repair",
                                    providerName: "Ramesh Das",
                                    scheduledDate: "2026-12-01",
                                    confirmedAt: expiresAt,
                                    hasReview: false,
                                    status: "CUSTOMER_CONFIRMED",
                                    timeline: [],
                                },
                            ],
                        }),
                    } as Response;
                }
                return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
            })
        );

        render(
            <MemoryRouter initialEntries={["/customer/reviews"]}>
                <Routes>
                    <Route path="/customer" element={<CustomerShell />}>
                        <Route path="reviews" element={<CustomerReviewsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText(/Pipe Repair/i)).toBeInTheDocument();
        });
        expect(screen.getByText(/Private — Visible only to you & Admin/i)).toBeInTheDocument();
        expect(screen.getByText(/Cooperative customer/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Rate & Review/i }));
        await waitFor(() => {
            expect(screen.getByText(/20 days remaining/i)).toBeInTheDocument();
        });

        fireEvent.change(screen.getByLabelText(/Written Review/i), {
            target: { value: "Punctual" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Submit Review/i }));

        await waitFor(() => {
            expect(screen.getByRole("status")).toHaveTextContent("Review submitted for Ramesh Das");
        });
        expect(screen.getByText("PUBLISHED")).toBeInTheDocument();
    });

    it("ReviewsRatingsPage lets Provider review confirmed customers privately and displays dynamic received customer reviews", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/reviews/received")) {
                    return {
                        ok: true,
                        json: async () => ({
                            success: true,
                            data: {
                                summary: { totalReviews: 1, averageRating: 4 },
                                items: [
                                    {
                                        id: "rev-rec-1",
                                        reviewId: "REV-R1",
                                        bookingId: "BK-10",
                                        serviceName: "AC Tune-up",
                                        reviewerId: "c-1",
                                        reviewerRole: "customer",
                                        reviewerName: "Meera Dey",
                                        revieweeId: "p-1",
                                        revieweeRole: "provider",
                                        revieweeName: "Subrata",
                                        rating: 4,
                                        comment: "Good service",
                                        moderationStatus: "PUBLISHED",
                                        submittedAt: new Date().toISOString(),
                                        date: new Date().toISOString(),
                                        verifiedBooking: true,
                                    },
                                ],
                            },
                        }),
                    } as Response;
                }
                if (url.includes("/reviews/submitted")) {
                    return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
                }
                if (url.includes("/providers/bookings")) {
                    return {
                        ok: true,
                        json: async () => ({
                            success: true,
                            data: [
                                {
                                    id: "b-20",
                                    bookingId: "BK-20",
                                    customerName: "Ananya Roy",
                                    customerPhone: "9000000000",
                                    serviceName: "Wiring Check",
                                    category: "Electrician",
                                    address: "Dinhata",
                                    scheduledDate: "2026-12-01",
                                    scheduledTime: "10:00 AM",
                                    amount: 400,
                                    commission: 40,
                                    providerNet: 360,
                                    paymentMethod: "CASH",
                                    paymentStatus: "PENDING",
                                    status: "CUSTOMER_CONFIRMED",
                                    serviceOtp: "1234",
                                    hasReview: false,
                                    timeline: [],
                                },
                            ],
                        }),
                    } as Response;
                }
                if (url.includes("/reviews/eligibility/BK-20")) {
                    return {
                        ok: true,
                        json: async () => ({
                            success: true,
                            data: {
                                bookingId: "BK-20",
                                eligible: true,
                                reasonCode: "ELIGIBLE",
                                reason: "Eligible",
                                reviewerRole: "provider",
                                revieweeId: "c-2",
                                revieweeRole: "customer",
                                revieweeName: "Ananya Roy",
                                confirmedAt: new Date().toISOString(),
                                expiresAt: new Date(Date.now() + 28 * 86_400_000).toISOString(),
                                remainingDays: 28,
                                remainingHours: 672,
                                windowDays: 30,
                                alreadyReviewed: false,
                                existingReviewId: null,
                            },
                        }),
                    } as Response;
                }
                if (url.endsWith("/reviews") && init?.method === "POST") {
                    return {
                        ok: true,
                        json: async () => ({
                            success: true,
                            data: {
                                id: "rev-p-20",
                                reviewId: "REV-P20",
                                bookingId: "BK-20",
                                serviceName: "Wiring Check",
                                reviewerId: "p-1",
                                reviewerRole: "provider",
                                reviewerName: "Subrata",
                                revieweeId: "c-2",
                                revieweeRole: "customer",
                                revieweeName: "Ananya Roy",
                                rating: 5,
                                comment: "Great host",
                                moderationStatus: "PUBLISHED",
                                submittedAt: new Date().toISOString(),
                                date: new Date().toISOString(),
                                verifiedBooking: true,
                            },
                        }),
                    } as Response;
                }
                return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
            })
        );

        render(
            <MemoryRouter initialEntries={["/provider/reviews"]}>
                <Routes>
                    <Route path="/provider" element={<ProviderShell />}>
                        <Route path="reviews" element={<ReviewsRatingsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText(/Meera Dey/i)).toBeInTheDocument();
        });
        expect(screen.getByText("4.0")).toBeInTheDocument();
        expect(screen.getByText(/Good service/i)).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Review Customer/i }));
        await waitFor(() => {
            expect(screen.getByTestId("provider-review-form")).toBeInTheDocument();
        });

        fireEvent.change(screen.getByLabelText(/Written Feedback/i), {
            target: { value: "Great host" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Submit Customer Review/i }));

        await waitFor(() => {
            expect(screen.getByRole("status")).toHaveTextContent(
                "Private review submitted for Ananya Roy"
            );
        });
        expect(screen.getByText(/My Reviews \(Submitted to Customers\) \(1\)/i)).toBeInTheDocument();
    });
});
