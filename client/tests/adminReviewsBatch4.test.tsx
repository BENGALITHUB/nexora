// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { ReviewsPage } from "../src/pages/admin/ReviewsPage";

function AdminShell() {
    return <Outlet context={{ showToast: vi.fn() }} />;
}

describe("Batch 4: Admin Review Moderation & Warnings UI", () => {
    beforeEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it("renders live moderation KPIs, original & filtered comments, and handles Hide Comment action", async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            if (url.includes("/admin/reviews/REV-99/hide") && init?.method === "POST") {
                return { ok: true, json: async () => ({ success: true, data: {} }) } as Response;
            }
            if (url.includes("/admin/reviews")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: {
                            summary: {
                                totalReviews: 12,
                                flaggedComments: 2,
                                awaitingModeration: 3,
                                hiddenComments: 1,
                                warningsIssued: 2,
                            },
                            items: [
                                {
                                    id: "r-99",
                                    reviewId: "REV-99",
                                    bookingId: "BK-99",
                                    serviceName: "AC Repair",
                                    reviewerId: "u-1",
                                    reviewerRole: "customer",
                                    reviewerName: "Ananya",
                                    revieweeId: "p-1",
                                    revieweeRole: "provider",
                                    revieweeName: "Subrata",
                                    rating: 2,
                                    originalComment: "This was total scam",
                                    filteredComment: "This was t**** scam",
                                    moderationStatus: "FLAGGED",
                                    matchedRules: [
                                        { ruleId: "MOD-1", term: "total scam", severity: "HIGH", action: "HOLD" },
                                    ],
                                    moderatedAt: null,
                                    revisionRequested: false,
                                    revisionReason: null,
                                    submittedAt: new Date().toISOString(),
                                    reviewerWarningsCount: 1,
                                },
                            ],
                        },
                    }),
                } as Response;
            }
            return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
        });
        vi.stubGlobal("fetch", fetchMock);

        render(
            <MemoryRouter initialEntries={["/admin/reviews"]}>
                <Routes>
                    <Route path="/admin" element={<AdminShell />}>
                        <Route path="reviews" element={<ReviewsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("REV-99")).toBeInTheDocument();
        });
        expect(screen.getByText("12")).toBeInTheDocument();
        expect(screen.getByText("This was total scam")).toBeInTheDocument();
        expect(screen.getByText("This was t**** scam")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Hide Comment/i }));
        fireEvent.change(screen.getByPlaceholderText(/Enter audit-logged reason/i), {
            target: { value: "Confirmed policy violation" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Confirm Action/i }));

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                expect.stringContaining("/admin/reviews/REV-99/hide"),
                expect.objectContaining({ method: "POST" })
            );
        });
    });
});
