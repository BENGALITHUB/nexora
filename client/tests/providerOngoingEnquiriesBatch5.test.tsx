// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { ProviderOngoingEnquiriesPage } from "../src/pages/provider/ProviderOngoingEnquiriesPage";
import { ProviderProposalsPage } from "../src/pages/provider/ProviderProposalsPage";
import { ProviderOngoingEngagementsPage } from "../src/pages/provider/ProviderOngoingEngagementsPage";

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

describe("Batch 5: Provider Ongoing Service Enquiries Dashboard", () => {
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

    it("toggles independent Accepting Ongoing Enquiries preference even when offline", async () => {
        const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
            const url = String(input);
            if (url.endsWith("/providers/profile") && init?.method === "PUT") {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: { providerProfile: { acceptingOngoingEnquiries: true } },
                    }),
                } as Response;
            }
            return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
        });

        render(
            <MemoryRouter initialEntries={["/provider/ongoing-enquiries"]}>
                <Routes>
                    <Route
                        element={
                            <Outlet
                                context={{
                                    profile: {
                                        providerProfile: {
                                            isAvailable: false,
                                            acceptingOngoingEnquiries: false,
                                        },
                                    },
                                    showToast: vi.fn(),
                                    refreshData: vi.fn().mockResolvedValue(undefined),
                                }}
                            />
                        }
                    >
                        <Route path="/provider/ongoing-enquiries" element={<ProviderOngoingEnquiriesPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        const toggle = screen.getByRole("switch", { name: /Accepting Ongoing Enquiries/i });
        expect(toggle).toHaveAttribute("aria-checked", "false");
        fireEvent.click(toggle);

        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(
                    ([u, init]) => String(u).endsWith("/providers/profile") && init?.method === "PUT"
                )
            ).toBe(true);
            expect(toggle).toHaveAttribute("aria-checked", "true");
        });
    });

    it("displays assigned enquiries, fetches time-limited attachment URLs, submits & updates proposals, and handles Socket.IO", async () => {
        const feed = [
            {
                response: {
                    _id: "r1",
                    responseId: "RESP-1",
                    enquiryObjectId: "e1",
                    providerId: "p1",
                    status: "INVITED",
                    proposalHistory: [],
                    createdAt: "2026-12-03T00:00:00.000Z",
                    updatedAt: "2026-12-03T00:00:00.000Z",
                },
                enquiry: {
                    _id: "e1",
                    enquiryId: "ONQ-8001",
                    categoryName: "Electrician",
                    serviceName: "Office Electrical Maintenance",
                    description: "Weekly checkup of panel",
                    attachments: [
                        {
                            attachmentId: "0",
                            publicId: "nexora/requests/panel",
                            resourceType: "image",
                            originalName: "panel.png",
                        },
                    ],
                    location: { locality: "Sadar", city: "Cooch Behar", pinCode: "736101" },
                    frequency: "WEEKLY",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-10",
                    preferredDays: ["Monday"],
                    preferredTimeWindow: "10:00 - 12:00",
                    dispatchMode: "BROADCAST",
                    status: "OPEN",
                    expiresAt: "2026-12-17T00:00:00.000Z",
                    createdAt: "2026-12-03T00:00:00.000Z",
                    updatedAt: "2026-12-03T00:00:00.000Z",
                },
            },
        ];

        const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
        const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
            const url = String(input);
            if (url.includes("/ongoing-enquiries/ONQ-8001/attachments/0")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: { url: "https://api.cloudinary.com/v1_1/demo/download?expires_at=9999999999" },
                    }),
                } as Response;
            }
            if (url.includes("/ongoing-enquiries/ONQ-8001/interest") && init?.method === "POST") {
                return { ok: true, json: async () => ({ success: true, data: { ...feed[0].response, status: "INTERESTED" } }) } as Response;
            }
            if (url.includes("/ongoing-enquiries/ONQ-8001/proposal") && init?.method === "POST") {
                return { ok: true, json: async () => ({ success: true, data: { ...feed[0].response, status: "PROPOSAL_SUBMITTED" } }) } as Response;
            }
            if (url.includes("/ongoing-enquiries/provider")) {
                return { ok: true, json: async () => ({ success: true, data: feed }) } as Response;
            }
            return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
        });

        const { unmount } = render(
            <MemoryRouter initialEntries={["/provider/ongoing-enquiries"]}>
                <ProviderOngoingEnquiriesPage />
            </MemoryRouter>
        );

        await waitFor(() => expect(screen.getByText("ONQ-8001")).toBeInTheDocument());
        fireEvent.click(screen.getByText("ONQ-8001"));

        // Attachment opens via authorized endpoint
        await waitFor(() => expect(screen.getByText("panel.png")).toBeInTheDocument());
        fireEvent.click(screen.getByText("panel.png"));
        await waitFor(() =>
            expect(openSpy).toHaveBeenCalledWith(
                expect.stringContaining("expires_at="),
                "_blank",
                "noopener,noreferrer"
            )
        );

        // Express Interest
        fireEvent.click(screen.getByRole("button", { name: /Express Interest/i }));
        await waitFor(() =>
            expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/interest"))).toBe(true)
        );

        // Submit Proposal (with summary step)
        fireEvent.click(screen.getByRole("button", { name: /Submit Proposal/i }));
        fireEvent.change(screen.getByLabelText("Proposed Rate"), { target: { value: "2500" } });
        fireEvent.change(screen.getByLabelText("Expected Start Date"), { target: { value: "2026-12-10" } });
        fireEvent.change(screen.getByLabelText("Proposed Schedule"), { target: { value: "Mondays 10 AM" } });
        fireEvent.change(screen.getByLabelText("Terms and Conditions"), { target: { value: "Includes routine inspection." } });
        fireEvent.click(screen.getByRole("button", { name: /Review Proposal Summary/i }));
        fireEvent.click(screen.getByRole("button", { name: /Confirm & Submit Proposal/i }));

        await waitFor(() =>
            expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/proposal"))).toBe(true)
        );

        // Socket.IO triggers REST refresh
        const beforeSocket = fetchMock.mock.calls.length;
        socketHandlers["ongoing:enquiry-new"]?.forEach((fn) => fn({ enquiryId: "ONQ-9999" }));
        await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(beforeSocket));

        unmount();
        expect(mockSocket.disconnect).toHaveBeenCalled();
    });

    it("renders ProviderProposalsPage and ProviderOngoingEngagementsPage with authorized role controls only", async () => {
        const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
            const url = String(input);
            if (url.includes("/ongoing-enquiries/provider/history")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: [
                            {
                                response: {
                                    _id: "r1",
                                    responseId: "RESP-1",
                                    status: "SELECTED",
                                    proposedRate: 2500,
                                    pricingBasis: "PER_MONTH",
                                    proposalSubmittedAt: "2026-12-03T00:00:00.000Z",
                                    updatedAt: "2026-12-03T00:00:00.000Z",
                                    proposalHistory: [],
                                },
                                enquiry: { enquiryId: "ONQ-8001", serviceName: "Office Electrical Maintenance" },
                            },
                        ],
                    }),
                } as Response;
            }
            if (url.includes("/ongoing-engagements/provider")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: [
                            {
                                _id: "eng-1",
                                engagementId: "ENG-8001",
                                customerId: { _id: "c1", fullName: "Siraj Ali", mobile: "+918116245321" },
                                serviceSnapshot: {
                                    serviceName: "Office Electrical Maintenance",
                                    location: { address: "12 Station Rd", locality: "Sadar", pinCode: "736101" },
                                },
                                agreedPrice: 2500,
                                pricingBasis: "PER_MONTH",
                                agreedFrequency: "WEEKLY",
                                recurringSchedule: { preferredTimeWindow: "10:00 - 12:00" },
                                startDate: "2026-12-10",
                                durationType: "INDEFINITE",
                                status: "ACTIVE",
                                statusHistory: [],
                            },
                        ],
                    }),
                } as Response;
            }
            return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
        });

        render(
            <MemoryRouter initialEntries={["/provider/proposals"]}>
                <ProviderProposalsPage />
            </MemoryRouter>
        );
        await waitFor(() => expect(screen.getByText("ONQ-8001")).toBeInTheDocument());
        cleanup();

        render(
            <MemoryRouter initialEntries={["/provider/ongoing-engagements"]}>
                <ProviderOngoingEngagementsPage />
            </MemoryRouter>
        );
        await waitFor(() => expect(screen.getByText("ENG-8001")).toBeInTheDocument());
        expect(screen.getByText(/Siraj Ali/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /^Pause$/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /^Terminate$/i })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Mark Completed/i })).not.toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalled();
    });
});
