// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { MySchedulePage } from "../src/pages/provider/MySchedulePage";
import type { ProviderProfileData, ProviderScheduleResponse } from "../src/features/provider/providerApi";

const socketListeners = new Map<string, Array<(...args: any[]) => void>>();
const mockSocket = {
    on: vi.fn((event: string, cb: (...args: any[]) => void) => {
        const list = socketListeners.get(event) || [];
        list.push(cb);
        socketListeners.set(event, list);
    }),
    off: vi.fn((event: string, cb: (...args: any[]) => void) => {
        const list = socketListeners.get(event) || [];
        socketListeners.set(
            event,
            list.filter((fn) => fn !== cb)
        );
    }),
    disconnect: vi.fn(),
    emitMock(event: string, ...args: any[]) {
        for (const cb of socketListeners.get(event) || []) {
            cb(...args);
        }
    },
};

vi.mock("../src/features/customer/chatSocket", () => ({
    createChatSocket: () => mockSocket,
}));

const mockProfile = {
    id: "prov-1",
    fullName: "Arjun Das",
    email: "arjun@example.com",
    mobile: "9832000111",
    role: "provider",
    status: "active",
    profilePhoto: "",
    bio: "",
    location: { address: "", city: "Kolkata", district: "", state: "WB", pinCode: "700001" },
    providerProfile: {
        mainCategory: "Electrician",
        additionalCategories: [],
        skills: [],
        yearsExperience: 4,
        serviceArea: "Kolkata",
        workingStart: "09:00",
        workingEnd: "12:00",
        breakStart: "11:00",
        breakEnd: "12:00",
        serviceDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        expectedCharges: 250,
        isAvailable: true,
        availabilityStatus: "available",
        emergencyJobsEnabled: false,
        temporaryOffDate: null,
        travelRadiusKm: 10,
        kycStatus: "verified",
        kycRemarks: null,
        identityDocumentType: "aadhaar",
        bankAccountName: "Arjun Das",
        bankAccountLast4: "",
        bankIfsc: "",
        bankName: "",
        todayBookingsCount: 1,
        completedJobsCount: 3,
        averageRating: 4.8,
        totalEarnings: 1200,
        pendingSettlements: 0,
    },
} as ProviderProfileData;

const dailySchedule: ProviderScheduleResponse = {
    view: "daily",
    selectedDate: "2026-12-03",
    startDate: "2026-12-03",
    endDate: "2026-12-03",
    workingHours: {
        workingStart: "09:00",
        workingEnd: "12:00",
        breakStart: "11:00",
        breakEnd: "12:00",
        serviceDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        isAvailable: true,
        availabilityStatus: "available",
        temporaryOffDate: null,
        activeWindowHours: 3,
    },
    summary: {
        bookedJobsCount: 1,
        availableSlotsCount: 1,
        breakPeriodsCount: 1,
        unavailablePeriodsCount: 0,
        pendingOffersCount: 1,
    },
    days: [
        {
            date: "2026-12-03",
            weekday: "Thursday",
            dayStatus: "ACTIVE",
            unavailableReason: null,
            bookedJobsCount: 1,
            availableSlotsCount: 1,
            breakPeriodsCount: 1,
            unavailablePeriodsCount: 0,
            slots: [
                {
                    id: "booking-BK-777",
                    date: "2026-12-03",
                    startTime: "09:00 AM",
                    endTime: "10:00 AM",
                    startMinutes: 540,
                    endMinutes: 600,
                    type: "BOOKED",
                    stage: "UPCOMING",
                    bookingStatus: "PROVIDER_ACCEPTED",
                    bookingId: "BK-777",
                    serviceName: "MCB Board Repair",
                    category: "Electrician",
                    customerName: "Suman Sen",
                    customerPhone: "+91 98000 55555",
                    location: "Salt Lake Sector V, Kolkata",
                    contactUnlocked: true,
                    distanceKm: 3.2,
                    amount: 500,
                },
                {
                    id: "open-2026-12-03-600",
                    date: "2026-12-03",
                    startTime: "10:00 AM",
                    endTime: "11:00 AM",
                    startMinutes: 600,
                    endMinutes: 660,
                    type: "AVAILABLE",
                },
                {
                    id: "break-2026-12-03",
                    date: "2026-12-03",
                    startTime: "11:00 AM",
                    endTime: "12:00 PM",
                    startMinutes: 660,
                    endMinutes: 720,
                    type: "BREAK",
                    reason: "Configured Break Interval",
                },
            ],
        },
    ],
    pendingOffers: [
        {
            id: "OFF-99",
            serviceName: "Inverter Battery Setup",
            category: "Electrician",
            requestedDate: "2026-12-03",
            preferredTime: "03:00 PM",
            urgency: "TODAY",
            locality: "Kolkata",
            distanceKm: 4.1,
            budget: 650,
            expiresAt: "2026-12-03T16:00:00.000Z",
        },
    ],
};

