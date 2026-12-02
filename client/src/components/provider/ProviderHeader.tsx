import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
    Menu,
    Sun,
    Moon,
    Bell,
    Power,
    CheckCircle2,
    AlertCircle,
    User,
    LogOut,
    Shield,
    Flame,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useAccountSignOut } from "../../features/auth/useAccountSignOut";
import {
    getInitials,
    type ProviderProfileData,
    type NotificationItem,
} from "../../features/provider/providerApi";

interface ProviderHeaderProps {
    profile: ProviderProfileData;
    notifications: NotificationItem[];
    onToggleAvailability: (available: boolean) => Promise<void>;
    onOpenMobileMenu: () => void;
    pageTitle?: string;
}

export const ProviderHeader: React.FC<ProviderHeaderProps> = ({
    profile,
    notifications,
    onToggleAvailability,
    onOpenMobileMenu,
    pageTitle = "Dashboard",
}) => {
    const { theme, toggleTheme } = useTheme();
    const { signOut, signingOut, signOutError } = useAccountSignOut();
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [toggling, setToggling] = useState(false);

    const isAvailable = profile.providerProfile.isAvailable;
    const unreadCount = notifications.filter((n) => !n.read).length;

    const handleAvailabilityClick = async () => {
        if (toggling) return;
        setToggling(true);
        try {
            await onToggleAvailability(!isAvailable);
        } finally {
            setToggling(false);
        }
    };

    return (
        <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-6 bg-[#F8F6F1] dark:bg-[#101F30] border-b border-[#E9E5DD] dark:border-[#1E344F] transition-colors">
            {/* Left Section: Mobile Toggle & Breadcrumb */}
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onOpenMobileMenu}
                    className="p-2 -ml-2 rounded-lg text-[#576561] dark:text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#E9E5DD]/50 dark:hover:bg-[#182C43] md:hidden focus:outline-none"
                    aria-label="Open navigation menu"
                >
                    <Menu className="w-5 h-5" />
                </button>

                <div className="flex flex-col">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#83918D]">
                        <span>Provider Portal</span>
                        <span>/</span>
                        <span className="text-[#C6A56B] font-bold">{pageTitle}</span>
                    </div>
                    <h1 className="text-base font-extrabold text-[#101F30] dark:text-[#F8F6F1] hidden sm:block">
                        {pageTitle}
                    </h1>
                </div>
            </div>

            {/* Right Section: Master Availability, Emergency Badge, Theme, Notifications, Avatar */}
            <div className="flex items-center gap-2 sm:gap-3">
                {/* Emergency Jobs Active Indicator (Desktop only) */}
                {profile.providerProfile.emergencyJobsEnabled && (
                    <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 dark:bg-amber-500/20 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[11px] font-bold">
                        <Flame className="w-3.5 h-3.5 animate-bounce text-amber-500" />
                        <span>Instant Emergency Calls: ON</span>
                    </div>
                )}

                {/* Real-time Master Availability Toggle Button */}
                <button
                    type="button"
                    onClick={handleAvailabilityClick}
                    disabled={toggling}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all shadow-sm focus:outline-none ${
                        isAvailable
                            ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-500/20"
                            : "bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-400 dark:hover:bg-slate-600"
                    } ${toggling ? "opacity-75 cursor-wait" : ""}`}
                    title={isAvailable ? "Click to pause incoming local dispatch" : "Click to go ONLINE"}
                >
                    <span
                        className={`w-2 h-2 rounded-full ${
                            isAvailable ? "bg-white animate-ping" : "bg-slate-500 dark:bg-slate-400"
                        }`}
                    />
                    <Power className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                        {isAvailable ? "ONLINE FOR JOBS" : "OFFLINE / PAUSED"}
                    </span>
                    <span className="sm:hidden">{isAvailable ? "ONLINE" : "OFF"}</span>
                </button>

                {/* Theme Toggle Button */}
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="p-2 rounded-lg text-[#576561] dark:text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#E9E5DD]/60 dark:hover:bg-[#182C43] transition-colors focus:outline-none"
                    aria-label={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
                    title={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
                >
                    {theme === "dark" ? (
                        <Sun className="w-4 h-4 text-[#C6A56B]" />
                    ) : (
                        <Moon className="w-4 h-4 text-[#101F30]" />
                    )}
                </button>

                {/* Notifications Bell */}
                <Link
                    to="/provider/notifications"
                    className="relative p-2 rounded-lg text-[#576561] dark:text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#E9E5DD]/60 dark:hover:bg-[#182C43] transition-colors focus:outline-none"
                    title="Notifications"
                >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1 right-1 flex items-center justify-center w-4 h-4 text-[9px] font-black text-[#0A1420] bg-[#C6A56B] rounded-full ring-2 ring-[#F8F6F1] dark:ring-[#101F30]">
                            {unreadCount}
                        </span>
                    )}
                </Link>

                {/* Provider Profile Dropdown */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setUserMenuOpen(!userMenuOpen)}
                        className="flex items-center gap-2 p-1 rounded-xl hover:bg-[#E9E5DD]/60 dark:hover:bg-[#182C43] transition-colors focus:outline-none"
                        aria-expanded={userMenuOpen}
                    >
                        <div className="w-8 h-8 rounded-lg border border-[#C6A56B]/60 bg-[#182C43] overflow-hidden flex items-center justify-center shrink-0">
                            {profile.profilePhoto ? (
                                <img
                                    src={profile.profilePhoto}
                                    alt={profile.fullName}
                                    className="object-cover w-full h-full"
                                />
                            ) : (
                                <span className="text-[11px] font-black text-[#C6A56B]">
                                    {getInitials(profile.fullName)}
                                </span>
                            )}
                        </div>
                        <span className="hidden font-bold text-xs text-[#101F30] dark:text-[#F8F6F1] xl:inline max-w-[110px] truncate">
                            {(profile.fullName || "Provider").split(" ")[0]}
                        </span>
                    </button>

                    {/* Dropdown Menu */}
                    {userMenuOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-40"
                                onClick={() => setUserMenuOpen(false)}
                                aria-hidden="true"
                            />
                            <div className="absolute right-0 z-50 w-56 mt-2 py-2 origin-top-right rounded-xl shadow-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] font-['Manrope',sans-serif] animate-in fade-in zoom-in-95 duration-100">
                                <div className="px-4 py-2 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                    <p className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                        {profile.fullName}
                                    </p>
                                    <p className="text-[11px] text-[#C6A56B] truncate font-medium">
                                        {[profile.providerProfile.mainCategory, profile.location?.city]
                                            .filter(Boolean)
                                            .join(" • ") || "Service Provider"}
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-1.5">
                                        {profile.providerProfile.kycStatus === "verified" ? (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                                <CheckCircle2 className="w-3 h-3" />
                                                KYC Verified
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-500">
                                                <AlertCircle className="w-3 h-3" />
                                                KYC Pending
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="py-1">
                                    <Link
                                        to="/provider/profile"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                    >
                                        <User className="w-3.5 h-3.5 text-[#C6A56B]" />
                                        My Profile & Skills
                                    </Link>

                                    <Link
                                        to="/provider/kyc"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                    >
                                        <Shield className="w-3.5 h-3.5 text-[#C6A56B]" />
                                        KYC Dossier & Documents
                                    </Link>
                                </div>

                                <div className="pt-1 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                    <button
                                        type="button"
                                        onClick={signOut}
                                        disabled={signingOut}
                                        className="w-full flex items-center gap-2 px-4 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left"
                                    >
                                        <LogOut className="w-3.5 h-3.5" />
                                        {signingOut ? "Signing out…" : "Sign Out Desk"}
                                    </button>
                                    {signOutError && <p role="alert" className="px-4 py-2 text-xs text-rose-600 dark:text-rose-400">{signOutError}</p>}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
};
