// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ServiceRequestsPage } from "../src/pages/customer/ServiceRequestsPage";
import { OngoingEnquiriesPage } from "../src/pages/customer/OngoingEnquiriesPage";
import { OngoingEngagementsPage } from "../src/pages/customer/OngoingEngagementsPage";

const socketHandlers: Record<string, Array<(payload?: any) => void>> = {};
const mockSocket = {
    on: vi.fn((event: string, fn: (payload?: any) => void) => {
        socketHandlers[event] = socketHandlers[event] || [];
        socketHandlers[event].push(fn);
    }),
    off: vi.fn((event: string, fn: (payload?: any) => void) => {
        socketHandlers[event] = (socketHandlers[event] || []).filter((f) => f !== fn);
    }),
    disconnect: vi.fn(),
};

vi.mock("../src/features/customer/chatSocket", () => ({
    createChatSocket: () => mockSocket,
}));

describe("Batch 4: Customer Ongoing Service Enquiry & Engagement Dashboard", () => {
    afterEach(() => {
        cleanup();
    });

    beforeEach(() => {
        vi.restoreAllMocks();
        for (const k of Object.keys(socketHandlers)) delete socketHandlers[k];
        mockSocket.on.mockClear();
        mockSocket.off.mockClear();
        mockSocket.disconnect.mockClear();
    });

    it("shows One-Time vs Ongoing service selection on ServiceRequestsPage without altering One-Time flow", async () => {
        vi.spyOn(globalThis, "fetch").mockResolvedValue({
            ok: true,
            json: async () => ({ success: true, data: [] }),
        } as Response);

        render(
            <MemoryRouter initialEntries={["/customer/requests"]}>
                <Routes>
                    <Route path="/customer/requests" element={<ServiceRequestsPage />} />
                </Routes>
            </MemoryRouter>
        );

        expect(screen.getByText(/One-Time \/ Immediate Service/i)).toBeInTheDocument();
        const ongoingLink = screen.getByRole("link", { name: /Ongoing \/ Long-Term Service/i });
        expect(ongoingLink).toHaveAttribute("href", "/customer/ongoing-enquiries?create=1");
        expect(screen.getByText(/On-Demand Service Requests/i)).toBeInTheDocument();
    });

    it("validates FIXED vs INDEFINITE durations and submits BROADCAST & DIRECT ongoing enquiries", async () => {
        const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
            const url = String(input);
            if (url.includes("/ongoing-enquiries/customer")) {
                return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
            }
            if (url.endsWith("/categories")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: [{ id: "cat-elec", name: "Electrician", slug: "electrician", icon: "Zap", description: "", startingPrice: 200, subcategories: [], active: true, order: 1 }],
                    }),
                } as Response;
            }
            if (url.includes("/locations/addresses")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: [{ addressId: "addr-1", label: "Home", addressLine: "12 Station Rd", area: "Sadar", city: "Cooch Behar", pinCode: "736101", isDefault: true }],
                    }),
                } as Response;
            }
            if (url.includes("/matching/professionals")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: [
                            {
                                id: "6b06ffee91607ff62e646310",
                                fullName: "Monidip Mukherjee",
                                profilePhoto: "",
                                mainCategory: "Electrician",
                                yearsExperience: 5,
                                averageRating: 4.9,
                                reviewCount: 12,
                                serviceArea: "Sadar",
                                kycVerified: true,
                                acceptingOngoingEnquiries: true,
                            },
                        ],
                    }),
                } as Response;
            }
            if (url.endsWith("/ongoing-enquiries") && init?.method === "POST") {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: {
                            enquiry: {
                                _id: "e1",
                                enquiryId: "ONQ-1001",
                                serviceName: "Electrician",
                                description: "Weekly preventive electrical maintenance.",
                                location: { address: "12 Station Rd", locality: "Sadar", pinCode: "736101" },
                                frequency: "WEEKLY",
                                durationType: "INDEFINITE",
                                startDate: "2026-12-10",
                                preferredDays: ["Monday"],
                                preferredTimeWindow: "10:00 - 12:00",
                                dispatchMode: "BROADCAST",
                                status: "OPEN",
                                expiresAt: "2026-12-17T00:00:00.000Z",
                                extensionCount: 0,
                                createdAt: "2026-12-03T00:00:00.000Z",
                                updatedAt: "2026-12-03T00:00:00.000Z",
                            },
                            invitedCount: 2,
                        },
                    }),
                } as Response;
            }
            if (url.includes("/ongoing-enquiries/ONQ-1001")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: {
                            enquiry: {
                                _id: "e1",
                                enquiryId: "ONQ-1001",
                                serviceName: "Electrician",
                                description: "Weekly preventive electrical maintenance.",
                                location: { address: "12 Station Rd", locality: "Sadar", pinCode: "736101" },
                                frequency: "WEEKLY",
                                durationType: "INDEFINITE",
                                startDate: "2026-12-10",
                                preferredDays: ["Monday"],
                                preferredTimeWindow: "10:00 - 12:00",
                                dispatchMode: "BROADCAST",
                                status: "OPEN",
                                expiresAt: "2026-12-17T00:00:00.000Z",
                                extensionCount: 0,
                                createdAt: "2026-12-03T00:00:00.000Z",
                                updatedAt: "2026-12-03T00:00:00.000Z",
                            },
                            responses: [],
                        },
                    }),
                } as Response;
            }
            return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
        });

        render(
            <MemoryRouter initialEntries={["/customer/ongoing-enquiries?create=1"]}>
                <OngoingEnquiriesPage />
            </MemoryRouter>
        );

        await waitFor(() =>
            expect(screen.getByText(/Create Ongoing Service Enquiry/i)).toBeInTheDocument()
        );

        // Conditional FIXED validation
        fireEvent.change(screen.getByLabelText("Duration Type"), {
            target: { value: "FIXED" },
        });
        expect(screen.getByLabelText("End Date")).toBeInTheDocument();

        fireEvent.change(screen.getByPlaceholderText(/Describe scope/i), {
            target: { value: "Weekly preventive electrical maintenance." },
        });
        fireEvent.change(screen.getByLabelText("Preferred Start Date"), {
            target: { value: "2026-12-10" },
        });
        fireEvent.change(screen.getByPlaceholderText("Full street address *"), {
            target: { value: "12 Station Rd" },
        });
        fireEvent.change(screen.getByPlaceholderText("Locality / Area *"), {
            target: { value: "Sadar" },
        });
        fireEvent.change(screen.getByPlaceholderText("PIN *"), {
            target: { value: "736101" },
        });

        fireEvent.click(screen.getByRole("button", { name: /Submit Ongoing Enquiry/i }));
        expect(
            await screen.findByText(/End date is required for fixed-duration ongoing enquiries/i)
        ).toBeInTheDocument();

        // Switch to INDEFINITE + test DIRECT eligible provider fetch, then BROADCAST submit
        fireEvent.change(screen.getByLabelText("Duration Type"), {
            target: { value: "INDEFINITE" },
        });
        expect(screen.queryByLabelText("End Date")).not.toBeInTheDocument();

        fireEvent.click(screen.getByText(/Invite a Specific Provider/i));
        await waitFor(() =>
            expect(screen.getByText(/Monidip Mukherjee/i)).toBeInTheDocument()
        );

        fireEvent.click(screen.getByText(/Find Providers for Me/i));
        fireEvent.click(screen.getByRole("button", { name: /Submit Ongoing Enquiry/i }));

        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(
                    ([u, init]) => String(u).endsWith("/ongoing-enquiries") && init?.method === "POST"
                )
            ).toBe(true);
        });
    });

    it("compares proposals, restricts Select Provider to PROPOSAL_SUBMITTED, confirms selection, handles controls & Socket.IO", async () => {
        const enquiriesPayload = [
            {
                _id: "e1",
                enquiryId: "ONQ-5001",
                serviceName: "Office Electrical Maintenance",
                description: "Weekly checkup",
                location: { address: "12 Station Rd", locality: "Sadar", pinCode: "736101" },
                frequency: "WEEKLY",
                durationType: "INDEFINITE",
                startDate: "2026-12-10",
                preferredDays: ["Monday"],
                preferredTimeWindow: "10:00 - 12:00",
                dispatchMode: "BROADCAST",
                status: "RESPONSES_RECEIVED",
                expiresAt: "2026-12-17T00:00:00.000Z",
                extensionCount: 0,
                createdAt: "2026-12-03T00:00:00.000Z",
                updatedAt: "2026-12-03T00:00:00.000Z",
                responseSummary: { totalInvited: 2, interestedCount: 1, proposalCount: 1 },
            },
        ];

        const detailPayload = {
            enquiry: enquiriesPayload[0],
            responses: [
                {
                    _id: "resp-1",
                    responseId: "RESP-1",
                    enquiryObjectId: "e1",
                    providerId: {
                        _id: "p1",
                        fullName: "Monidip Mukherjee",
                        providerProfile: {
                            mainCategory: "Electrician",
                            kycStatus: "verified",
                            averageRating: 4.9,
                            yearsExperience: 6,
                        },
                    },
                    status: "PROPOSAL_SUBMITTED",
                    proposedRate: 2200,
                    pricingBasis: "PER_MONTH",
                    proposedSchedule: "Mondays 10 AM",
                    proposedStartDate: "2026-12-10",
                    termsAndConditions: "Standard monthly preventive checkup.",
                },
                {
                    _id: "resp-2",
                    responseId: "RESP-2",
                    enquiryObjectId: "e1",
                    providerId: { _id: "p2", fullName: "Other Provider" },
                    status: "INTERESTED",
                    message: "Interested, preparing quote",
                },
            ],
        };

        const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
            const url = String(input);
            if (url.includes("/ongoing-enquiries/customer")) {
                return { ok: true, json: async () => ({ success: true, data: enquiriesPayload }) } as Response;
            }
            if (url.includes("/ongoing-enquiries/ONQ-5001/select-proposal") && init?.method === "POST") {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: {
                            enquiry: { ...enquiriesPayload[0], status: "ENGAGEMENT_CREATED" },
                            engagement: {
                                _id: "eng-1",
                                engagementId: "ENG-9001",
                                agreedPrice: 2200,
                                pricingBasis: "PER_MONTH",
                                status: "ACTIVE",
                            },
                        },
                    }),
                } as Response;
            }
            if (url.includes("/ongoing-enquiries/ONQ-5001/extend")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: { ...enquiriesPayload[0], extensionCount: 1 },
                    }),
                } as Response;
            }
            if (url.includes("/ongoing-enquiries/ONQ-5001")) {
                return { ok: true, json: async () => ({ success: true, data: detailPayload }) } as Response;
            }
            return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
        });

        const { unmount } = render(
            <MemoryRouter initialEntries={["/customer/ongoing-enquiries"]}>
                <OngoingEnquiriesPage />
            </MemoryRouter>
        );

        await waitFor(() => expect(screen.getByText("ONQ-5001")).toBeInTheDocument());
        fireEvent.click(screen.getByText("ONQ-5001"));

        await waitFor(() => expect(screen.getByText("Monidip Mukherjee")).toBeInTheDocument());
        // Only 1 Select Provider button (for PROPOSAL_SUBMITTED, not INTERESTED)
        const selectButtons = screen.getAllByRole("button", { name: /Select Provider/i });
        expect(selectButtons).toHaveLength(1);

        // Extend deadline
        fireEvent.click(screen.getByRole("button", { name: /Extend Deadline/i }));
        await waitFor(() =>
            expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/extend"))).toBe(true)
        );

        // Socket.IO event triggers refresh
        const callsBefore = fetchMock.mock.calls.length;
        socketHandlers["ongoing:proposal-received"]?.forEach((fn) => fn({ enquiryId: "ONQ-5001" }));
        await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(callsBefore));

        // Open selection confirmation dialog & confirm
        fireEvent.click(selectButtons[0]);
        expect(screen.getByText(/Confirm Provider Selection/i)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Confirm & Create Engagement/i }));

        await waitFor(() =>
            expect(screen.getByText(/Engagement Confirmed: ENG-9001/i)).toBeInTheDocument()
        );

        unmount();
        expect(mockSocket.disconnect).toHaveBeenCalled();
    });

    it("renders OngoingEngagementsPage and updates engagement status", async () => {
        const eng = {
            _id: "eng-1",
            engagementId: "ENG-7001",
            enquiryObjectId: "e1",
            selectedResponseObjectId: "r1",
            customerId: "c1",
            providerId: "p1",
            serviceSnapshot: {
                categoryId: "cat-elec",
                categoryName: "Electrician",
                serviceName: "Office Electrical Maintenance",
                description: "Weekly checkup",
                location: { address: "12 Station Rd", locality: "Sadar", pinCode: "736101" },
            },
            agreedPrice: 2200,
            pricingBasis: "PER_MONTH",
            agreedFrequency: "WEEKLY",
            recurringSchedule: { preferredDays: ["Monday"], preferredTimeWindow: "10:00 - 12:00" },
            startDate: "2026-12-10",
            durationType: "INDEFINITE",
            status: "ACTIVE",
            statusHistory: [],
            createdAt: "2026-12-03T00:00:00.000Z",
            updatedAt: "2026-12-03T00:00:00.000Z",
        };

        const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
            const url = String(input);
            if (url.includes("/ongoing-engagements/ENG-7001/status") && init?.method === "PATCH") {
                return {
                    ok: true,
                    json: async () => ({ success: true, data: { ...eng, status: "PAUSED" } }),
                } as Response;
            }
            return { ok: true, json: async () => ({ success: true, data: [eng] }) } as Response;
        });

        render(
            <MemoryRouter initialEntries={["/customer/ongoing-engagements"]}>
                <OngoingEngagementsPage />
            </MemoryRouter>
        );

        await waitFor(() => expect(screen.getByText("ENG-7001")).toBeInTheDocument());
        fireEvent.click(screen.getByRole("button", { name: /^Pause$/i }));

        await waitFor(() =>
            expect(
                fetchMock.mock.calls.some(
                    ([u, init]) => String(u).includes("/ongoing-engagements/ENG-7001/status") && init?.method === "PATCH"
                )
            ).toBe(true)
        );
    });
});
