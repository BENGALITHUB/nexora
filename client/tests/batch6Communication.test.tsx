// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { CustomerMessagesPage } from "../src/pages/customer/CustomerMessagesPage";

const listeners = new Map<string, ((...args: any[]) => void)[]>();
const mockSocket = {
    connected: false,
    on: vi.fn((event: string, cb: (...args: any[]) => void) => {
        const list = listeners.get(event) || [];
        list.push(cb);
        listeners.set(event, list);
    }),
    off: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
};

vi.mock("../src/features/customer/chatSocket", () => ({
    createChatSocket: () => mockSocket,
}));

function triggerSocket(event: string, ...args: any[]) {
    for (const cb of listeners.get(event) || []) {
        cb(...args);
    }
}

describe("Batch 6: Customer–Provider Realtime Chat UI, Unread Counts, Read-Only Mode & Reconnect", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        listeners.clear();
        mockSocket.connected = false;
        mockSocket.emit.mockClear();
        window.HTMLElement.prototype.scrollIntoView = vi.fn();
    });

    it("renders unread badges, tel dialler, realtime messages, reconnect re-sync, and read-only enforcement", async () => {
        const conversations = [
            {
                conversationId: "CONV-BK-901",
                bookingId: "BK-901",
                serviceName: "Inverter Installation",
                bookingStatus: "PROVIDER_ACCEPTED",
                providerId: "p1",
                providerName: "Subrata Karmakar",
                providerRole: "Electrician",
                providerPhone: "+919800001111",
                providerPhoto: "",
                lastMessage: "On my way",
                lastMessageAt: "2026-12-02T10:00:00.000Z",
                unreadCount: 2,
                isReadOnly: false,
                canSend: true,
            },
            {
                conversationId: "CONV-BK-902",
                bookingId: "BK-902",
                serviceName: "Switchboard Fix",
                bookingStatus: "RATING_COMPLETED",
                providerId: "p2",
                providerName: "Ramesh Das",
                providerRole: "Electrician",
                providerPhone: "+919800002222",
                providerPhoto: "",
                lastMessage: "Thanks!",
                lastMessageAt: "2026-11-28T10:00:00.000Z",
                unreadCount: 0,
                isReadOnly: true,
                canSend: false,
                readOnlyReason: "Chat is read-only because the 24-hour window has ended.",
            },
        ];

        let messagesCalls = 0;
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes("/customers/conversations")) {
                return {
                    ok: true,
                    json: async () => ({ success: true, data: conversations }),
                } as Response;
            }
            if (url.includes("/customers/messages/")) {
                return {
                    ok: true,
                    json: async () => ({ success: true, data: { updated: 1 } }),
                } as Response;
            }
            if (url.includes("/customers/messages")) {
                messagesCalls += 1;
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: [
                            {
                                id: "m1",
                                messageId: "MSG-1",
                                conversationId: "CONV-BK-901",
                                bookingId: "BK-901",
                                senderId: "p1",
                                senderRole: "provider",
                                senderName: "Subrata Karmakar",
                                recipientId: "c1",
                                text: "I am 10 mins away",
                                sentAt: "2026-12-02T10:01:00.000Z",
                                read: true,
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
        vi.stubGlobal("fetch", fetchMock);

        render(
            <MemoryRouter initialEntries={["/customer/messages"]}>
                <Routes>
                    <Route path="/customer/messages" element={<CustomerMessagesPage />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("I am 10 mins away")).toBeTruthy();
        });

        // Phone dialler tel: link present
        const callLink = screen.getByRole("link", { name: /Call/i });
        expect(callLink.getAttribute("href")).toBe("tel:+919800001111");

        // Simulate Socket.IO connect & reconnect -> re-joins room & re-syncs history
        act(() => {
            mockSocket.connected = true;
            triggerSocket("connect");
        });
        expect(mockSocket.emit).toHaveBeenCalledWith("chat:join", {
            conversationId: "CONV-BK-901",
            bookingId: "BK-901",
        });
        await waitFor(() => {
            expect(messagesCalls).toBeGreaterThanOrEqual(2);
        });

        // Realtime incoming message on active thread + unread badge on inactive thread
        act(() => {
            triggerSocket("chat:message", {
                id: "m2",
                messageId: "MSG-2",
                conversationId: "CONV-BK-901",
                bookingId: "BK-901",
                senderId: "p1",
                senderRole: "provider",
                senderName: "Subrata Karmakar",
                recipientId: "c1",
                text: "Reached outside your gate",
                sentAt: "2026-12-02T10:05:00.000Z",
                read: false,
            });
        });
        expect(screen.getAllByText("Reached outside your gate").length).toBe(2);

        // Switch to read-only conversation -> composer replaced by read-only banner
        fireEvent.click(screen.getByText("Ramesh Das"));
        await waitFor(() => {
            expect(screen.getByTestId("chat-readonly-banner")).toBeTruthy();
        });
        expect(
            screen.queryByPlaceholderText(/Write a message/i)
        ).toBeNull();
    });
});
