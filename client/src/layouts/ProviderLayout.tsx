import React, { useState, useEffect, useCallback } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
    getProviderProfile,
    updateProviderAvailability,
    getIncomingRequests,
    getProviderNotifications,
    type ProviderProfileData,
    type IncomingRequestItem,
    type NotificationItem,
} from "../features/provider/providerApi";
import { ProviderSidebar } from "../components/provider/ProviderSidebar";
import { ProviderHeader } from "../components/provider/ProviderHeader";
import { ProviderFooter } from "../components/provider/ProviderFooter";
import { AlertCircle, Loader2, RefreshCw, ShieldAlert, Zap } from "lucide-react";

export const ProviderLayout: React.FC = () => {
    const location = useLocation();
    const [profile, setProfile] = useState<ProviderProfileData | null>(null);
    const [requests, setRequests] = useState<IncomingRequestItem[]>([]);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const refreshData = useCallback(async () => {
        try {
            setError(null);
            const p = await getProviderProfile();
            setProfile(p);

            const [reqRes, notifRes] = await Promise.allSettled([
                getIncomingRequests(),
                getProviderNotifications(),
            ]);

            if (reqRes.status === "fulfilled") setRequests(reqRes.value);
            if (notifRes.status === "fulfilled") setNotifications(notifRes.value);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load your NEXORA provider workspace."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void refreshData();
    }, [refreshData, location.pathname]);

    const showToast = useCallback((msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 4000);
    }, []);

    const handleToggleAvailability = async (available: boolean) => {
        try {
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
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to update availability status."
            );
        }
    };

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
        if (path.includes("/support")) return "Help & Grievance";
        return "Provider Overview";
    };

    if (loading && !profile) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-[#F8F6F1] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1] font-['Manrope',system-ui,sans-serif]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-[#C6A56B]" />
                    <p className="text-xs font-bold uppercase tracking-wider text-[#83918D]">
                        Loading NEXORA Provider Portal…
                    </p>
                </div>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="flex items-center justify-center min-h-screen p-6 bg-[#F8F6F1] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1] font-['Manrope',system-ui,sans-serif]">
                <div className="max-w-md w-full p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm text-center space-y-4">
                    <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
                    <div>
                        <h2 className="text-base font-black">Unable to load Provider Profile</h2>
                        <p className="text-xs text-[#83918D] mt-1">
                            {error || "Please sign in with an active provider account."}
                        </p>
                    </div>
                    <div className="flex items-center justify-center gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setLoading(true);
                                void refreshData();
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C6A56B] text-[#0A1420] text-xs font-black hover:bg-[#E0C797]"
                        >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Retry
                        </button>
                        <Link
                            to="/auth/login"
                            className="px-4 py-2 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold"
                        >
                            Sign In
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    const isKycVerified = profile.providerProfile.kycStatus === "verified";
    const pendingRequestsCount = requests.filter((r) => r.status === "PENDING").length;
    const areaLabel = profile.location?.city
        ? `in ${profile.location.city}`
        : "in your service area";
    const deskLabel = profile.location?.district
        ? `${profile.location.district} operations desk`
        : "operations desk";

    return (
        <div className="flex h-screen overflow-hidden bg-[#F8F6F1] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1] font-['Manrope',system-ui,sans-serif] transition-colors">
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
            <div className="flex flex-col flex-1 min-w-0 overflow-y-auto overflow-x-hidden">
                <ProviderHeader
                    profile={profile}
                    notifications={notifications}
                    onToggleAvailability={handleToggleAvailability}
                    onOpenMobileMenu={() => setMobileOpen(true)}
                    pageTitle={getPageTitle(location.pathname)}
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

                {/* KYC Warning Banner if not verified */}
                {!isKycVerified && (
                    <div className="px-4 py-2.5 sm:px-6 bg-amber-500/10 dark:bg-amber-500/20 border-b border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>
                                <strong>KYC Verification Pending:</strong> Your documentation is being reviewed by the{" "}
                                {deskLabel}. You can manage your profile and schedule, and accept live jobs once approved.
                            </span>
                        </div>
                        <Link
                            to="/provider/kyc"
                            className="shrink-0 px-2.5 py-1 rounded-md bg-amber-600 text-white font-bold text-[11px] hover:bg-amber-700"
                        >
                            View Dossier
                        </Link>
                    </div>
                )}

                {/* Urgent Request Floating Indicator if requests pending and online */}
                {pendingRequestsCount > 0 && profile.providerProfile.isAvailable && !location.pathname.includes("/requests") && (
                    <div className="px-4 py-2 sm:px-6 bg-[#101F30] text-[#F8F6F1] border-b border-[#C6A56B]/40 text-xs flex items-center justify-between gap-3 shadow-sm">
                        <div className="flex items-center gap-2">
                            <Zap className="w-4 h-4 text-[#C6A56B] animate-pulse shrink-0" />
                            <span>
                                You have{" "}
                                <strong>
                                    {pendingRequestsCount} new incoming service request
                                    {pendingRequestsCount === 1 ? "" : "s"}
                                </strong>{" "}
                                waiting for your response {areaLabel}.
                            </span>
                        </div>
                        <Link
                            to="/provider/requests"
                            className="shrink-0 px-3 py-1 rounded-lg bg-[#C6A56B] text-[#0A1420] font-bold text-[11px] hover:bg-[#E0C797] transition-colors"
                        >
                            Respond Now
                        </Link>
                    </div>
                )}

                {/* Page Outlet - Full Available Width */}
                <main className="flex-1 w-full p-4 md:p-6 lg:p-8">
                    <Outlet context={{ profile, setProfile, refreshData, showToast }} />
                </main>

                <ProviderFooter />
            </div>
        </div>
    );
};

export default ProviderLayout;
