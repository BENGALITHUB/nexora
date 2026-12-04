// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { AvailabilityPage } from "../src/pages/provider/AvailabilityPage";
import type { ProviderProfileData } from "../src/features/provider/providerApi";

const baseProfile = {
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
        workingEnd: "18:00",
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
        todayBookingsCount: 0,
        completedJobsCount: 0,
        averageRating: 0,
        totalEarnings: 0,
        pendingSettlements: 0,
    },
} as ProviderProfileData;

describe("Batch 2: Provider Working Hours & Availability UI", () => {
    beforeEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it("allows configuring weekday hours, breaks, exceptions, validates invalid intervals, and surfaces 409 booking conflicts", async () => {
        const setProfile = vi.fn();
        const showToast = vi.fn();

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: false,
            status: 409,
            json: async () => ({
                success: false,
                error: {
                    code: "BOOKING_CONFLICT",
                    message:
                        "Cannot mark Monday as a regular day off because booking BK-101 is confirmed.",
                },
            }),
        } as Response);

        const Wrapper = () => (
            <Outlet context={{ profile: baseProfile, setProfile, showToast }} />
        );

        render(
            <MemoryRouter initialEntries={["/provider/availability"]}>
                <Routes>
                    <Route element={<Wrapper />}>
                        <Route path="/provider/availability" element={<AvailabilityPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        // Link to My Schedule
        expect(screen.getByRole("link", { name: /View in My Schedule/i })).toHaveAttribute(
            "href",
            "/provider/schedule"
        );

        // Client-side validation catches endTime <= startTime on Monday
        fireEvent.change(screen.getByLabelText("Monday start time"), {
            target: { value: "19:00" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Save Availability Settings/i }));

        expect(screen.getByRole("alert")).toHaveTextContent(
            "End time must be later than start time for Monday."
        );

        // Restore valid Monday hours, add temporary unavailable period, and submit -> server 409 conflict
        fireEvent.change(screen.getByLabelText("Monday start time"), {
            target: { value: "09:00" },
        });
        fireEvent.change(screen.getByLabelText("Exception date"), {
            target: { value: "2026-12-20" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Add Unavailable Period/i }));
        expect(screen.getByText("2026-12-20")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Save Availability Settings/i }));

        await waitFor(() => {
            expect(screen.getByRole("alert")).toHaveTextContent("BK-101");
        });
    });

    it("toggles Sunday to Working, persists across save without reverting, and preserves edits on background profile refresh", async () => {
        const savedProfile: ProviderProfileData = {
            ...baseProfile,
            providerProfile: {
                ...baseProfile.providerProfile,
                serviceDays: [
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                    "Sunday",
                ],
                weeklySchedule: (
                    [
                        "Monday",
                        "Tuesday",
                        "Wednesday",
                        "Thursday",
                        "Friday",
                        "Saturday",
                        "Sunday",
                    ] as const
                ).map((day) => ({
                    day,
                    enabled: true,
                    startTime: "09:00",
                    endTime: "18:00",
                    breaks: [],
                })),
            },
        };

        globalThis.fetch = vi
            .fn()
            .mockResolvedValueOnce({
                ok: true,
                status: 200,
                json: async () => ({
                    success: true,
                    data: savedProfile.providerProfile,
                }),
            } as Response)
            .mockResolvedValueOnce({
                ok: true,
                status: 200,
                json: async () => ({
                    success: true,
                    data: savedProfile,
                }),
            } as Response);

        const showToast = vi.fn();
        const StatefulWrapper = ({ initial }: { initial: ProviderProfileData }) => {
            const [profile, setProfile] = React.useState<ProviderProfileData | null>(initial);
            return <Outlet context={{ profile, setProfile, showToast }} />;
        };

        const { rerender } = render(
            <MemoryRouter initialEntries={["/provider/availability"]}>
                <Routes>
                    <Route element={<StatefulWrapper initial={baseProfile} />}>
                        <Route path="/provider/availability" element={<AvailabilityPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        // Toggle Sunday from Day Off -> Working
        const dayOffBtn = screen.getByRole("button", { name: "Day Off" });
        fireEvent.click(dayOffBtn);
        expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: "Working" })).toHaveLength(7);

        // Background profile prop refresh must NOT revert unsaved Sunday toggle
        rerender(
            <MemoryRouter initialEntries={["/provider/availability"]}>
                <Routes>
                    <Route
                        element={
                            <StatefulWrapper
                                initial={{
                                    ...baseProfile,
                                    providerProfile: { ...baseProfile.providerProfile },
                                }}
                            />
                        }
                    >
                        <Route path="/provider/availability" element={<AvailabilityPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );
        expect(screen.getAllByRole("button", { name: "Working" })).toHaveLength(7);

        // Save -> succeeds and keeps all 7 days Working
        fireEvent.click(screen.getByRole("button", { name: /Save Availability Settings/i }));

        await waitFor(() => {
            expect(screen.getByRole("status")).toHaveTextContent(
                "Weekly schedule, breaks, and availability settings saved."
            );
        });
        expect(screen.getAllByRole("button", { name: "Working" })).toHaveLength(7);
        expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
    });
});
