// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as authApi from "../src/features/auth/authApi";
import * as customerApi from "../src/features/customer/customerApi";
import { ThemeProvider } from "../src/context/ThemeContext";
import { CustomerLayout } from "../src/layouts/CustomerLayout";
import { CustomerOverviewPage } from "../src/pages/customer/CustomerOverviewPage";
import { CustomerProfilePage } from "../src/pages/customer/CustomerProfilePage";
import { FindProfessionalsPage } from "../src/pages/customer/FindProfessionalsPage";
import { CustomerNotificationsPage } from "../src/pages/customer/CustomerNotificationsPage";
import { CustomerPaymentsPage } from "../src/pages/customer/CustomerPaymentsPage";
import { CustomerReviewsPage } from "../src/pages/customer/CustomerReviewsPage";
import { CustomerMessagesPage } from "../src/pages/customer/CustomerMessagesPage";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function LocationProbe() {
    const loc = useLocation();
    return <div data-testid="route-probe">{`${loc.pathname}${loc.search}`}</div>;
}

function withOutletContext(profile: customerApi.CustomerProfileData) {
    return (
        <Outlet
            context={{
                profile,
                setProfile: vi.fn(),
                locations: [],
                selectedLocation: profile.location.city
                    ? `${profile.location.city} (${profile.location.pinCode})`
                    : "Location not set",
                setSelectedLocation: vi.fn(),
                searchQuery: "",
                refreshData: vi.fn().mockResolvedValue(undefined),
                showToast: vi.fn(),
            }}
        />
    );
}

