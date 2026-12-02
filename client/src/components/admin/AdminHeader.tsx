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
        <header className="h-16 px-4 md:px-8 bg-[#F8F6F1]/90 dark:bg-[#101F30]/90 backdrop-blur-xl border-b border-[#101F30]/10 dark:border-[#1E344F] flex items-center justify-between sticky top-0 z-30 shadow-xs transition-colors duration-200">
            {/* Left: Hamburger + Breadcrumb */}
            <div className="flex items-center gap-3 overflow-hidden">
                <button
                    onClick={onOpenMobileSidebar}
                    className="md:hidden p-2 rounded-lg text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43] transition-colors"
                    title="Open Navigation Menu"
                    aria-label="Open Navigation Menu"
                >
                    <Menu className="w-5 h-5" />
                </button>

                <nav
                    aria-label="Breadcrumb"
                    className="flex items-center gap-2 text-xs md:text-sm"
                >
                    <span className="text-[#576561] dark:text-[#B3C1BD] font-semibold tracking-wide hidden sm:inline">
                        NEXORA
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#83918D] shrink-0 hidden sm:inline" />
                    <span className="text-[#576561] dark:text-[#B3C1BD] font-medium hidden md:inline">
                        {currentSectionTitle}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#83918D] shrink-0 hidden md:inline" />
                    <span className="font-headline font-bold text-[#101F30] dark:text-[#F8F6F1] text-sm md:text-base truncate">
                        {currentModuleTitle}
                    </span>
                </nav>
            </div>

            {/* Right: Search, Theme Toggle, Notifications, Quick Action, Profile */}
            <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3">
                {/* Omnisearch */}
                <form
                    onSubmit={handleSearchSubmit}
                    className="hidden lg:flex items-center relative"
                >
                    <Search className="w-4 h-4 absolute left-3 text-[#83918D]" />
                    <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search booking ID, customer, provider..."
                        className="w-60 xl:w-72 pl-9 pr-4 py-1.5 text-xs rounded-lg bg-white dark:bg-[#182C43] border border-[#101F30]/15 dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] placeholder-[#83918D] focus:outline-hidden focus:ring-2 focus:ring-[#C6A56B] focus:border-[#C6A56B] transition-colors"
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
                    className="p-2 rounded-lg text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43] border border-transparent hover:border-[#E9E5DD] dark:hover:border-[#1E344F] transition-all relative flex items-center justify-center group"
                >
                    {theme === "dark" ? (
                        <Moon className="w-5 h-5 text-[#E0C797] transition-transform duration-300 group-hover:-rotate-12" />
                    ) : (
                        <Sun className="w-5 h-5 text-[#C6A56B] transition-transform duration-300 group-hover:rotate-45" />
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
                        className="p-2 rounded-lg text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43] transition-colors relative"
                        title="Notifications"
                        aria-label="Notifications"
                    >
                        <Bell className="w-5 h-5" />
                        {notifications.length > 0 && (
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#C6A56B]"></span>
                        )}
                    </button>

                    {isNotifOpen && (
                        <div className="absolute right-0 mt-2 w-80 md:w-96 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-lg z-50 p-4 animate-in fade-in duration-150">
                            <div className="flex items-center justify-between pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                <div className="flex items-center gap-2">
                                    <h4 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                        Operational Alerts
                                    </h4>
                                    <span className="px-1.5 py-0.2 rounded text-[11px] font-bold bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]">
                                        {notifications.length}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    {notifications.length > 0 && (
                                        <button
                                            onClick={() => setNotifications([])}
                                            className="text-xs text-[#576561] dark:text-[#B3C1BD] hover:text-[#C6A56B]"
                                        >
                                            Clear all
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setIsNotifOpen(false)}
                                        className="text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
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
                                            className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-xs hover:border-[#C6A56B]/40 transition-all"
                                        >
                                            <div className="flex items-center justify-between font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                                <span className="truncate">
                                                    {n.title}
                                                </span>
                                                <span className="text-[10px] text-[#83918D] font-mono shrink-0">
                                                    {n.time}
                                                </span>
                                            </div>
                                            <p className="text-[#576561] dark:text-[#B3C1BD] text-[11px] leading-relaxed">
                                                {n.desc}
                                            </p>
                                        </div>
                                    ))
                                ) : (
                                    <div className="py-6 text-center text-xs text-[#83918D]">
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
                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs font-semibold shadow-xs transition-colors"
                >
                    <PlusCircle className="w-4 h-4" />
                    <span>New Entry</span>
                </button>

                {/* Admin Profile Dropdown */}
                <div className="relative">
                    <button
                        onClick={() => {
                            setIsProfileOpen((prev) => !prev);
                            setIsNotifOpen(false);
                        }}
                        className="flex items-center gap-2 p-1 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#182C43] transition-colors"
                    >
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-[#C6A56B] text-[#101F30] flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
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
                            <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1] leading-tight max-w-[120px] truncate">
                                {adminName}
                            </div>
                            <div className="text-[10px] text-[#83918D]">
                                {admin?.role === "admin" ? "Master Admin" : "Administrative Staff"}
                            </div>
                        </div>
                    </button>

                    {isProfileOpen && (
                        <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-lg z-50 py-1.5 animate-in fade-in duration-150 text-xs text-[#101F30] dark:text-[#F8F6F1]">
                            <div className="px-4 py-2 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                <div className="font-bold truncate">{adminName}</div>
                                <div className="text-[#83918D] text-[11px] truncate">
                                    {adminEmail}
                                </div>
                            </div>
                            <Link
                                to="/admin/profile"
                                onClick={() => setIsProfileOpen(false)}
                                className="w-full px-4 py-2 text-left hover:bg-[#FAF8F5] dark:hover:bg-[#182C43] flex items-center gap-2 transition-colors"
                            >
                                <User className="w-3.5 h-3.5 text-[#576561] dark:text-[#B3C1BD]" />
                                <span>Admin Profile</span>
                            </Link>
                            <Link
                                to="/admin/preferences"
                                onClick={() => setIsProfileOpen(false)}
                                className="w-full px-4 py-2 text-left hover:bg-[#FAF8F5] dark:hover:bg-[#182C43] flex items-center gap-2 transition-colors"
                            >
                                <Settings className="w-3.5 h-3.5 text-[#576561] dark:text-[#B3C1BD]" />
                                <span>Platform Preferences</span>
                            </Link>
                            <Link
                                to="/admin/manual"
                                onClick={() => setIsProfileOpen(false)}
                                className="w-full px-4 py-2 text-left hover:bg-[#FAF8F5] dark:hover:bg-[#182C43] flex items-center gap-2 transition-colors"
                            >
                                <HelpCircle className="w-3.5 h-3.5 text-[#576561] dark:text-[#B3C1BD]" />
                                <span>Help &amp; Operations Manual</span>
                            </Link>
                            <div className="border-t border-[#E9E5DD] dark:border-[#1E344F] my-1"></div>
                            <button
                                onClick={() => {
                                    setIsProfileOpen(false);
                                    onSignOut();
                                }}
                                className="w-full px-4 py-2 text-left text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEE2E2]/50 dark:hover:bg-[#DC2626]/20 flex items-center gap-2"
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
