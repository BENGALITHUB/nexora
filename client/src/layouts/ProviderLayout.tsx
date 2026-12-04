import React, { useState, useEffect, useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { ProviderSidebar } from "../components/provider/ProviderSidebar";
import { ProviderHeader } from "../components/provider/ProviderHeader";
import { ProviderFooter } from "../components/provider/ProviderFooter";
import {
    EMPTY_PROVIDER_PROFILE,
    getProviderProfile,
    updateProviderAvailability,
    getIncomingRequests,
    getProviderNotifications,
    type ProviderProfileData,
    type IncomingRequestItem,
    type NotificationItem,
} from "../features/provider/providerApi";
import { ShieldAlert, Zap } from "lucide-react";

export const ProviderLayout: React.FC = () => {
    const location = useLocation();
    const [profile, setProfile] = useState<ProviderProfileData>(EMPTY_PROVIDER_PROFILE);
    const [requests, setRequests] = useState<IncomingRequestItem[]>([]);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const refreshData = useCallback(async () => {
        try {
            const [p, r, n] = await Promise.all([
                getProviderProfile(),
                getIncomingRequests(),
                getProviderNotifications(),
            ]);
            setProfile(p);
            setRequests(r);
            setNotifications(n);
        } catch {
            // gracefully handled
        }
    }, []);

    useEffect(() => {
        refreshData();
    }, [refreshData, location.pathname]);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 4000);
    };

    const handleToggleAvailability = async (available: boolean) => {
        const updated = await updateProviderAvailability({
            isAvailable: available,
            availabilityStatus: available ? "available" : "unavailable",
        });
        setProfile(updated);
        showToast(
            available
                ? "Status ACTIVE: You can now receive instant local service dispatches."
                : "Status OFFLINE: Local service matchmaking paused."
        );
    };

    // Calculate breadcrumb title
    const getPageTitle = (path: string) => {
        if (path.includes("/requests")) return "Incoming Requests";
        if (path.includes("/bookings")) return "My Bookings";
        if (path.includes("/availability")) return "My Availability";
        if (path.includes("/schedule")) return "My Schedule";
        if (path.includes("/profile")) return "My Profile";
        if (path.includes("/services")) return "Services & Skills";
        if (path.includes("/service-area")) return "Service Area Coverage";
        if (path.includes("/kyc")) return "KYC Verification Dossier";
        if (path.includes("/earnings")) return "Earnings & Invoices";
        if (path.includes("/settlements")) return "Bank Settlements (IMPS)";
        if (path.includes("/reviews")) return "Reviews & Ratings";
        if (path.includes("/notifications")) return "In-App Notifications";
        if (path.includes("/messages")) return "Messages";
        if (path.includes("/support")) return "Help & Grievance";
        return "Provider Overview";
    };

    const isKycVerified = profile.providerProfile.kycStatus === "verified";
    const pendingRequestsCount = requests.filter((r) => r.status === "PENDING").length;

    return (
        <div className="flex h-screen overflow-hidden bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] font-['Inter','Manrope',system-ui,sans-serif] antialiased transition-colors">
            {/* Sidebar */}
            <ProviderSidebar
                profile={profile}
                requestsCount={pendingRequestsCount}
                unreadNotificationsCount={notifications.filter((n) => !n.read).length}
                collapsed={collapsed}
                setCollapsed={setCollapsed}
                mobileOpen={mobileOpen}
                setMobileOpen={setMobileOpen}
            />

            {/* Main Content Area */}
            <div className="relative flex flex-col flex-1 min-w-0 overflow-y-auto">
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

                <ProviderHeader
                    profile={profile}
                    notifications={notifications}
                    onToggleAvailability={handleToggleAvailability}
                    onOpenMobileMenu={() => setMobileOpen(true)}
                    pageTitle={getPageTitle(location.pathname)}
                />

                {/* Toast alert banner */}
                {toastMessage && (
                    <div className="px-6 py-2.5 bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] font-semibold text-xs flex items-center justify-between shadow-md transition-all">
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

                {/* KYC Warning Banner if not verified */}
                {!isKycVerified && (
                    <div className="px-4 py-2.5 sm:px-6 bg-amber-500/10 dark:bg-amber-500/20 border-b border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>
                                <strong>KYC Under Inspection:</strong> Your documentation is being reviewed by the
                                Cooch Behar regional desk. You can explore your dashboard and schedule, but cannot accept live customer jobs until approved.
                            </span>
                        </div>
                        <a
                            href="/provider/kyc"
                            className="shrink-0 px-3 py-1 rounded-lg bg-amber-600 text-white font-semibold text-[11px] hover:bg-amber-700 transition-colors"
                        >
                            View Dossier
                        </a>
                    </div>
                )}

                {/* Urgent Request Floating Indicator if requests pending and online */}
                {pendingRequestsCount > 0 && profile.providerProfile.isAvailable && !location.pathname.includes("/requests") && (
                    <div className="px-4 py-2 sm:px-6 bg-[#1C1B18] text-[#F5F4EE] border-b border-[#1E4733] text-xs flex items-center justify-between gap-3 shadow-xs">
                        <div className="flex items-center gap-2.5">
                            <Zap className="w-4 h-4 text-[#34D399] shrink-0" />
                            <span>
                                You have <strong className="font-bold">{pendingRequestsCount} new incoming service requests</strong> waiting for your response in Dinhata.
                            </span>
                        </div>
                        <a
                            href="/provider/requests"
                            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] font-semibold text-[11px] hover:bg-[#2E2C27] transition-colors shadow-xs"
                        >
                            Respond Now
                        </a>
                    </div>
                )}

                {/* Page Outlet */}
                <main className="relative z-10 flex-1 p-2.5 md:p-3 lg:p-4 w-full">
                    <Outlet context={{ profile, setProfile, refreshData, showToast }} />
                </main>

                <div className="relative z-10 mt-auto">
                    <ProviderFooter />
                </div>
            </div>
        </div>
    );
};

export default ProviderLayout;
