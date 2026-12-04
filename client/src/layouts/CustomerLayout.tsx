import React, { useState, useEffect, useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AlertCircle, RefreshCw } from "lucide-react";
import { CustomerSidebar } from "../components/customer/CustomerSidebar";
import { CustomerHeader } from "../components/customer/CustomerHeader";
import { CustomerFooter } from "../components/customer/CustomerFooter";
import {
    getCustomerProfile,
    getCustomerRequests,
    getCustomerBookings,
    getCustomerNotifications,
    getServiceLocations,
    updateCustomerSettings,
    type CustomerProfileData,
    type CustomerServiceRequestItem,
    type CustomerBookingItem,
    type CustomerNotificationItem,
    type ResolvedLocationResult,
    type ServiceLocationRegion,
} from "../features/customer/customerApi";
import { createChatSocket } from "../features/customer/chatSocket";

export const CustomerLayout: React.FC = () => {
    const location = useLocation();
    const [profile, setProfile] = useState<CustomerProfileData | null>(null);
    const [requests, setRequests] = useState<CustomerServiceRequestItem[]>([]);
    const [bookings, setBookings] = useState<CustomerBookingItem[]>([]);
    const [notifications, setNotifications] = useState<CustomerNotificationItem[]>([]);
    const [locations, setLocations] = useState<ServiceLocationRegion[]>([]);
    const [selectedLocation, setSelectedLocation] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [socketConnected, setSocketConnected] = useState(false);

    const getPageTitle = (path: string) => {
        if (path.includes("/services")) return "Explore Services";
        if (path.includes("/professionals/")) return "Provider Profile";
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

    const currentPageTitle = getPageTitle(location.pathname);

    useEffect(() => {
        const previousTitle = document.title;
        document.title = `${currentPageTitle} | NEXORA Customer Portal`;
        return () => {
            document.title = previousTitle;
        };
    }, [currentPageTitle]);

    const refreshData = useCallback(async () => {
        try {
            setError(null);
            const p = await getCustomerProfile();
            setProfile(p);

            const [reqRes, bookRes, notifRes, locRes] = await Promise.allSettled([
                getCustomerRequests(),
                getCustomerBookings("ALL"),
                getCustomerNotifications(),
                getServiceLocations(),
            ]);

            if (reqRes.status === "fulfilled") setRequests(reqRes.value);
            if (bookRes.status === "fulfilled") setBookings(bookRes.value);
            if (notifRes.status === "fulfilled") setNotifications(notifRes.value);

            const locs = locRes.status === "fulfilled" ? locRes.value : [];
            setLocations(locs);

            setSelectedLocation((prev) => {
                if (prev) return prev;
                if (p.preferences?.preferredLocation) return p.preferences.preferredLocation;
                if (p.location?.city && p.location?.pinCode) {
                    return `${p.location.city} (${p.location.pinCode})`;
                }
                if (p.location?.city) return p.location.city;
                if (locs.length > 0) return locs[0].label;
                return "Location not set";
            });
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load your NEXORA customer workspace."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void refreshData();
    }, [refreshData]);

    const handleSelectLocation = (loc: string, resolved?: ResolvedLocationResult) => {
        setSelectedLocation(loc);
        setProfile((prev) =>
            prev
                ? {
                      ...prev,
                      preferences: {
                          smsUpdates: prev.preferences?.smsUpdates ?? true,
                          otpAlerts: prev.preferences?.otpAlerts ?? true,
                          promoNotifications: prev.preferences?.promoNotifications ?? false,
                          language: prev.preferences?.language ?? "en",
                          preferredLocation: loc,
                      },
                  }
                : prev
        );
        void updateCustomerSettings({ preferredLocation: loc }).catch(() => {
            // Non-blocking background sync
        });
        if (resolved) {
            showToast(`Service location updated to ${resolved.label}.`);
        }
    };

    const showToast = useCallback((msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 4000);
    }, []);

    // Realtime Socket.IO notifications + reconnect missed-notification recovery
    useEffect(() => {
        if (!profile?.id) return;

        const socket = createChatSocket();

        const syncNotifications = () => {
            void getCustomerNotifications()
                .then((list) => setNotifications(list))
                .catch(() => {});
        };

        const onConnect = () => {
            setSocketConnected(true);
            syncNotifications();
        };

        const onDisconnect = () => {
            setSocketConnected(false);
        };

        const onNewNotification = (item: CustomerNotificationItem) => {
            setNotifications((prev) => {
                if (prev.some((n) => n.id === item.id)) return prev;
                return [item, ...prev];
            });
            showToast(`${item.title}: ${item.message}`);
        };

        const onNotificationRead = (payload: { notificationId?: string; all?: boolean }) => {
            setNotifications((prev) =>
                prev.map((n) =>
                    payload.all || n.id === payload.notificationId
                        ? { ...n, read: true }
                        : n
                )
            );
        };

        socket.on("connect", onConnect);
        socket.on("disconnect", onDisconnect);
        socket.on("notification:new", onNewNotification);
        socket.on("notification:read", onNotificationRead);

        return () => {
            socket.off("connect", onConnect);
            socket.off("disconnect", onDisconnect);
            socket.off("notification:new", onNewNotification);
            socket.off("notification:read", onNotificationRead);
            socket.disconnect();
        };
    }, [profile?.id, showToast]);

    // REST polling fallback when Socket.IO is disconnected
    useEffect(() => {
        if (!profile?.id || socketConnected) return;
        const timer = setInterval(() => {
            void getCustomerNotifications()
                .then((list) => setNotifications(list))
                .catch(() => {});
        }, 20_000);
        return () => clearInterval(timer);
    }, [profile?.id, socketConnected]);

    if (loading && !profile) {
        return (
            <div className="flex items-center justify-center h-screen bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] font-['Inter','Manrope',system-ui,sans-serif] antialiased">
                <div className="text-center space-y-3">
                    <div className="w-10 h-10 mx-auto rounded-full border-4 border-[#B89A56]/30 border-t-[#E06236] animate-spin" />
                    <p className="text-xs font-bold text-[#8C877E]">
                        Loading your NEXORA Customer Portal…
                    </p>
                </div>
            </div>
        );
    }

    if (error && !profile) {
        return (
            <div className="flex items-center justify-center h-screen p-6 bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] font-['Inter','Manrope',system-ui,sans-serif] antialiased">
                <div className="max-w-md w-full p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-center space-y-4 shadow-lg">
                    <AlertCircle className="w-10 h-10 mx-auto text-rose-500" />
                    <div className="space-y-1">
                        <h2 className="text-base font-bold tracking-tight">Could not load customer workspace</h2>
                        <p className="text-xs text-[#8C877E]">{error}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setLoading(true);
                            void refreshData();
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    if (!profile) return null;

    const pendingRequestsCount = requests.filter(
        (r) => r.status === "PENDING" || r.status === "MATCHING"
    ).length;
    const activeBookingsCount = bookings.filter((b) =>
        [
            "REQUESTED",
            "PROVIDER_ASSIGNED",
            "PROVIDER_ACCEPTED",
            "PROVIDER_EN_ROUTE",
            "PROVIDER_ARRIVED",
            "SERVICE_STARTED",
        ].includes(b.status)
    ).length;

    return (
        <div className="flex h-screen overflow-hidden bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] font-['Inter','Manrope',system-ui,sans-serif] antialiased transition-colors">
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

            <div className="relative flex flex-col flex-1 min-w-0 overflow-y-auto overflow-x-hidden">
                <div
                    aria-hidden="true"
                    className="dark:hidden pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-75"
                    style={{ backgroundImage: "url('/images/dashboard-bg-silk.jpg')" }}
                />
                <div
                    aria-hidden="true"
                    className="hidden dark:block pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-75"
                    style={{ backgroundImage: "url('/images/dashboard-bg-silk-dark.jpg')" }}
                />

                <CustomerHeader
                    profile={profile}
                    notifications={notifications}
                    locations={locations}
                    selectedLocation={selectedLocation}
                    onSelectLocation={handleSelectLocation}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    onOpenMobileMenu={() => setMobileOpen(true)}
                    pageTitle={currentPageTitle}
                />

                {error && (
                    <div className="px-6 py-2 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between border-b border-rose-200 dark:border-rose-900">
                        <span>{error}</span>
                        <button
                            type="button"
                            onClick={() => void refreshData()}
                            className="underline font-bold"
                        >
                            Retry
                        </button>
                    </div>
                )}

                {toastMessage && (
                    <div className="px-6 py-2.5 bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] font-bold text-xs flex items-center justify-between shadow-md transition-all">
                        <span>{toastMessage}</span>
                        <button
                            type="button"
                            onClick={() => setToastMessage(null)}
                            className="font-bold text-sm px-1.5 hover:opacity-80"
                        >
                            ×
                        </button>
                    </div>
                )}

                <main className="relative z-10 flex-1 w-full p-2.5 md:p-3 lg:p-4">
                    <Outlet
                        context={{
                            profile,
                            setProfile,
                            locations,
                            selectedLocation,
                            setSelectedLocation,
                            searchQuery,
                            refreshData,
                            showToast,
                        }}
                    />
                </main>

                <div className="relative z-10 mt-auto">
                    <CustomerFooter />
                </div>
            </div>
        </div>
    );
};

export default CustomerLayout;
