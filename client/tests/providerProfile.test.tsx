// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import {
    getIncomingRequests,
    getProviderProfile,
    type ProviderProfileData,
} from "../src/features/provider/providerApi";
import { MyProfilePage } from "../src/pages/provider/MyProfilePage";
import { ProviderHeader } from "../src/components/provider/ProviderHeader";
import { ThemeProvider } from "../src/context/ThemeContext";

const liveProfile: ProviderProfileData = {
    id: "66f100000000000000000099",
    fullName: "Arjun Das",
    email: "arjun.plumber@example.com",
    mobile: "+91 98320 00111",
    role: "provider",
    status: "active",
    createdAt: "2026-09-10T08:00:00.000Z",
    profilePhoto: "",
    bio: "Residential plumbing & booster pump technician.",
    location: {
        address: "Netaji Subhas Road",
        city: "Siliguri",
        district: "Darjeeling",
        state: "West Bengal",
        pinCode: "734001",
    },
    providerProfile: {
        mainCategory: "Plumber",
        additionalCategories: [],
        skills: ["Pipe Fitting"],
        yearsExperience: 4,
        serviceArea: "Siliguri Municipal",
        workingStart: "09:00",
        workingEnd: "18:00",
        serviceDays: ["Monday", "Tuesday"],
        expectedCharges: 250,
        isAvailable: true,
        availabilityStatus: "available",
        emergencyJobsEnabled: false,
        temporaryOffDate: null,
        travelRadiusKm: 15,
        kycStatus: "verified",
        kycRemarks: null,
        identityDocumentType: "aadhaar",
        bankAccountName: "Arjun Das",
        bankAccountLast4: "1234",
        bankIfsc: "SBIN0001234",
        bankName: "",
        todayBookingsCount: 1,
        completedJobsCount: 12,
        averageRating: 4.7,
        reviewsCount: 5,
        totalEarnings: 4200,
        pendingSettlements: 0,
    },
};

describe("Provider Portal Dynamic Data & Full-Width Profile UI", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("throws on profile fetch failure instead of falling back to mock Subrata data", async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: false,
            status: 401,
            json: async () => ({
                success: false,
                error: { code: "UNAUTHORIZED", message: "Authentication is required." },
            }),
        } as Response);

        await expect(getProviderProfile()).rejects.toThrow("Authentication is required.");
    });

    it("returns an empty array for incoming requests when API returns [] (no mock fallback)", async () => {
        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: [] }),
        } as Response);

        const reqs = await getIncomingRequests();
        expect(reqs).toEqual([]);
    });

    it("renders dynamic provider details in full-width MyProfilePage with zero dummy strings", async () => {
        const refreshData = vi.fn().mockResolvedValue(undefined);
        const setProfile = vi.fn();
        const showToast = vi.fn();

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: liveProfile }),
        } as Response);

        const Wrapper = () => (
            <Outlet context={{ profile: liveProfile, setProfile, refreshData, showToast }} />
        );

        const { container } = render(
            <ThemeProvider>
                <MemoryRouter initialEntries={["/provider/profile"]}>
                    <ProviderHeader
                        profile={liveProfile}
                        notifications={[]}
                        onToggleAvailability={vi.fn()}
                        onOpenMobileMenu={vi.fn()}
                        pageTitle="My Profile"
                    />
                    <Routes>
                        <Route element={<Wrapper />}>
                            <Route path="/provider/profile" element={<MyProfilePage />} />
                        </Route>
                    </Routes>
                </MemoryRouter>
            </ThemeProvider>
        );

        expect(screen.getByText("Arjun Das")).toBeInTheDocument();
        expect(screen.getByDisplayValue("arjun.plumber@example.com")).toBeInTheDocument();
        expect(screen.getByText(/ID: 66f100000000000000000099/i)).toBeInTheDocument();
        expect(screen.getByText(/Member\s+since.*Sep.*2026/i)).toBeInTheDocument();
        expect(screen.queryByText(/Subrata Karmakar/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/PRV-DIN-7821/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/Oct 2026/i)).not.toBeInTheDocument();

        // Uses full width without max-w-4xl constraint
        expect(container.querySelector(".max-w-4xl")).toBeNull();
        // Uses initials avatar instead of dummy /provider-avatar.jpg
        expect(container.innerHTML).not.toContain("provider-avatar.jpg");

        // Submits updated profile details to live API
        fireEvent.change(screen.getByLabelText(/Full Name/i), {
            target: { value: "Arjun Das Verified" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Save Profile/i }));

        await waitFor(() => {
            expect(globalThis.fetch).toHaveBeenCalledWith(
                expect.stringContaining("/providers/profile"),
                expect.objectContaining({
                    method: "PUT",
                    credentials: "include",
                })
            );
        });
    });
});
