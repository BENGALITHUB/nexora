// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as adminApi from "../src/features/admin/adminManagementApi";
import * as customerApi from "../src/features/customer/customerApi";
import * as providerApi from "../src/features/provider/providerApi";
import { ComplaintsPage } from "../src/pages/admin/ComplaintsPage";
import { CustomerSupportPage } from "../src/pages/customer/CustomerSupportPage";
import { HelpSupportPage } from "../src/pages/provider/HelpSupportPage";

vi.mock("../src/features/customer/chatSocket", () => ({
    createChatSocket: () => ({
        connected: false,
        on: vi.fn(),
        off: vi.fn(),
        emit: vi.fn(),
        disconnect: vi.fn(),
    }),
}));

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function renderWithOutlet(element: React.ReactElement, context: Record<string, unknown>) {
    return render(
        <MemoryRouter>
            <Routes>
                <Route path="/" element={<Outlet context={context} />}>
                    <Route index element={element} />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

describe("Help & Support File Attachments and Separate Per-Ticket Chatboxes", () => {
    it("allows Customer to attach files on ticket creation and use separate chatboxes per ticket", async () => {
        const tickets: customerApi.CustomerComplaintItem[] = [
            {
                id: "t1",
                ticketId: "TKT-1001",
                category: "CUSTOMER_ISSUE",
                subject: "First Ticket Subject",
                description: "First issue details",
                attachments: [
                    {
                        publicId: "att-1",
                        secureUrl: "https://example.com/photo.png",
                        resourceType: "image",
                        originalName: "photo.png",
                        mimeType: "image/png",
                    },
                ],
                status: "OPEN",
                createdAt: "2026-12-03T10:00:00.000Z",
            },
            {
                id: "t2",
                ticketId: "TKT-1002",
                category: "PAYMENT_DISPUTE",
                subject: "Second Ticket Subject",
                description: "Second issue details",
                attachments: [],
                status: "OPEN",
                createdAt: "2026-12-03T11:00:00.000Z",
            },
        ];

        vi.spyOn(customerApi, "getCustomerSupportTickets").mockResolvedValue(tickets);
        const createSpy = vi
            .spyOn(customerApi, "createComplaint")
            .mockResolvedValue({
                id: "t3",
                ticketId: "TKT-1003",
                category: "CUSTOMER_ISSUE",
                subject: "Attached Evidence Ticket",
                description: "See attached screenshot for proof.",
                attachments: [
                    {
                        publicId: "att-new",
                        secureUrl: "https://example.com/evidence.png",
                        resourceType: "image",
                        originalName: "evidence.png",
                        mimeType: "image/png",
                    },
                ],
                status: "OPEN",
                createdAt: "2026-12-03T12:00:00.000Z",
            });

        vi.spyOn(customerApi, "getCustomerTicketMessages").mockImplementation(
            async (ticketId) => [
                {
                    id: `m-${ticketId}`,
                    messageId: `msg-${ticketId}`,
                    ticketId,
                    senderId: "admin-1",
                    senderRole: "admin",
                    senderName: "Support Admin",
                    text: `Welcome to chat for ${ticketId}`,
                    attachments: [],
                    sentAt: "2026-12-03T12:05:00.000Z",
                },
            ]
        );
        const sendSpy = vi
            .spyOn(customerApi, "sendCustomerTicketMessage")
            .mockImplementation(async (ticketId, text) => ({
                id: `sent-${ticketId}`,
                messageId: `sent-msg-${ticketId}`,
                ticketId,
                senderId: "cust-1",
                senderRole: "customer",
                senderName: "Ananya Sen",
                text,
                attachments: [],
                sentAt: "2026-12-03T12:06:00.000Z",
            }));

        renderWithOutlet(<CustomerSupportPage />, {
            refreshData: vi.fn().mockResolvedValue(undefined),
            showToast: vi.fn(),
        });

        await screen.findByText("First Ticket Subject");

        // Fill form + attach file
        fireEvent.change(
            screen.getByPlaceholderText(/Plumber requested extra/i),
            { target: { value: "Attached Evidence Ticket" } }
        );
        fireEvent.change(
            screen.getByPlaceholderText(/Please provide specific details/i),
            { target: { value: "See attached screenshot for proof." } }
        );

        const file = new File(["pngbytes"], "evidence.png", { type: "image/png" });
        const fileInput = document.getElementById(
            "customer-ticket-attachments"
        ) as HTMLInputElement;
        fireEvent.change(fileInput, { target: { files: [file] } });
        expect(screen.getByText("evidence.png")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Submit Ticket/i }));

        await waitFor(() => {
            expect(createSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    subject: "Attached Evidence Ticket",
                    attachments: [file],
                })
            );
        });

        // Newly created ticket opens its own dedicated chatbox
        expect(
            await screen.findByText("Welcome to chat for TKT-1003")
        ).toBeInTheDocument();

        // Switch to TKT-1001 -> loads separate chatbox for TKT-1001 (TKT-1003 button now reads "Hide Chat")
        const chatButtons = screen.getAllByRole("button", { name: /Support Chat/i });
        fireEvent.click(chatButtons[0]);
        expect(
            await screen.findByText("Welcome to chat for TKT-1001")
        ).toBeInTheDocument();
        expect(screen.getByText("photo.png")).toBeInTheDocument();

        const box1 = screen.getByTestId("ticket-chatbox-TKT-1001");
        fireEvent.change(
            within(box1).getByLabelText("Support chat message for TKT-1001"),
            { target: { value: "Reply on TKT-1001" } }
        );
        fireEvent.click(within(box1).getByRole("button", { name: "Send" }));

        await waitFor(() => {
            expect(sendSpy).toHaveBeenCalledWith(
                "TKT-1001",
                "Reply on TKT-1001",
                []
            );
        });
    });

    it("supports file attachments and per-ticket chat in Provider Help & Support", async () => {
        vi.spyOn(providerApi, "getSupportTickets").mockResolvedValue([
            {
                id: "sup-1",
                ticketId: "TKT-2001",
                category: "PAYMENT_DISPUTE",
                subject: "UTR settlement inquiry",
                description: "Need UTR confirmation.",
                attachments: [],
                status: "OPEN",
                createdAt: "2026-12-03T10:00:00.000Z",
            },
        ]);
        const createProviderSpy = vi
            .spyOn(providerApi, "createSupportTicket")
            .mockResolvedValue({
                id: "sup-2",
                ticketId: "TKT-2002",
                category: "PAYMENT_DISPUTE",
                subject: "Bank passbook proof",
                description: "Attaching PDF statement.",
                attachments: [],
                status: "OPEN",
                createdAt: "2026-12-03T11:00:00.000Z",
            });
        vi.spyOn(providerApi, "getProviderTicketMessages").mockResolvedValue([
            {
                id: "pm-1",
                messageId: "pm-msg-1",
                ticketId: "TKT-2002",
                senderId: "admin-1",
                senderRole: "admin",
                senderName: "Admin Desk",
                text: "Checking your statement for TKT-2002",
                attachments: [],
                sentAt: "2026-12-03T11:05:00.000Z",
            },
        ]);

        render(
            <MemoryRouter>
                <HelpSupportPage />
            </MemoryRouter>
        );

        await screen.findByText("UTR settlement inquiry");

        fireEvent.change(
            screen.getByPlaceholderText(/UTR credit missing/i),
            { target: { value: "Bank passbook proof" } }
        );
        fireEvent.change(
            screen.getByPlaceholderText(/Describe the problem/i),
            { target: { value: "Attaching PDF statement." } }
        );
        const pdf = new File(["%PDF-1.4"], "statement.pdf", {
            type: "application/pdf",
        });
        fireEvent.change(
            document.getElementById("provider-ticket-attachments") as HTMLInputElement,
            { target: { files: [pdf] } }
        );

        fireEvent.click(screen.getByRole("button", { name: /Submit Ticket/i }));

        await waitFor(() => {
            expect(createProviderSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    subject: "Bank passbook proof",
                    attachments: [pdf],
                })
            );
        });

        expect(
            await screen.findByText("Checking your statement for TKT-2002")
        ).toBeInTheDocument();
    });

    it("lets Admin view attachments and chat separately inside each complaint in Platform Support", async () => {
        vi.spyOn(adminApi, "getAdminSupportTickets").mockResolvedValue([
            {
                id: "a1",
                ticketId: "TKT-3001",
                creatorId: "cust-1",
                creatorRole: "customer",
                creatorName: "Aarav Sharma",
                creatorEmail: "aarav@example.com",
                category: "CUSTOMER_ISSUE",
                subject: "Customer Ticket A",
                description: "Customer complaint body",
                attachments: [
                    {
                        publicId: "p1",
                        secureUrl: "https://example.com/damage.jpg",
                        resourceType: "image",
                        originalName: "damage.jpg",
                        mimeType: "image/jpeg",
                    },
                ],
                status: "OPEN",
                createdAt: "2026-12-03T10:00:00.000Z",
                messageCount: 1,
                unreadCount: 1,
            },
            {
                id: "a2",
                ticketId: "TKT-3002",
                creatorId: "prov-1",
                creatorRole: "provider",
                creatorName: "Biswajit Roy",
                creatorEmail: "biswajit@example.com",
                category: "PAYMENT_DISPUTE",
                subject: "Provider Ticket B",
                description: "Provider payout body",
                attachments: [],
                status: "OPEN",
                createdAt: "2026-12-03T11:00:00.000Z",
                messageCount: 1,
                unreadCount: 0,
            },
        ]);

        vi.spyOn(adminApi, "getAdminTicketMessages").mockImplementation(
            async (ticketId) => [
                {
                    id: `am-${ticketId}`,
                    messageId: `amsg-${ticketId}`,
                    ticketId,
                    senderId: "u1",
                    senderRole: "customer",
                    senderName: "Complainant",
                    text: `History for ${ticketId}`,
                    attachments: [],
                    sentAt: "2026-12-03T10:05:00.000Z",
                },
            ]
        );
        const adminSendSpy = vi
            .spyOn(adminApi, "sendAdminTicketMessage")
            .mockImplementation(async (ticketId, text) => ({
                id: `sent-${ticketId}`,
                messageId: `sent-msg-${ticketId}`,
                ticketId,
                senderId: "admin-1",
                senderRole: "admin",
                senderName: "Super Admin",
                text,
                attachments: [],
                sentAt: "2026-12-03T10:10:00.000Z",
            }));

        renderWithOutlet(<ComplaintsPage />, { showToast: vi.fn() });

        await screen.findByText("Customer Ticket A");
        expect(screen.getByText("Provider Ticket B")).toBeInTheDocument();

        const inspectButtons = screen.getAllByRole("button", {
            name: /Open Chat & Review/i,
        });
        fireEvent.click(inspectButtons[0]);

        expect(await screen.findByText("History for TKT-3001")).toBeInTheDocument();
        expect(screen.getByText("damage.jpg")).toBeInTheDocument();

        const adminBox1 = screen.getByTestId("ticket-chatbox-TKT-3001");
        fireEvent.change(
            within(adminBox1).getByLabelText("Support chat message for TKT-3001"),
            { target: { value: "Admin response for 3001" } }
        );
        fireEvent.click(within(adminBox1).getByRole("button", { name: "Send" }));

        await waitFor(() => {
            expect(adminSendSpy).toHaveBeenCalledWith(
                "TKT-3001",
                "Admin response for 3001",
                []
            );
        });

        fireEvent.click(screen.getByRole("button", { name: "Close Window" }));
        fireEvent.click(inspectButtons[1]);
        expect(await screen.findByText("History for TKT-3002")).toBeInTheDocument();
        expect(
            screen.queryByText("History for TKT-3001")
        ).not.toBeInTheDocument();
    });
});
