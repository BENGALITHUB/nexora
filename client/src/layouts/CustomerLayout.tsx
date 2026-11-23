import React, { useState, useEffect, useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { CustomerSidebar } from "../components/customer/CustomerSidebar";
import { CustomerHeader } from "../components/customer/CustomerHeader";
import { CustomerFooter } from "../components/customer/CustomerFooter";
import {
    getCustomerProfile,
    getCustomerRequests,
    getCustomerBookings,
    getCustomerNotifications,
    type CustomerProfileData,
    type CustomerServiceRequestItem,
    type CustomerBookingItem,
    type CustomerNotificationItem,
} from "../features/customer/customerApi";
import { INITIAL_CUSTOMER_PROFILE } from "../features/customer/mockCustomerData";

export const CustomerLayout: React.FC = () => {
    const location = useLocation();
    const [profile, setProfile] = useState<CustomerProfileData>(INITIAL_CUSTOMER_PROFILE);
    const [requests, setRequests] = useState<CustomerServiceRequestItem[]>([]);
    const [bookings, setBookings] = useState<CustomerBookingItem[]>([]);
    const [notifications, setNotifications] = useState<CustomerNotificationItem[]>([]);
    const [selectedLocation, setSelectedLocation] = useState("Dinhata Town (736135)");
    const [searchQuery, setSearchQuery] = useState("");
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const refreshData = useCallback(async () => {
        try {
            const [p, r, b, n] = await Promise.all([
                getCustomerProfile(),
                getCustomerRequests(),
                getCustomerBookings("ALL"),
                getCustomerNotifications(),
            ]);
            setProfile(p);
            setRequests(r);
            setBookings(b);
            setNotifications(n);
        } catch {
            // gracefully fallback
        }
    }, []);

    useEffect(() => {
        refreshData();
    }, [refreshData, location.pathname]);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 4000);
    };

    const getPageTitle = (path: string) => {
        if (path.includes("/services")) return "Explore Services";
        if (path.includes("/professionals")) return "Find Service Professionals";
        if (path.includes("/requests")) return "My Service Requests";
        if (path.includes("/bookings")) return "My Bookings";
        if (path.includes("/manpower")) return "Manpower Requirements";
        if (path.includes("/messages")) return "Messages & Chat";
        if (path.includes("/notifications")) return "Notifications";
        if (path.includes("/payments")) return "Payment History";
        if (path.includes("/reviews")) return "My Reviews & Ratings";
        if (path.includes("/profile")) return "My Profile";
        if (path.includes("/addresses")) return "Saved Addresses";
        if (path.includes("/support")) return "Help & Support";
        if (path.includes("/settings")) return "Settings";
        return "Customer Overview";
    };

    const pendingRequestsCount = requests.filter((r) => r.status === "PENDING" || r.status === "MATCHING").length;
    const activeBookingsCount = bookings.filter((b) =>
        ["REQUESTED", "PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED", "PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED", "SERVICE_STARTED"].includes(b.status)
    ).length;

    return (
        <div className="flex h-screen overflow-hidden bg-[#F8F6F1] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1] font-['Manrope',system-ui,sans-serif] transition-colors">
            {/* Sidebar */}
            <CustomerSidebar
                profile={profile}
                pendingRequestsCount={pendingRequestsCount}
                activeBookingsCount={activeBookingsCount}
                unreadNotificationsCount={notifications.filter((n) => !n.read).length}
                collapsed={collapsed}
                setCollapsed={setCollapsed}
                mobileOpen={mobileOpen}
                setMobileOpen={setMobileOpen}
            />

            {/* Main Area */}
            <div className="flex flex-col flex-1 min-w-0 overflow-y-auto">
                <CustomerHeader
                    profile={profile}
                    notifications={notifications}
                    selectedLocation={selectedLocation}
                    onSelectLocation={setSelectedLocation}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    onOpenMobileMenu={() => setMobileOpen(true)}
                    pageTitle={getPageTitle(location.pathname)}
                />

                {/* Toast alert banner */}
                {toastMessage && (
                    <div className="px-6 py-2.5 bg-[#C6A56B] text-[#0A1420] font-bold text-xs flex items-center justify-between shadow-md transition-all">
                        <span>{toastMessage}</span>
                        <button
                            type="button"
                            onClick={() => setToastMessage(null)}
                            className="font-black text-sm px-1.5 hover:opacity-80"
                        >
                            ×
                        </button>
                    </div>
                )}

                {/* Page Outlet */}
                <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
                    <Outlet
                        context={{
                            profile,
                            setProfile,
                            selectedLocation,
                            searchQuery,
                            refreshData,
                            showToast,
                        }}
                    />
                </main>

                <CustomerFooter />
            </div>
        </div>
    );
};

export default CustomerLayout;