describe("NEXORA Dynamic Customer Portal UI", () => {
    it("displays authentic dashboard sections and data across different customers", async () => {
        const accountA: customerApi.CustomerProfileData = {
            id: "CUST-A",
            fullName: "Arjun Sengupta",
            email: "arjun@example.com",
            mobile: "+919111111111",
            role: "customer",
            status: "active",
            profilePhoto: "",
            location: {
                address: "Netaji Subhas Road",
                city: "Siliguri",
                district: "Darjeeling",
                state: "West Bengal",
                pinCode: "734001",
            },
            stats: { totalBookings: 0, activeBookings: 0, completedServices: 0, pendingRequests: 0 },
        };

        vi.spyOn(customerApi, "getCustomerOverview").mockResolvedValue({
            customer: accountA,
            stats: accountA.stats!,
            upcomingBookings: [],
            recentBookings: [],
            recentRequests: [],
            manpowerSummary: { totalRequirements: 0, activeRequirements: 0 },
        });
        vi.spyOn(customerApi, "getServiceCategories").mockResolvedValue([
            {
                id: "cat-elec",
                name: "Electrician",
                slug: "electrician",
                icon: "Zap",
                description: "Electrical work",
                startingPrice: 350,
                subcategories: ["MCB Repair"],
            },
        ]);

        const { unmount } = render(
            <MemoryRouter initialEntries={["/customer/overview"]}>
                <Routes>
                    <Route element={withOutletContext(accountA)}>
                        <Route path="/customer/overview" element={<CustomerOverviewPage />} />
                        <Route path="/customer/services" element={<LocationProbe />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByText(/Welcome back, Arjun Sengupta!/i)).toBeInTheDocument();
        expect(screen.getByTestId("dashboard-current-location")).toHaveTextContent("Siliguri (734001)");
        expect(screen.getByText("Popular Services")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /View All Services/i })).toHaveAttribute(
            "href",
            "/customer/services"
        );
        expect(
            screen.getAllByRole("link", { name: /Post Your Requirement/i })[0]
        ).toHaveAttribute("href", "/customer/requests");
        expect(screen.queryByText(/Ananya Ghosh/i)).not.toBeInTheDocument();
        expect(await screen.findByText(/No active service booking currently scheduled/i)).toBeInTheDocument();
        expect(screen.getByText(/No service requests submitted yet/i)).toBeInTheDocument();
        expect(screen.getByText(/No booking history recorded yet/i)).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText(/Search services/i), {
            target: { value: "Inverter" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Search Services/i }));
        expect(await screen.findByTestId("route-probe")).toHaveTextContent(
            "/customer/services?q=Inverter"
        );
        unmount();

        const accountB: customerApi.CustomerProfileData = {
            id: "CUST-B",
            fullName: "Poulomi Banerjee",
            email: "poulomi@example.com",
            mobile: "+919222222222",
            role: "customer",
            status: "active",
            profilePhoto: "",
            location: {
                address: "Hill Cart Road",
                city: "Jalpaiguri",
                district: "Jalpaiguri",
                state: "West Bengal",
                pinCode: "735101",
            },
            stats: { totalBookings: 2, activeBookings: 1, completedServices: 1, pendingRequests: 1 },
        };

        const upcomingItem: customerApi.CustomerBookingItem = {
            id: "b-2",
            bookingId: "BK-9942",
            serviceName: "Split AC Deep Wash",
            category: "AC Technician",
            providerName: "Ramesh Biswas",
            providerPhone: "+919333333333",
            scheduledDate: "2026-12-03",
            scheduledTime: "10:30 AM",
            address: "Hill Cart Road",
            amount: 600,
            paymentMethod: "UPI",
            paymentStatus: "PENDING",
            serviceOtp: "7421",
            status: "PROVIDER_ACCEPTED",
            timeline: [],
        };

        const completedItem: customerApi.CustomerBookingItem = {
            id: "b-1",
            bookingId: "BK-9901",
            serviceName: "MCB Panel Check",
            category: "Electrician",
            providerName: "Tapan Roy",
            providerPhone: "+919444444444",
            scheduledDate: "2026-11-20",
            scheduledTime: "04:00 PM",
            address: "Hill Cart Road",
            amount: 350,
            paymentMethod: "CASH",
            paymentStatus: "PAID",
            status: "CUSTOMER_CONFIRMED",
            timeline: [],
        };

        vi.spyOn(customerApi, "getCustomerOverview").mockResolvedValue({
            customer: accountB,
            stats: accountB.stats!,
            upcomingBookings: [upcomingItem],
            recentBookings: [upcomingItem, completedItem],
            recentRequests: [
                {
                    id: "r-1",
                    offerId: "REQ-310",
                    serviceName: "Kitchen Sink Pipe Replacement",
                    category: "Plumber",
                    description: "Replace leaking bend pipe",
                    address: "Hill Cart Road",
                    urgency: "MEDIUM",
                    requestedDate: "Today",
                    preferredTime: "Evening",
                    budget: 450,
                    createdAt: "2026-12-01T10:00:00.000Z",
                    status: "PENDING",
                },
            ],
            manpowerSummary: { totalRequirements: 0, activeRequirements: 0 },
        });

        render(
            <MemoryRouter>
                <Routes>
                    <Route element={withOutletContext(accountB)}>
                        <Route path="*" element={<CustomerOverviewPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByText(/Welcome back, Poulomi Banerjee!/i)).toBeInTheDocument();
        expect(screen.getAllByText("BK-9942").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("BK-9901")).toBeInTheDocument();
        expect(screen.getByText("Ramesh Biswas")).toBeInTheDocument();
        expect(screen.getByText("REQ-310")).toBeInTheDocument();
        expect(screen.getByText(/2 total, 1 completed/i)).toBeInTheDocument();
        expect(screen.queryByText("Subrata Karmakar")).not.toBeInTheDocument();
    });

    it("manages profile editing, avatar upload validation, password form, and logout cleanly", async () => {
        const customer: customerApi.CustomerProfileData = {
            id: "CUST-PROF",
            fullName: "Nandita Sen",
            email: "nandita@example.com",
            mobile: "+919876543210",
            role: "customer",
            status: "active",
            profilePhoto: "",
            location: {
                address: "Station Road",
                city: "Dinhata",
                district: "Cooch Behar",
                state: "West Bengal",
                pinCode: "736135",
            },
            createdAt: "2026-11-01T10:00:00.000Z",
            stats: { totalBookings: 3, activeBookings: 1, completedServices: 2, pendingRequests: 0 },
        };

        const updateSpy = vi
            .spyOn(customerApi, "updateCustomerProfile")
            .mockResolvedValue({
                ...customer,
                fullName: "Nandita Sen Gupta",
                location: { ...customer.location, city: "Cooch Behar", pinCode: "736101" },
            });
        const avatarSpy = vi
            .spyOn(customerApi, "uploadCustomerAvatar")
            .mockResolvedValue({
                avatarUrl: "https://cdn.example.com/avatar.png",
                publicId: "nexora/customers/avatar",
                customer: {
                    ...customer,
                    profilePhoto: "https://cdn.example.com/avatar.png",
                },
            });
        const logoutSpy = vi.spyOn(authApi, "logout").mockResolvedValue(undefined);

        render(
            <MemoryRouter initialEntries={["/customer/profile"]}>
                <Routes>
                    <Route element={withOutletContext(customer)}>
                        <Route path="/customer/profile" element={<CustomerProfilePage />} />
                    </Route>
                    <Route path="/login" element={<div data-testid="login-screen">Signed Out</div>} />
                </Routes>
            </MemoryRouter>
        );

        const emailInput = screen.getByLabelText(/Email Address/i) as HTMLInputElement;
        expect(emailInput).toHaveValue("nandita@example.com");
        expect(emailInput).toHaveAttribute("readonly");
        expect(screen.getByLabelText(/Mobile Number/i)).toHaveValue("+919876543210");

        fireEvent.change(screen.getByLabelText(/Full Name/i), {
            target: { value: "Nandita Sen Gupta" },
        });
        fireEvent.change(screen.getByLabelText(/Town \/ City/i), {
            target: { value: "Cooch Behar" },
        });
        fireEvent.change(screen.getByLabelText(/Postal PIN Code/i), {
            target: { value: "736101" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Save Profile Details/i }));

        await waitFor(() =>
            expect(updateSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    fullName: "Nandita Sen Gupta",
                    mobile: "+919876543210",
                    city: "Cooch Behar",
                    pinCode: "736101",
                })
            )
        );
        expect(await screen.findByText(/Profile details updated successfully\./i)).toBeInTheDocument();

        const fileInput = screen.getByLabelText(/Upload profile picture/i) as HTMLInputElement;
        const badFile = new File(["plain text"], "notes.txt", { type: "text/plain" });
        fireEvent.change(fileInput, { target: { files: [badFile] } });
        expect(await screen.findByText(/Please upload a valid JPEG, PNG, WEBP, or GIF image\./i)).toBeInTheDocument();
        expect(avatarSpy).not.toHaveBeenCalled();

        const goodFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "avatar.png", {
            type: "image/png",
        });
        fireEvent.change(fileInput, { target: { files: [goodFile] } });
        await waitFor(() => expect(avatarSpy).toHaveBeenCalledWith(goodFile));
        expect(await screen.findByText(/Profile picture uploaded and updated\./i)).toBeInTheDocument();

        expect(screen.getByRole("heading", { name: /Change password/i })).toBeInTheDocument();
        expect(screen.getByLabelText("Current password")).toBeInTheDocument();
        expect(screen.getByLabelText("New password")).toBeInTheDocument();
        expect(screen.getByLabelText("Confirm new password")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Log Out/i }));
        await waitFor(() => expect(logoutSpy).toHaveBeenCalledTimes(1));
        expect(await screen.findByTestId("login-screen")).toBeInTheDocument();
    });

    it("renders verified professionals cleanly with empty and error recovery states", async () => {
        vi.spyOn(customerApi, "getServiceCategories").mockResolvedValue([]);
        const proSpy = vi
            .spyOn(customerApi, "getServiceProfessionals")
            .mockRejectedValueOnce(new Error("Gateway unavailable"))
            .mockResolvedValueOnce([]);

        render(
            <MemoryRouter>
                <FindProfessionalsPage />
            </MemoryRouter>
        );

        expect(await screen.findByText("Gateway unavailable")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Retry/i }));
        expect(await screen.findByText(/No verified service professionals found/i)).toBeInTheDocument();
        expect(proSpy).toHaveBeenCalledTimes(2);
    });

    it("renders empty states instead of fake records for notifications, payments, reviews, and messages", async () => {
        vi.spyOn(customerApi, "getCustomerNotifications").mockResolvedValue([]);
        vi.spyOn(customerApi, "getCustomerNotificationsPaginated").mockResolvedValue({
            items: [],
            total: 0,
            unreadCount: 0,
            page: 1,
            limit: 10,
            totalPages: 1,
        });
        vi.spyOn(customerApi, "getCustomerBookings").mockResolvedValue([]);
        vi.spyOn(customerApi, "getCustomerPayments").mockResolvedValue([]);
        vi.spyOn(customerApi, "getCustomerReviews").mockResolvedValue([]);
        vi.spyOn(customerApi, "getCustomerConversations").mockResolvedValue([]);

        render(
            <MemoryRouter>
                <CustomerNotificationsPage />
                <CustomerPaymentsPage />
                <CustomerReviewsPage />
                <CustomerMessagesPage />
            </MemoryRouter>
        );

        expect(await screen.findByText(/No notifications/i)).toBeInTheDocument();
        expect(await screen.findByText(/Payments Coming Soon/i)).toBeInTheDocument();
        expect(await screen.findByText(/No Reviews Submitted Yet/i)).toBeInTheDocument();
        expect(await screen.findByText(/No Active Conversations Yet/i)).toBeInTheDocument();
        expect(screen.queryByText(/Subrata Karmakar/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/BK-8291/i)).not.toBeInTheDocument();
    });

    it("loads CustomerLayout cleanly with customer title even if secondary badge endpoints fail", async () => {
        const monidipProfile: customerApi.CustomerProfileData = {
            id: "CUST-1011",
            fullName: "Monidip Customer",
            email: "mukherje1011@gmail.com",
            mobile: "+919000000099",
            role: "customer",
            status: "active",
            profilePhoto: "",
            location: { address: "Main Rd", city: "Dinhata", district: "Cooch Behar", state: "WB", pinCode: "736135" },
            stats: { totalBookings: 0, activeBookings: 0, completedServices: 0, pendingRequests: 0 },
        };
        vi.spyOn(customerApi, "getCustomerProfile").mockResolvedValue(monidipProfile);
        vi.spyOn(customerApi, "getCustomerOverview").mockResolvedValue({
            customer: monidipProfile,
            stats: monidipProfile.stats!,
            upcomingBookings: [],
            recentBookings: [],
            recentRequests: [],
            manpowerSummary: { totalRequirements: 0, activeRequirements: 0 },
        });
        vi.spyOn(customerApi, "getCustomerRequests").mockResolvedValue([]);
        vi.spyOn(customerApi, "getCustomerBookings").mockResolvedValue([]);
        vi.spyOn(customerApi, "getCustomerNotifications").mockRejectedValue(new Error("Notifications unavailable"));
        vi.spyOn(customerApi, "getServiceLocations").mockResolvedValue([]);
        vi.spyOn(customerApi, "getServiceCategories").mockResolvedValue([]);

        render(
            <ThemeProvider>
                <MemoryRouter initialEntries={["/customer/overview"]}>
                    <Routes>
                        <Route path="/customer" element={<CustomerLayout />}>
                            <Route path="overview" element={<CustomerOverviewPage />} />
                        </Route>
                    </Routes>
                </MemoryRouter>
            </ThemeProvider>
        );

        expect(await screen.findByText(/Welcome back, Monidip Customer!/i)).toBeInTheDocument();
        expect(document.title).toBe("Customer Overview | NEXORA Customer Portal");
    });
});