describe("Batch 1: Dynamic Provider Schedule UI", () => {
    afterEach(() => {
        cleanup();
    });

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("renders daily schedule, dynamic intervals, Open Job Dossier link, pending offers, and switches to weekly view", async () => {
        const weeklySchedule: ProviderScheduleResponse = {
            ...dailySchedule,
            view: "weekly",
            startDate: "2026-11-30",
            endDate: "2026-12-06",
            days: [
                dailySchedule.days[0],
                {
                    date: "2026-12-06",
                    weekday: "Sunday",
                    dayStatus: "DAY_OFF",
                    unavailableReason: "Configured off-day (Sunday)",
                    bookedJobsCount: 0,
                    availableSlotsCount: 0,
                    breakPeriodsCount: 0,
                    unavailablePeriodsCount: 1,
                    slots: [],
                },
            ],
        };

        globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
            const isWeekly = String(url).includes("view=weekly");
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    success: true,
                    data: isWeekly ? weeklySchedule : dailySchedule,
                }),
            } as Response;
        });

        const Wrapper = () => <Outlet context={{ profile: mockProfile }} />;

        render(
            <MemoryRouter initialEntries={["/provider/schedule"]}>
                <Routes>
                    <Route element={<Wrapper />}>
                        <Route path="/provider/schedule" element={<MySchedulePage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("MCB Board Repair")).toBeInTheDocument();
        });

        expect(screen.getByText("BK-777")).toBeInTheDocument();
        expect(screen.getByText("+91 98000 55555")).toBeInTheDocument();
        expect(screen.getByText("Salt Lake Sector V, Kolkata")).toBeInTheDocument();
        expect(screen.getByText("3.2 km away")).toBeInTheDocument();
        expect(screen.getByText("Configured Break Interval")).toBeInTheDocument();
        expect(screen.getByText("Pending Service Offers (1)")).toBeInTheDocument();
        expect(screen.getByText("Inverter Battery Setup")).toBeInTheDocument();

        const dossierLink = screen.getByRole("link", { name: /Open Job Dossier/i });
        expect(dossierLink).toHaveAttribute("href", "/provider/bookings?id=BK-777");

        // Switch to Weekly View
        fireEvent.click(screen.getByRole("button", { name: /Weekly View/i }));
        await waitFor(() => {
            expect(screen.getByText("Configured off-day (Sunday)")).toBeInTheDocument();
        });
    });

    it("shows error state with Retry button when schedule fetch fails", async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: false,
            status: 500,
            json: async () => ({
                success: false,
                error: { code: "SERVER_ERROR", message: "Database timeout" },
            }),
        } as Response);

        const Wrapper = () => <Outlet context={{ profile: mockProfile }} />;

        render(
            <MemoryRouter initialEntries={["/provider/schedule"]}>
                <Routes>
                    <Route element={<Wrapper />}>
                        <Route path="/provider/schedule" element={<MySchedulePage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByRole("alert")).toHaveTextContent("Database timeout");
        });
        expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();
    });

    it("subscribes to provider:schedule-updated via Socket.IO, refreshes on events & reconnect, and shows REST fallback when disconnected", async () => {
        socketListeners.clear();
        let fetchCount = 0;

        globalThis.fetch = vi.fn().mockImplementation(async () => {
            fetchCount += 1;
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    success: true,
                    data: dailySchedule,
                }),
            } as Response;
        });

        const Wrapper = () => <Outlet context={{ profile: mockProfile }} />;

        render(
            <MemoryRouter initialEntries={["/provider/schedule"]}>
                <Routes>
                    <Route element={<Wrapper />}>
                        <Route path="/provider/schedule" element={<MySchedulePage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("MCB Board Repair")).toBeInTheDocument();
        });
        const initialCount = fetchCount;

        // Socket connects -> Live Sync badge appears
        mockSocket.emitMock("connect");
        await waitFor(() => {
            expect(screen.getByText("Live Sync")).toBeInTheDocument();
        });

        // Emit schedule update event -> debounced silent refresh triggers
        mockSocket.emitMock("provider:schedule-updated", {
            reason: "AVAILABILITY_CHANGED",
        });

        await waitFor(() => {
            expect(fetchCount).toBeGreaterThan(initialCount);
        });

        // Disconnect -> REST fallback badge appears; reconnect -> refreshes again
        const countBeforeDisconnect = fetchCount;
        mockSocket.emitMock("disconnect");
        await waitFor(() => {
            expect(screen.getByText("Auto-Sync (REST)")).toBeInTheDocument();
        });

        mockSocket.emitMock("connect");
        await waitFor(() => {
            expect(screen.getByText("Live Sync")).toBeInTheDocument();
            expect(fetchCount).toBeGreaterThan(countBeforeDisconnect);
        });
    });
});
