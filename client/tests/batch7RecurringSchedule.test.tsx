// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { MySchedulePage } from "../src/pages/provider/MySchedulePage";
import type {
    ProviderProfileData,
    ProviderScheduleResponse,
} from "../src/features/provider/providerApi";
import * as providerApi from "../src/features/provider/providerApi";

const socketListeners = new Map<string, Array<(...args: any[]) => void>>();
const mockSocket = {
    on: vi.fn((event: string, cb: (...args: any[]) => void) => {
        const list = socketListeners.get(event) || [];
        list.push(cb);
        socketListeners.set(event, list);
    }),
    off: vi.fn(),
    disconnect: vi.fn(),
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
        mainCategory: "Home Care",
        additionalCategories: [],
        skills: [],
        yearsExperience: 5,
        serviceArea: "Salt Lake",
        workingStart: "08:00",
        workingEnd: "18:00",
        breakStart: null,
        breakEnd: null,
        serviceDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        isAvailable: true,
        kycStatus: "verified",
        averageRating: 4.9,
        totalReviews: 12,
        completedJobs: 30,
    },
} as unknown as ProviderProfileData;

const mockSchedule: ProviderScheduleResponse = {
    view: "daily",
    selectedDate: "2026-12-07",
    startDate: "2026-12-07",
    endDate: "2026-12-07",
    workingHours: {
        workingStart: "08:00",
        workingEnd: "18:00",
        breakStart: null,
        breakEnd: null,
        serviceDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        isAvailable: true,
        activeWindowHours: 10,
        availabilityStatus: "online",
        temporaryOffDate: null,
    },
    summary: {
        bookedJobsCount: 1,
        ongoingCommitmentsCount: 1,
        availableSlotsCount: 6,
        breakPeriodsCount: 0,
        unavailablePeriodsCount: 0,
        pendingOffersCount: 0,
    },
    pendingOffers: [],
    days: [
        {
            date: "2026-12-07",
            weekday: "Monday",
            dayStatus: "ACTIVE",
            unavailableReason: null,
            bookedJobsCount: 1,
            ongoingCommitmentsCount: 1,
            availableSlotsCount: 6,
            breakPeriodsCount: 0,
            unavailablePeriodsCount: 0,
            slots: [
                {
                    id: "ongoing-ENG-9001-2026-12-07",
                    date: "2026-12-07",
                    startTime: "09:00 AM",
                    endTime: "11:00 AM",
                    startMinutes: 540,
                    endMinutes: 660,
                    type: "ONGOING",
                    stage: "ONGOING",
                    engagementId: "ENG-9001",
                    agreedFrequency: "WEEKLY",
                    serviceName: "Recurring Home Care",
                    customerName: "Ananya Sen",
                    customerPhone: "9830011223",
                    location: "Sector V, Salt Lake",
                    contactUnlocked: true,
                    amount: 1200,
                },
                {
                    id: "booking-BK-1002",
                    date: "2026-12-07",
                    startTime: "02:00 PM",
                    endTime: "03:00 PM",
                    startMinutes: 840,
                    endMinutes: 900,
                    type: "BOOKED",
                    stage: "UPCOMING",
                    bookingId: "BK-1002",
                    bookingStatus: "PROVIDER_ACCEPTED",
                    serviceName: "Deep Cleaning",
                    customerName: "Rohan Roy",
                    customerPhone: "9830099887",
                    location: "New Town",
                    contactUnlocked: true,
                    amount: 800,
                },
            ],
        },
    ],
};

function renderPage() {
    return render(
        <MemoryRouter initialEntries={["/provider/schedule"]}>
            <Routes>
                <Route
                    element={
                        <Outlet
                            context={{
                                profile: mockProfile,
                                socketConnected: true,
                                setProfile: vi.fn(),
                            }}
                        />
                    }
                >
                    <Route path="/provider/schedule" element={<MySchedulePage />} />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

describe("Batch 7: Provider My Schedule Ongoing Commitments UI", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        socketListeners.clear();
        vi.spyOn(providerApi, "getProviderSchedule").mockResolvedValue(mockSchedule);
    });

    afterEach(() => {
        cleanup();
    });

    it("renders both ONGOING commitments and BOOKED one-time jobs in daily and weekly views", async () => {
        renderPage();

        await waitFor(() => {
            expect(screen.getByText("ENG-9001")).toBeInTheDocument();
        });

        expect(screen.getByText("Recurring Home Care")).toBeInTheDocument();
        expect(screen.getByText("WEEKLY")).toBeInTheDocument();
        expect(screen.getByText("Manage Engagement")).toHaveAttribute(
            "href",
            "/provider/ongoing-engagements"
        );
        expect(screen.getByText("BK-1002")).toBeInTheDocument();
        expect(screen.getByText("Deep Cleaning")).toBeInTheDocument();

        // Switch to Weekly View and verify Ongoing count pill and commitment card
        fireEvent.click(screen.getByRole("button", { name: "Weekly View" }));
        await waitFor(() => {
            expect(screen.getByText("1 Ongoing")).toBeInTheDocument();
        });
        expect(screen.getByText("1 Booked")).toBeInTheDocument();
    });
});
