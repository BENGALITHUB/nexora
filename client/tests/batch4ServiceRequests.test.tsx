// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as customerApi from "../src/features/customer/customerApi";
import { ServiceRequestsPage } from "../src/pages/customer/ServiceRequestsPage";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const sampleCategories: customerApi.ServiceCategoryItem[] = [
    {
        id: "cat-electrician",
        name: "Electrician",
        slug: "electrician",
        icon: "Zap",
        description: "Wiring & MCB",
        startingPrice: 350,
        subcategories: ["Inverter & Battery Setup"],
        questions: [
            {
                id: "q-phase",
                prompt: "Supply phase?",
                type: "select",
                options: ["Single-phase", "Three-phase"],
            },
        ],
        subcategoryDetails: [
            {
                id: "sub-inv",
                name: "Inverter & Battery Setup",
                slug: "inverter-battery-setup",
                description: "Inverter setup",
                active: true,
                services: [
                    {
                        id: "svc-inv-1",
                        name: "Home Inverter & Tubular Battery Installation",
                        slug: "home-inverter-installation",
                        description: "Install inverter",
                        basePrice: 550,
                        estimatedDuration: "60 mins",
                        active: true,
                    },
                ],
            },
        ],
    },
];

const sampleCustomer: customerApi.CustomerProfileData = {
    id: "CUST-REQ",
    fullName: "Arjun Sengupta",
    email: "arjun@example.com",
    mobile: "+919000000101",
    role: "customer",
    status: "active",
    profilePhoto: "",
    location: {
        address: "Station Para Ward 4",
        city: "Dinhata",
        district: "Cooch Behar",
        state: "West Bengal",
        pinCode: "736135",
    },
    stats: { totalBookings: 0, activeBookings: 0, completedServices: 0, pendingRequests: 0 },
};

describe("Batch 4: Service Request Submission, Matching Progress, NO_MATCH & Cancellation", () => {
    it("validates past dates/times, supports optional media & optional budget, reviews summary, submits, displays NO_MATCH & cancels cleanly", async () => {
        vi.spyOn(customerApi, "getServiceCategories").mockResolvedValue(sampleCategories);
        vi.spyOn(customerApi, "getSavedAddresses").mockResolvedValue([]);
        vi.spyOn(customerApi, "getServiceLocations").mockResolvedValue([]);
        vi.spyOn(customerApi, "getCustomerRequests").mockResolvedValue([]);

        const createSpy = vi
            .spyOn(customerApi, "createServiceRequest")
            .mockResolvedValue({
                success: true,
                message: "Request REQ-801 saved (NO_MATCH).",
                request: {
                    id: "req-db-1",
                    offerId: "REQ-801",
                    bookingId: "BK-801",
                    bookingStatus: "REQUESTED",
                    serviceName: "Home Inverter & Tubular Battery Installation",
                    category: "Electrician",
                    subcategory: "Inverter & Battery Setup",
                    description: "Main hall inverter changeover switch not feeding backup.",
                    address: "Station Para Ward 4, Dinhata, 736135",
                    urgency: "SCHEDULED",
                    requestedDate: "2099-05-12",
                    preferredTime: "10:00",
                    createdAt: "2026-12-02T10:00:00.000Z",
                    status: "NO_MATCH",
                    canCancel: true,
                    matchingMeta: {
                        candidatesEvaluated: 0,
                        radiusTierKm: 15,
                        noMatchReason: "No verified Electrician providers free at that time.",
                    },
                },
            });

        const cancelSpy = vi
            .spyOn(customerApi, "cancelServiceRequest")
            .mockResolvedValue({
                id: "req-db-1",
                offerId: "REQ-801",
                bookingId: "BK-801",
                bookingStatus: "CANCELLED",
                serviceName: "Home Inverter & Tubular Battery Installation",
                category: "Electrician",
                subcategory: "Inverter & Battery Setup",
                description: "Main hall inverter changeover switch not feeding backup.",
                address: "Station Para Ward 4, Dinhata, 736135",
                urgency: "SCHEDULED",
                requestedDate: "2099-05-12",
                preferredTime: "10:00",
                createdAt: "2026-12-02T10:00:00.000Z",
                status: "CANCELLED",
                canCancel: false,
            });

        render(
            <MemoryRouter initialEntries={["/customer/requests"]}>
                <Routes>
                    <Route
                        element={
                            <Outlet
                                context={{
                                    profile: sampleCustomer,
                                    locations: [],
                                    showToast: vi.fn(),
                                    refreshData: vi.fn().mockResolvedValue(undefined),
                                }}
                            />
                        }
                    >
                        <Route path="/customer/requests" element={<ServiceRequestsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByText(/No Service Requests Yet/i)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Post New Request/i }));

        // Fill requirement description
        fireEvent.change(screen.getByLabelText(/Requirement Description/i), {
            target: {
                value: "Main hall inverter changeover switch not feeding backup.",
            },
        });

        // Attach valid PNG photo
        const pngFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "board.png", {
            type: "image/png",
        });
        fireEvent.change(screen.getByLabelText(/Photos or Short Video/i), {
            target: { files: [pngFile] },
        });
        expect(await screen.findByText("board.png")).toBeInTheDocument();

        // Switch urgency to Scheduled and enter a PAST date -> blocked by validation
        fireEvent.click(screen.getByRole("radio", { name: /Scheduled/i }));
        fireEvent.change(screen.getByLabelText(/Preferred Date/i), {
            target: { value: "2020-01-01" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Review & Submit Request/i }));
        expect(
            await screen.findByText(/Preferred service date cannot be in the past\.|Preferred date cannot be in the past\./i)
        ).toBeInTheDocument();
        expect(createSpy).not.toHaveBeenCalled();

        // Enter valid future date & time, leave optional budget blank -> Review step
        fireEvent.change(screen.getByLabelText(/Preferred Date/i), {
            target: { value: "2099-05-12" },
        });
        fireEvent.change(screen.getByLabelText(/Preferred Time/i), {
            target: { value: "10:00" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Review & Submit Request/i }));

        expect(await screen.findByTestId("request-review-panel")).toBeInTheDocument();
        expect(screen.getByText(/Flexible \/ Quote on Inspection/i)).toBeInTheDocument();
        expect(screen.getByText("board.png")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Confirm & Submit Request/i }));

        await waitFor(() =>
            expect(createSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    category: "Electrician",
                    subcategory: "Inverter & Battery Setup",
                    serviceName: "Home Inverter & Tubular Battery Installation",
                    urgency: "SCHEDULED",
                    preferredDate: "2099-05-12",
                    budget: undefined,
                    attachments: [pngFile],
                })
            )
        );

        // Displays submission confirmation, REQUESTED booking, NO_MATCH banner & allows cancellation
        const confirmCard = await screen.findByTestId("request-confirmation-card");
        expect(confirmCard).toHaveTextContent("REQ-801");
        expect(confirmCard).toHaveTextContent("BK-801");
        expect(confirmCard).toHaveTextContent("REQUESTED");
        expect(await screen.findByTestId("no-match-notice-REQ-801")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Cancel Request/i }));
        await waitFor(() =>
            expect(cancelSpy).toHaveBeenCalledWith("REQ-801", "Cancelled from customer portal")
        );
        expect(await screen.findByText(/Request REQ-801 cancelled successfully\./i)).toBeInTheDocument();
    });
});
