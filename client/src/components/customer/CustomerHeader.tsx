import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    Menu,
    Sun,
    Moon,
    Bell,
    MapPin,
    Search,
    ChevronDown,
    User,
    CalendarCheck,
    LogOut,
    Check,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useAccountSignOut } from "../../features/auth/useAccountSignOut";
import {
    AVAILABLE_REGIONS,
    type CustomerProfileData,
    type CustomerNotificationItem,
} from "../../features/customer/mockCustomerData";

interface CustomerHeaderProps {
    profile: CustomerProfileData;
    notifications: CustomerNotificationItem[];
    selectedLocation: string;
    onSelectLocation: (loc: string) => void;
    searchQuery: string;
    onSearchChange: (q: string) => void;
    onOpenMobileMenu: () => void;
    pageTitle?: string;
}

export const CustomerHeader: React.FC<CustomerHeaderProps> = ({
    profile,
    notifications,
    selectedLocation,
    onSelectLocation,
    searchQuery,
    onSearchChange,
    onOpenMobileMenu,
    pageTitle = "Dashboard",
}) => {
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const { signOut, signingOut, signOutError } = useAccountSignOut();
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [locationMenuOpen, setLocationMenuOpen] = useState(false);

    const unreadCount = notifications.filter((n) => !n.read).length;

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            navigate(`/customer/services?q=${encodeURIComponent(searchQuery)}`);
        }
    };

    return (
        <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-6 bg-[#F8F6F1] dark:bg-[#101F30] border-b border-[#E9E5DD] dark:border-[#1E344F] transition-colors">
            {/* Left: Mobile Toggle & Breadcrumb / Location Selector */}
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onOpenMobileMenu}
                    className="p-2 -ml-2 rounded-lg text-[#576561] dark:text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#E9E5DD]/50 dark:hover:bg-[#182C43] md:hidden focus:outline-none"
                    aria-label="Open navigation menu"
                >
                    <Menu className="w-5 h-5" />
                </button>

                {/* Location Selector Pill */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setLocationMenuOpen(!locationMenuOpen)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B] transition-all shadow-sm"
                        aria-expanded={locationMenuOpen}
                    >
                        <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                        <span className="max-w-[130px] sm:max-w-[180px] truncate">{selectedLocation}</span>
                        <ChevronDown className="w-3.5 h-3.5 text-[#83918D]" />
                    </button>

                    {/* Location Dropdown */}
                    {locationMenuOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-40"
                                onClick={() => setLocationMenuOpen(false)}
                                aria-hidden="true"
                            />
                            <div className="absolute left-0 z-50 w-64 mt-2 py-2 origin-top-left rounded-xl shadow-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-['Manrope',sans-serif]">
                                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#83918D] border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                    Select Service Area (Cooch Behar Dist.)
                                </div>
                                <div className="py-1">
                                    {AVAILABLE_REGIONS.map((reg) => {
                                        const isSelected = selectedLocation.includes(reg.pinCode);
                                        return (
                                            <button
                                                key={reg.pinCode}
                                                type="button"
                                                onClick={() => {
                                                    onSelectLocation(`${reg.label} (${reg.pinCode})`);
                                                    setLocationMenuOpen(false);
                                                }}
                                                className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[#F8F6F1] dark:hover:bg-[#182C43] transition-colors ${
                                                    isSelected ? "text-[#C6A56B] font-bold" : "text-[#101F30] dark:text-[#F8F6F1]"
                                                }`}
                                            >
                                                <span>{reg.label}</span>
                                                {isSelected && <Check className="w-3.5 h-3.5 text-[#C6A56B]" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </>
                    )}
                </div>

                <div className="hidden lg:flex flex-col ml-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[#83918D]">
                        Customer Desk
                    </span>
                    <span className="text-xs font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {pageTitle}
                    </span>
                </div>
            </div>

            {/* Center: Search Input */}
            <form
                onSubmit={handleSearchSubmit}
                className="hidden md:flex items-center flex-1 max-w-xs lg:max-w-md mx-4"
            >
                <div className="relative w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Search Electrician, Plumber, AC Repair…"
                        className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-white dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] placeholder-[#83918D] focus:outline-none focus:border-[#C6A56B] transition-colors"
                    />
                </div>
            </form>

            {/* Right: Theme Toggle, Notifications, Avatar */}
            <div className="flex items-center gap-2 sm:gap-3">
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
                    to="/customer/notifications"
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

                {/* Customer Profile Dropdown */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setUserMenuOpen(!userMenuOpen)}
                        className="flex items-center gap-2 p-1 rounded-xl hover:bg-[#E9E5DD]/60 dark:hover:bg-[#182C43] transition-colors focus:outline-none"
                        aria-expanded={userMenuOpen}
                    >
                        <img
                            src={profile.profilePhoto || "/provider-avatar.jpg"}
                            alt={profile.fullName}
                            className="object-cover w-8 h-8 rounded-lg border border-[#C6A56B]/60 bg-[#182C43]"
                            onError={(e) => {
                                (e.target as HTMLElement).style.display = "none";
                            }}
                        />
                        <span className="hidden font-bold text-xs text-[#101F30] dark:text-[#F8F6F1] sm:inline max-w-[110px] truncate">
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
                            <div className="absolute right-0 z-50 w-56 mt-2 py-2 origin-top-right rounded-xl shadow-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] font-['Manrope',sans-serif] animate-in fade-in zoom-in-95 duration-100">
                                <div className="px-4 py-2 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                    <p className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                        {profile.fullName}
                                    </p>
                                    <p className="text-[11px] text-[#C6A56B] truncate font-medium">
                                        {profile.mobile}
                                    </p>
                                </div>

                                <div className="py-1">
                                    <Link
                                        to="/customer/profile"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                    >
                                        <User className="w-3.5 h-3.5 text-[#C6A56B]" />
                                        My Profile
                                    </Link>

                                    <Link
                                        to="/customer/addresses"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                    >
                                        <MapPin className="w-3.5 h-3.5 text-[#C6A56B]" />
                                        Saved Addresses
                                    </Link>

                                    <Link
                                        to="/customer/bookings"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                    >
                                        <CalendarCheck className="w-3.5 h-3.5 text-[#C6A56B]" />
                                        My Bookings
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
                                        {signingOut ? "Signing out…" : "Sign Out Portal"}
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
