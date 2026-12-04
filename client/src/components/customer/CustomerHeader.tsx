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
import { LocationSelectorModal } from "./LocationSelectorModal";
import {
    getInitials,
    type CustomerProfileData,
    type CustomerNotificationItem,
    type ResolvedLocationResult,
    type ServiceLocationRegion,
} from "../../features/customer/customerApi";

interface CustomerHeaderProps {
    profile: CustomerProfileData;
    notifications: CustomerNotificationItem[];
    locations: ServiceLocationRegion[];
    selectedLocation: string;
    onSelectLocation: (loc: string, resolved?: ResolvedLocationResult) => void;
    searchQuery: string;
    onSearchChange: (q: string) => void;
    onOpenMobileMenu: () => void;
    pageTitle?: string;
}

export const CustomerHeader: React.FC<CustomerHeaderProps> = ({
    profile,
    notifications,
    locations,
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
    const [locationModalOpen, setLocationModalOpen] = useState(false);

    const unreadCount = notifications.filter((n) => !n.read).length;

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            navigate(`/customer/services?q=${encodeURIComponent(searchQuery)}`);
        }
    };

    const firstName = profile.fullName.trim().split(" ")[0] || "Account";

    return (
        <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-6 bg-[#FAF8F4]/90 dark:bg-[#0F1622]/90 backdrop-blur-xl border-b border-[#EAE6DC] dark:border-[#1E293B] shadow-2xs transition-colors">
            {/* Left: Mobile Toggle & Breadcrumb / Location Selector */}
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onOpenMobileMenu}
                    className="p-2 -ml-2 rounded-lg text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#E7E5DE]/60 dark:hover:bg-[#1C273A] md:hidden focus:outline-none"
                    aria-label="Open navigation menu"
                >
                    <Menu className="w-5 h-5" />
                </button>

                {/* Location Selector Pill */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setLocationMenuOpen(!locationMenuOpen)}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#162032] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#B89A56] transition-all shadow-xs"
                        aria-expanded={locationMenuOpen}
                    >
                        <MapPin className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                        <span className="max-w-[130px] sm:max-w-[180px] truncate">
                            {selectedLocation || "Select Location"}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-[#8C877E]" />
                    </button>

                    {/* Location Dropdown */}
                    {locationMenuOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-40"
                                onClick={() => setLocationMenuOpen(false)}
                                aria-hidden="true"
                            />
                            <div className="absolute left-0 z-50 w-64 mt-2 py-2 origin-top-left rounded-xl shadow-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-['Inter','Manrope',system-ui,sans-serif]">
                                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8C877E] border-b border-[#EAE6DC] dark:border-[#1E293B]">
                                    Select Service Area
                                </div>
                                <div className="py-1 max-h-64 overflow-y-auto">
                                    {locations.length === 0 ? (
                                        <p className="px-3 py-2 text-[11px] text-[#8C877E]">
                                            {profile.location?.city
                                                ? `${profile.location.city}${profile.location?.pinCode ? ` (${profile.location.pinCode})` : ""}`
                                                : "No configured service regions"}
                                        </p>
                                    ) : (
                                        locations.map((reg) => {
                                            const isSelected =
                                                selectedLocation === reg.label ||
                                                (reg.primaryPinCode && selectedLocation.includes(reg.primaryPinCode));
                                            return (
                                                <button
                                                    key={reg.id}
                                                    type="button"
                                                    onClick={() => {
                                                        onSelectLocation(reg.label);
                                                        setLocationMenuOpen(false);
                                                    }}
                                                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] transition-colors ${
                                                        isSelected ? "text-[#9E7F46] font-bold" : "text-[#1C1B18] dark:text-[#F8FAFC]"
                                                    }`}
                                                >
                                                    <span>{reg.label}</span>
                                                    {isSelected && <Check className="w-3.5 h-3.5 text-[#9E7F46]" />}
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                                <div className="pt-1.5 mt-1 border-t border-[#EAE6DC] dark:border-[#1E293B] px-2">
                                    <button
                                        type="button"
                                        data-testid="open-location-manager-btn"
                                        onClick={() => {
                                            setLocationMenuOpen(false);
                                            setLocationModalOpen(true);
                                        }}
                                        className="w-full py-2 px-2.5 rounded-lg bg-[#FAF1DA] hover:bg-[#FAE3D9] dark:bg-[#D4AF37]/15 dark:hover:bg-[#B89A56]/25 text-[#9E7F46] dark:text-[#E2B94B] font-bold text-[11px] text-center transition"
                                    >
                                        GPS / Map Pin / PIN / Manual Entry
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                <LocationSelectorModal
                    open={locationModalOpen}
                    onClose={() => setLocationModalOpen(false)}
                    profile={profile}
                    locations={locations}
                    onApplyLocation={(resolved) =>
                        onSelectLocation(resolved.label, resolved)
                    }
                />

                <div className="hidden lg:flex flex-col ml-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[#8C877E]">
                        Customer Desk
                    </span>
                    <span className="text-xs font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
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
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C877E]" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Search Electrician, Plumber, AC Repair…"
                        className="w-full pl-9 pr-4 py-2 text-xs rounded-full bg-white dark:bg-[#162032] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] placeholder-[#7A857F] focus:outline-none focus:border-[#B89A56] transition-colors"
                    />
                </div>
            </form>

            {/* Right: Theme Toggle, Notifications, Avatar */}
            <div className="flex items-center gap-2 sm:gap-3">
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="p-2 rounded-lg text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors focus:outline-none"
                    aria-label={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
                    title={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
                >
                    {theme === "dark" ? (
                        <Sun className="w-4 h-4 text-[#9E7F46]" />
                    ) : (
                        <Moon className="w-4 h-4 text-[#1C1B18]" />
                    )}
                </button>

                <Link
                    to="/customer/notifications"
                    className="relative p-2 rounded-lg text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors focus:outline-none"
                    title="Notifications"
                >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1 right-1 flex items-center justify-center w-4 h-4 text-[9px] font-bold tabular-nums text-white bg-[#B89A56] rounded-full ring-2 ring-[#FAF8F4] dark:ring-[#0F1622]">
                            {unreadCount}
                        </span>
                    )}
                </Link>

                {/* Customer Profile Dropdown */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setUserMenuOpen(!userMenuOpen)}
                        className="flex items-center gap-2 p-1 pr-2 rounded-full bg-white dark:bg-[#162032] border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50 transition-colors focus:outline-none"
                        aria-expanded={userMenuOpen}
                    >
                        {profile.profilePhoto ? (
                            <img
                                src={profile.profilePhoto}
                                alt={profile.fullName}
                                className="object-cover w-7 h-7 rounded-full border border-[#EAE6DC] bg-[#1C1B18]"
                            />
                        ) : (
                            <div className="flex items-center justify-center w-7 h-7 rounded-full bg-[#1C1B18] text-white text-[10px] font-extrabold">
                                {getInitials(profile.fullName)}
                            </div>
                        )}
                        <span className="hidden font-bold text-xs text-[#1C1B18] dark:text-[#F8FAFC] sm:inline max-w-[110px] truncate">
                            {firstName}
                        </span>
                    </button>

                    {userMenuOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-40"
                                onClick={() => setUserMenuOpen(false)}
                                aria-hidden="true"
                            />
                            <div className="absolute right-0 z-50 w-56 mt-2 py-2 origin-top-right rounded-xl shadow-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] font-['Inter','Manrope',system-ui,sans-serif] animate-in fade-in zoom-in-95 duration-100">
                                <div className="px-4 py-2 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                                    <p className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                        {profile.fullName}
                                    </p>
                                    <p className="text-[11px] text-[#9E7F46] truncate font-medium">
                                        {profile.mobile || profile.email}
                                    </p>
                                </div>

                                <div className="py-1">
                                    <Link
                                        to="/customer/profile"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#6B675E] dark:text-[#CBD5E1] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                                    >
                                        <User className="w-3.5 h-3.5 text-[#9E7F46]" />
                                        My Profile
                                    </Link>

                                    <Link
                                        to="/customer/addresses"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#6B675E] dark:text-[#CBD5E1] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                                    >
                                        <MapPin className="w-3.5 h-3.5 text-[#9E7F46]" />
                                        Saved Addresses
                                    </Link>

                                    <Link
                                        to="/customer/bookings"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#6B675E] dark:text-[#CBD5E1] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                                    >
                                        <CalendarCheck className="w-3.5 h-3.5 text-[#9E7F46]" />
                                        My Bookings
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
                                        {signingOut ? "Signing out…" : "Sign Out Portal"}
                                    </button>
                                    {signOutError && (
                                        <p role="alert" className="px-4 py-2 text-xs text-rose-600 dark:text-rose-400">
                                            {signOutError}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
};
