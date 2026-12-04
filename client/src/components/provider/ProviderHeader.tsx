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
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useAccountSignOut } from "../../features/auth/useAccountSignOut";
import type { ProviderProfileData, NotificationItem } from "../../features/provider/mockProviderData";

const getProviderInitials = (name: string) =>
    name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join("") || "PR";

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
    const [avatarError, setAvatarError] = useState(false);

    const isAvailable = profile.providerProfile.isAvailable;
    const unreadCount = notifications.filter((n) => !n.read).length;
    const initials = getProviderInitials(profile.fullName);
    const showPhoto = Boolean(profile.profilePhoto) && !avatarError;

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
        <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-6 bg-[#FAF8F4]/90 dark:bg-[#0F1622]/90 backdrop-blur-xl border-b border-[#EAE6DC] dark:border-[#1E293B] shadow-2xs transition-colors">
            {/* Left Section: Mobile Toggle & Breadcrumb */}
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onOpenMobileMenu}
                    className="p-2 -ml-2 rounded-lg text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] md:hidden focus:outline-none"
                    aria-label="Open navigation menu"
                >
                    <Menu className="w-5 h-5" />
                </button>

                <div className="flex flex-col">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8C877E]">
                        <span>Provider Portal</span>
                        <span>/</span>
                        <span className="text-[#9E7F46] font-bold">{pageTitle}</span>
                    </div>
                    <h1 className="text-[15px] font-bold text-[#1C1B18] dark:text-[#F8FAFC] tracking-tight hidden sm:block">
                        {pageTitle}
                    </h1>
                </div>
            </div>

            {/* Right Section: Master Availability, Emergency Badge, Theme, Notifications, Avatar */}
            <div className="flex items-center gap-2 sm:gap-2.5">
                {/* Emergency Jobs Active Indicator (Desktop only) */}
                {profile.providerProfile.emergencyJobsEnabled && (
                    <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border border-[#EDE0C2] dark:border-[#D4AF37]/30 text-[#9E7F46] dark:text-[#E2B94B] text-[11px] font-semibold">
                        <span className="w-2 h-2 rounded-full bg-[#B89A56] shrink-0" />
                        <span>Instant Emergency Calls: ON</span>
                    </div>
                )}

                {/* Real-time Master Availability Toggle Button */}
                <button
                    type="button"
                    onClick={handleAvailabilityClick}
                    disabled={toggling}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition-all shadow-xs focus:outline-none ${
                        isAvailable
                            ? "bg-[#0F9D58] text-white hover:bg-[#0B874B]"
                            : "bg-[#F2EFE9] dark:bg-[#1C273A] text-[#6B675E] dark:text-[#CBD5E1] border border-[#EAE6DC] dark:border-[#243044] hover:bg-[#E7E5DE] dark:hover:bg-[#1C273A]"
                    } ${toggling ? "opacity-75 cursor-wait" : ""}`}
                    title={isAvailable ? "Click to pause incoming local dispatch" : "Click to go ONLINE"}
                >
                    <Power className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">
                        {isAvailable ? "ONLINE FOR JOBS" : "OFFLINE / PAUSED"}
                    </span>
                    <span className="sm:hidden">{isAvailable ? "ONLINE" : "OFF"}</span>
                </button>

                {/* Theme Toggle Button */}
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="p-2 rounded-full text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors focus:outline-none"
                    aria-label={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
                    title={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
                >
                    {theme === "dark" ? (
                        <Sun className="w-4 h-4 text-[#9E7F46]" />
                    ) : (
                        <Moon className="w-4 h-4 text-[#1C1B18]" />
                    )}
                </button>

                {/* Notifications Bell */}
                <Link
                    to="/provider/notifications"
                    className="relative p-2 rounded-full text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors focus:outline-none"
                    title="Notifications"
                >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                        <span className="absolute top-0.5 right-0.5 flex items-center justify-center w-4 h-4 text-[9px] font-bold text-white bg-[#B89A56] rounded-full ring-2 ring-white dark:ring-[#0D2218]">
                            {unreadCount}
                        </span>
                    )}
                </Link>

                {/* Provider Profile Dropdown */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setUserMenuOpen(!userMenuOpen)}
                        className="flex items-center gap-2 p-1 pr-3 rounded-full bg-[#FAF8F4] dark:bg-[#162032] border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50 transition-colors focus:outline-none"
                        aria-expanded={userMenuOpen}
                    >
                        {showPhoto ? (
                            <img
                                src={profile.profilePhoto}
                                alt={profile.fullName}
                                className="object-cover w-7 h-7 rounded-full border border-[#24523C] bg-[#1C1B18]"
                                onError={() => setAvatarError(true)}
                            />
                        ) : (
                            <div className="flex items-center justify-center w-7 h-7 rounded-full bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white text-[10px] font-bold">
                                {initials}
                            </div>
                        )}
                        <span className="hidden font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC] sm:inline max-w-[110px] truncate">
                            {profile.fullName.split(" ")[0]}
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
                            <div className="absolute right-0 z-50 w-56 mt-2 py-2 origin-top-right rounded-xl shadow-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] animate-in fade-in zoom-in-95 duration-100">
                                <div className="px-4 py-2 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                                    <p className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                        {profile.fullName}
                                    </p>
                                    <p className="text-[11px] text-[#9E7F46] truncate font-medium">
                                        {profile.providerProfile.mainCategory} • {profile.location.city}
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
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#6B675E] dark:text-[#CBD5E1] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                                    >
                                        <User className="w-3.5 h-3.5 text-[#9E7F46]" />
                                        My Profile & Skills
                                    </Link>

                                    <Link
                                        to="/provider/kyc"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#6B675E] dark:text-[#CBD5E1] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                                    >
                                        <Shield className="w-3.5 h-3.5 text-[#9E7F46]" />
                                        KYC Dossier & Documents
                                    </Link>
                                </div>

                                <div className="pt-1 border-t border-[#EAE6DC] dark:border-[#1E293B]">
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
