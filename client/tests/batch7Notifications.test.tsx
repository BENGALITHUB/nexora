// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route, Outlet } from "react-router-dom";
import { CustomerNotificationsPage } from "../src/pages/customer/CustomerNotificationsPage";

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

function LayoutShell() {
    return (
        <Outlet
            context={{
                refreshData: vi.fn().mockResolvedValue(undefined),
                showToast: vi.fn(),
            }}
        />
    );
}

describe("Batch 7: Customer Notification Centre UI (Pagination, Read, Deep Links & Realtime Socket)", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        listeners.clear();
        mockSocket.connected = false;
    });

    it("loads paginated notifications, handles mark-read & mark-all-read, and receives realtime & reconnect updates", async () => {
        const itemsPage1 = [
            {
                id: "n1",
                type: "BOOKING",
                title: "Booking Confirmed: BK-9001",
                message: "Subrata accepted your booking.",
                link: "/customer/bookings/BK-9001",
                read: false,
                emailEventType: "BOOKING_ACCEPTED",
                emailStatus: "SENT",
                createdAt: "2026-12-02T11:00:00.000Z",
            },
        ];

        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            const method = init?.method || "GET";
            if (url.includes("/customers/notifications/n1/read") && method === "PUT") {
                return { ok: true, json: async () => ({ success: true, data: { success: true } }) } as Response;
            }
            if (url.includes("/customers/notifications/read") && method === "PUT") {
                return { ok: true, json: async () => ({ success: true, data: { success: true } }) } as Response;
            }
            if (url.includes("/customers/notifications")) {
                return {
                    ok: true,
                    json: async () => ({
                        success: true,
                        data: {
                            items: itemsPage1,
                            total: 12,
                            unreadCount: 2,
                            page: 1,
                            limit: 10,
                            totalPages: 2,
                        },
                    }),
                } as Response;
            }
            return { ok: true, json: async () => ({ success: true, data: [] }) } as Response;
        });

        vi.stubGlobal("fetch", fetchMock);

        render(
            <MemoryRouter initialEntries={["/customer/notifications"]}>
                <Routes>
                    <Route path="/customer" element={<LayoutShell />}>
                        <Route path="notifications" element={<CustomerNotificationsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("Booking Confirmed: BK-9001")).toBeTruthy();
        });

        expect(screen.getByText(/Email: Sent/i)).toBeTruthy();
        expect(screen.getByRole("link", { name: /View Details/i }).getAttribute("href")).toBe(
            "/customer/bookings/BK-9001"
        );
        expect(screen.getByText(/Page 1 of 2/i)).toBeTruthy();

        // Mark single read
        fireEvent.click(screen.getByRole("button", { name: /^Mark read$/i }));
        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(([u]) =>
                    String(u).includes("/customers/notifications/n1/read")
                )
            ).toBe(true);
        });

        // Reconnect socket -> re-syncs notifications, then realtime notification arrives
        act(() => {
            mockSocket.connected = true;
            triggerSocket("connect");
        });
        await waitFor(() => {
            expect(screen.getByText("Booking Confirmed: BK-9001")).toBeTruthy();
        });

        act(() => {
            triggerSocket("notification:new", {
                id: "n2",
                type: "PAYMENT",
                title: "Payment Confirmed: BK-9001",
                message: "₹500 payment settled.",
                link: "/customer/payments",
                read: false,
                emailEventType: "PAYMENT_COMPLETED",
                emailStatus: "PENDING",
                createdAt: "2026-12-02T11:30:00.000Z",
            });
        });

        expect(screen.getByText("Payment Confirmed: BK-9001")).toBeTruthy();

        // Mark all read
        fireEvent.click(screen.getByRole("button", { name: /Mark All Read/i }));
        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(([u]) =>
                    String(u).includes("/customers/notifications/read")
                )
            ).toBe(true);
        });
    });
});
