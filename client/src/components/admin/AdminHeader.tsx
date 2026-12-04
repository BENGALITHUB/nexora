import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
    Menu,
    ChevronRight,
    Search,
    Bell,
    PlusCircle,
    X,
    User,
    Settings,
    HelpCircle,
    LogOut,
    Sun,
    Moon,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useAdmin } from "../../context/AdminContext";

interface AdminHeaderProps {
    currentModuleTitle: string;
    currentSectionTitle?: string;
    onOpenMobileSidebar: () => void;
    onOpenQuickAction: () => void;
    onSearch: (query: string) => void;
    onSignOut: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
    currentModuleTitle,
    currentSectionTitle = "Operations",
    onOpenMobileSidebar,
    onOpenQuickAction,
    onSearch,
    onSignOut,
}) => {
    const { theme, toggleTheme } = useTheme();
    const { admin } = useAdmin();
    const [searchInput, setSearchInput] = useState("");
    const [isNotifOpen, setIsNotifOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);

    const adminName = admin?.fullName || "NEXORA Admin";
    const adminEmail = admin?.email || "admin@nexora.in";
    const avatarUrl = admin?.profilePhoto?.secureUrl || undefined;
    const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

    useEffect(() => {
        setAvatarLoadFailed(false);
    }, [avatarUrl]);
    const initials =
        adminName
            .trim()
            .split(" ")
            .map((n) => n[0])
            .slice(0, 2)
            .join("")
            .toUpperCase() || "AD";

    const [notifications, setNotifications] = useState([
        {
            id: "1",
            title: "New Emergency Service Request",
            time: "12m ago",
            desc: "Inverter short circuit repair booked in Dinhata Ward 4.",
            type: "emergency",
        },
        {
            id: "2",
            title: "KYC Document Pending Approval",
            time: "28m ago",
            desc: "Tapas Das (Painter, Cooch Behar) uploaded trade certificate.",
            type: "kyc",
        },
        {
            id: "3",
            title: "Provider Payout Batch Disbursed",
            time: "1h ago",
            desc: "₹52,250 disbursed to 14 service providers via IMPS.",
            type: "payout",
        },
    ]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchInput.trim()) {
            onSearch(searchInput.trim());
        }
    };

    return (
        <header className="h-16 px-4 md:px-6 bg-[#FAF8F4]/90 dark:bg-[#0F1622]/90 backdrop-blur-xl border-b border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between sticky top-0 z-30 shadow-2xs transition-colors duration-200">
            {/* Left: Hamburger + Breadcrumb */}
            <div className="flex items-center gap-3 overflow-hidden">
                <button
                    onClick={onOpenMobileSidebar}
                    className="md:hidden p-2 rounded-lg text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                    title="Open Navigation Menu"
                    aria-label="Open Navigation Menu"
                >
                    <Menu className="w-5 h-5" />
                </button>

                <div className="flex flex-col min-w-0">
                    <nav
                        aria-label="Breadcrumb"
                        className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8C877E] dark:text-[#94A3B8]"
                    >
                        <span className="hidden sm:inline">NEXORA</span>
                        <ChevronRight className="w-3 h-3 text-[#8C877E] shrink-0 hidden sm:inline" />
                        <span className="hidden md:inline">{currentSectionTitle}</span>
                        <ChevronRight className="w-3 h-3 text-[#8C877E] shrink-0 hidden md:inline" />
                        <span className="text-[#B69348] dark:text-[#E2B94B] font-bold truncate">
                            {currentModuleTitle}
                        </span>
                    </nav>
                    <h1 className="text-[15px] font-bold text-[#1C1B18] dark:text-[#F8FAFC] tracking-tight truncate hidden sm:block">
                        {currentModuleTitle}
                    </h1>
                </div>
            </div>

            {/* Right: Search, Theme Toggle, Notifications, Quick Action, Profile */}
            <div className="flex items-center gap-1.5 sm:gap-2 md:gap-2.5">
                {/* Omnisearch */}
                <form
                    onSubmit={handleSearchSubmit}
                    className="hidden lg:flex items-center relative"
                >
                    <Search className="w-3.5 h-3.5 absolute left-3.5 text-[#8C877E]" />
                    <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search booking ID, customer, provider..."
                        className="w-60 xl:w-72 pl-9 pr-4 py-1.5 text-xs rounded-full bg-white dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] placeholder-[#8C877E] focus:outline-hidden focus:ring-2 focus:ring-[#B89A56] focus:border-[#B89A56] transition-colors"
                    />
                </form>

                {/* Theme Toggle Button (Light Mode Sun / Dark Mode Moon) */}
                <button
                    onClick={toggleTheme}
                    aria-label={
                        theme === "dark"
                            ? "Switch to Light Mode"
                            : "Switch to Dark Mode"
                    }
                    title={
                        theme === "dark"
                            ? "Dark Mode Active (Click to switch to Light Mode)"
                            : "Light Mode Active (Click to switch to Dark Mode)"
                    }
                    aria-pressed={theme === "dark"}
                    className="p-2 rounded-full bg-white dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] hover:bg-[#F7F5F0] dark:hover:bg-[#1C273A] transition-all relative flex items-center justify-center group"
                >
                    {theme === "dark" ? (
                        <Moon className="w-4 h-4 text-[#E0C797] transition-transform duration-300 group-hover:-rotate-12" />
                    ) : (
                        <Sun className="w-4 h-4 text-[#6B675E] transition-transform duration-300 group-hover:rotate-45" />
                    )}
                    <span className="sr-only">
                        {theme === "dark"
                            ? "Toggle light mode"
                            : "Toggle dark mode"}
                    </span>
                </button>

                {/* Notifications Bell */}
                <div className="relative">
                    <button
                        onClick={() => {
                            setIsNotifOpen((prev) => !prev);
                            setIsProfileOpen(false);
                        }}
                        className="p-2 rounded-full bg-white dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] hover:bg-[#F7F5F0] dark:hover:bg-[#1C273A] transition-colors relative"
                        title="Notifications"
                        aria-label="Notifications"
                    >
                        <Bell className="w-4 h-4" />
                        {notifications.length > 0 && (
                            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#B89A56] ring-2 ring-white dark:ring-[#141310]"></span>
                        )}
                    </button>

                    {isNotifOpen && (
                        <div className="absolute right-0 mt-2 w-80 md:w-96 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl z-50 p-4 animate-in fade-in duration-150">
                            <div className="flex items-center justify-between pb-3 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                                <div className="flex items-center gap-2">
                                    <h4 className="font-bold text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Operational Alerts
                                    </h4>
                                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF1DA] text-[#9E7F46] dark:bg-[#D4AF37]/20 dark:text-[#E2B94B]">
                                        {notifications.length}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    {notifications.length > 0 && (
                                        <button
                                            onClick={() => setNotifications([])}
                                            className="text-xs text-[#6B675E] dark:text-[#94A3B8] hover:text-[#B69348]"
                                        >
                                            Clear all
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setIsNotifOpen(false)}
                                        className="text-[#8C877E] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1]"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="py-2 space-y-2 max-h-72 overflow-y-auto">
                                {notifications.length > 0 ? (
                                    notifications.map((n) => (
                                        <div
                                            key={n.id}
                                            className="p-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs hover:border-[#B89A56]/50 transition-all"
                                        >
                                            <div className="flex items-center justify-between font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                                <span className="truncate">
                                                    {n.title}
                                                </span>
                                                <span className="text-[10px] text-[#8C877E] tabular-nums shrink-0">
                                                    {n.time}
                                                </span>
                                            </div>
                                            <p className="text-[#6B675E] dark:text-[#94A3B8] text-[11px] leading-relaxed">
                                                {n.desc}
                                            </p>
                                        </div>
                                    ))
                                ) : (
                                    <div className="py-6 text-center text-xs text-[#8C877E]">
                                        No active notifications.
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Quick Action Button */}
                <button
                    onClick={onOpenQuickAction}
                    className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B89A56] hover:bg-[#A68948] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold shadow-xs transition-colors"
                >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>New Entry</span>
                </button>

                {/* Admin Profile Dropdown */}
                <div className="relative">
                    <button
                        onClick={() => {
                            setIsProfileOpen((prev) => !prev);
                            setIsNotifOpen(false);
                        }}
                        className="flex items-center gap-2 p-1 pr-3 rounded-full bg-white dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50 transition-colors"
                    >
                        <div className="w-7 h-7 rounded-full overflow-hidden bg-[#1C1B18] text-[#FAF8F4] dark:bg-[#D4AF37] dark:text-[#0B111A] flex items-center justify-center font-bold text-[10px] shadow-xs shrink-0">
                            {avatarUrl && !avatarLoadFailed ? (
                                <img
                                    src={avatarUrl}
                                    alt={adminName}
                                    onError={() => setAvatarLoadFailed(true)}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <span>{initials}</span>
                            )}
                        </div>
                        <div className="hidden xl:block text-left text-xs">
                            <div className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC] leading-tight max-w-[120px] truncate">
                                {adminName}
                            </div>
                        </div>
                    </button>

                    {isProfileOpen && (
                        <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl z-50 py-1.5 animate-in fade-in duration-150 text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                            <div className="px-4 py-2 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                                <div className="font-bold truncate">{adminName}</div>
                                <div className="text-[#8C877E] text-[11px] truncate font-medium">
                                    {adminEmail}
                                </div>
                            </div>
                            <Link
                                to="/admin/profile"
                                onClick={() => setIsProfileOpen(false)}
                                className="w-full px-4 py-2 text-left text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] flex items-center gap-2 transition-colors"
                            >
                                <User className="w-3.5 h-3.5 text-[#6B675E] dark:text-[#94A3B8]" />
                                <span>Admin Profile</span>
                            </Link>
                            <Link
                                to="/admin/preferences"
                                onClick={() => setIsProfileOpen(false)}
                                className="w-full px-4 py-2 text-left text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] flex items-center gap-2 transition-colors"
                            >
                                <Settings className="w-3.5 h-3.5 text-[#6B675E] dark:text-[#94A3B8]" />
                                <span>Platform Preferences</span>
                            </Link>
                            <Link
                                to="/admin/manual"
                                onClick={() => setIsProfileOpen(false)}
                                className="w-full px-4 py-2 text-left text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] flex items-center gap-2 transition-colors"
                            >
                                <HelpCircle className="w-3.5 h-3.5 text-[#6B675E] dark:text-[#94A3B8]" />
                                <span>Help &amp; Operations Manual</span>
                            </Link>
                            <div className="border-t border-[#EAE6DC] dark:border-[#1E293B] my-1"></div>
                            <button
                                onClick={() => {
                                    setIsProfileOpen(false);
                                    onSignOut();
                                }}
                                className="w-full px-4 py-2 text-left text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEECEC]/50 dark:hover:bg-[#DC2626]/20 flex items-center gap-2"
                            >
                                <LogOut className="w-3.5 h-3.5" />
                                <span>Sign Out</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default AdminHeader;
