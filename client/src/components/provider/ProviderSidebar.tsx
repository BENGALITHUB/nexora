import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import {
    LayoutDashboard,
    Zap,
    CalendarCheck,
    Clock,
    CalendarDays,
    UserCheck,
    Wrench,
    MapPin,
    ShieldCheck,
    BadgeCheck,
    IndianRupee,
    Building2,
    Star,
    Bell,
    Headphones,
    ChevronLeft,
    ChevronRight,
    X,
    ExternalLink,
} from "lucide-react";
import type { ProviderProfileData } from "../../features/provider/mockProviderData";

const getProviderInitials = (name: string) =>
    name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join("") || "PR";

interface ProviderSidebarProps {
    profile: ProviderProfileData;
    requestsCount: number;
    unreadNotificationsCount: number;
    collapsed: boolean;
    setCollapsed: (collapsed: boolean) => void;
    mobileOpen: boolean;
    setMobileOpen: (open: boolean) => void;
}

interface NavItem {
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | string;
    badgeColor?: string;
}

interface NavGroup {
    title: string;
    items: NavItem[];
}

export const ProviderSidebar: React.FC<ProviderSidebarProps> = ({
    profile,
    requestsCount,
    unreadNotificationsCount,
    collapsed,
    setCollapsed,
    mobileOpen,
    setMobileOpen,
}) => {
    const [avatarError, setAvatarError] = useState(false);
    const navGroups: NavGroup[] = [
        {
            title: "Operations & Jobs",
            items: [
                { label: "Overview", path: "/provider/overview", icon: LayoutDashboard },
                {
                    label: "Incoming Requests",
                    path: "/provider/requests",
                    icon: Zap,
                    badge: requestsCount > 0 ? requestsCount : undefined,
                    badgeColor: "bg-[#E06236] text-white font-bold rounded-full",
                },
                { label: "My Bookings", path: "/provider/bookings", icon: CalendarCheck },
                { label: "My Availability", path: "/provider/availability", icon: Clock },
                { label: "My Schedule", path: "/provider/schedule", icon: CalendarDays },
            ],
        },
        {
            title: "Professional Profile",
            items: [
                { label: "My Profile", path: "/provider/profile", icon: UserCheck },
                { label: "Services & Skills", path: "/provider/services", icon: Wrench },
                { label: "Service Area", path: "/provider/service-area", icon: MapPin },
                {
                    label: "KYC Verification",
                    path: "/provider/kyc",
                    icon: ShieldCheck,
                    badge: profile.providerProfile.kycStatus === "verified" ? "VERIFIED" : "PENDING",
                    badgeColor:
                        profile.providerProfile.kycStatus === "verified"
                            ? "bg-[#164A32] text-[#4ADE80] border border-[#256D4A] rounded-md px-2 py-0.5 text-[9.5px] font-bold tracking-wider"
                            : "bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-md px-2 py-0.5 text-[9.5px] font-bold tracking-wider",
                },
            ],
        },
        {
            title: "Financials",
            items: [
                { label: "Earnings", path: "/provider/earnings", icon: IndianRupee },
                { label: "Settlements & Bank", path: "/provider/settlements", icon: Building2 },
            ],
        },
        {
            title: "Feedback & Support",
            items: [
                { label: "Reviews & Ratings", path: "/provider/reviews", icon: Star },
                {
                    label: "Notifications",
                    path: "/provider/notifications",
                    icon: Bell,
                    badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
                    badgeColor: "bg-[#E06236] text-white font-bold rounded-full",
                },
                { label: "Help & Grievance", path: "/provider/support", icon: Headphones },
            ],
        },
    ];

    const isAvailable = profile.providerProfile.isAvailable;
    const initials = getProviderInitials(profile.fullName);
    const showPhoto = Boolean(profile.profilePhoto) && !avatarError;

    return (
        <>
            {/* Mobile backdrop */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-[#0A1D14]/70 backdrop-blur-sm transition-opacity md:hidden"
                    onClick={() => setMobileOpen(false)}
                    aria-hidden="true"
                />
            )}

            {/* Sidebar Container */}
            <aside
                className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col border-r transition-all duration-300 ease-in-out md:static
                    bg-[#113122] dark:bg-[#0F1622] border-[#1D4230] dark:border-[#1E293B] text-[#F5F4EE] dark:text-[#F8FAFC]
                    ${mobileOpen ? "translate-x-0 w-[280px]" : "-translate-x-full md:translate-x-0"}
                    ${collapsed ? "md:w-[76px]" : "md:w-[260px]"}
                `}
            >
                {/* Brand Header */}
                <div className="flex items-center justify-between h-16 px-4 border-b border-[#1D4230] dark:border-[#1E293B]">
                    <NavLink
                        to="/provider/overview"
                        className="flex items-center gap-3 overflow-hidden text-left focus:outline-none"
                    >
                        <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#E06236] dark:bg-[#151E2E] dark:border dark:border-[#D4AF37]/40 text-white dark:text-[#E2B94B] font-bold text-base shadow-xs shrink-0">
                            N
                        </div>
                        {(!collapsed || mobileOpen) && (
                            <div className="flex flex-col">
                                <span className="text-sm font-extrabold tracking-wider text-white leading-tight">
                                    NEXORA
                                </span>
                                <span className="text-[10px] uppercase font-bold tracking-[0.14em] text-[#EA815A] dark:text-[#E2B94B]">
                                    Provider Desk
                                </span>
                            </div>
                        )}
                    </NavLink>

                    {/* Close mobile button */}
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        className="p-1.5 rounded-lg text-[#9EB2A8] hover:text-white hover:bg-[#19402D] md:hidden focus:outline-none"
                        aria-label="Close menu"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    {/* Desktop collapse toggle */}
                    <button
                        type="button"
                        onClick={() => setCollapsed(!collapsed)}
                        className="hidden md:flex items-center justify-center w-7 h-7 rounded-lg text-[#9EB2A8] hover:text-white hover:bg-[#19402D] transition-colors focus:outline-none"
                        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    >
                        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
                </div>

                {/* Provider Mini Profile Card */}
                {(!collapsed || mobileOpen) ? (
                    <div className="p-3 mx-3 mt-3 rounded-xl bg-[#183E2C]/90 dark:bg-[#131B29] border border-[#24523C] dark:border-[#1E293B] flex items-center gap-3">
                        <div className="relative shrink-0">
                            {showPhoto ? (
                                <img
                                    src={profile.profilePhoto}
                                    alt={profile.fullName}
                                    className="object-cover w-10 h-10 rounded-xl border border-[#34684E] bg-[#224C38]"
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white text-xs font-bold shadow-xs">
                                    {initials}
                                </div>
                            )}
                            <span
                                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#183E2C] ${
                                    isAvailable ? "bg-emerald-400" : "bg-slate-500"
                                }`}
                                title={isAvailable ? "Online for jobs" : "Offline / Paused"}
                            />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <h4 className="text-xs font-bold text-white truncate">
                                    {profile.fullName}
                                </h4>
                                {profile.providerProfile.kycStatus === "verified" && (
                                    <BadgeCheck className="w-3.5 h-3.5 text-[#E06236] shrink-0" />
                                )}
                            </div>
                            <p className="text-[11px] text-[#6ED19A] truncate font-medium">
                                {profile.providerProfile.mainCategory}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] text-[#9BB0A5]">
                                    {profile.providerProfile.serviceArea.split(" ")[0]}
                                </span>
                                <span className="text-[10px] text-amber-400 font-semibold">
                                    ★ {profile.providerProfile.averageRating}
                                </span>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex justify-center mt-3">
                        <div className="relative">
                            {showPhoto ? (
                                <img
                                    src={profile.profilePhoto}
                                    alt={profile.fullName}
                                    className="object-cover w-9 h-9 rounded-xl border border-[#34684E] bg-[#224C38]"
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white text-[11px] font-bold">
                                    {initials}
                                </div>
                            )}
                            <span
                                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#113122] ${
                                    isAvailable ? "bg-emerald-400" : "bg-slate-500"
                                }`}
                            />
                        </div>
                    </div>
                )}

                {/* Navigation Links */}
                <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto custom-scrollbar">
                    {navGroups.map((group) => (
                        <div key={group.title} className="space-y-1">
                            {(!collapsed || mobileOpen) && (
                                <p className="px-3 text-[10px] font-bold tracking-[0.08em] uppercase text-[#6E8B7C] mb-1.5">
                                    {group.title}
                                </p>
                            )}
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <NavLink
                                        key={item.path}
                                        to={item.path}
                                        onClick={() => setMobileOpen(false)}
                                        className={({ isActive }) =>
                                            `group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all duration-150
                                            ${
                                                isActive
                                                    ? "bg-[#19402D] text-white font-semibold border border-[#2F6349] shadow-xs"
                                                    : "text-[#AFC0B7] hover:bg-[#19402D]/60 hover:text-white border border-transparent"
                                            }
                                            ${collapsed && !mobileOpen ? "justify-center px-0" : ""}
                                        `}
                                        title={collapsed && !mobileOpen ? item.label : undefined}
                                    >
                                        {({ isActive }) => (
                                            <>
                                                <Icon
                                                    className={`w-4 h-4 shrink-0 transition-colors ${
                                                        isActive
                                                            ? "text-[#E06236]"
                                                            : "text-[#8EA499] group-hover:text-white"
                                                    }`}
                                                />
                                                {(!collapsed || mobileOpen) && (
                                                    <span className="truncate flex-1">{item.label}</span>
                                                )}
                                                {(!collapsed || mobileOpen) && item.badge !== undefined && (
                                                    <span
                                                        className={`ml-auto min-w-[18px] h-[18px] px-1.5 inline-flex items-center justify-center text-[10px] font-bold leading-none ${
                                                            item.badgeColor || "bg-[#E06236] text-white rounded-full"
                                                        }`}
                                                    >
                                                        {item.badge}
                                                    </span>
                                                )}
                                            </>
                                        )}
                                    </NavLink>
                                );
                            })}
                        </div>
                    ))}
                </nav>

                {/* Bottom Footer Actions */}
                <div className="p-3 border-t border-[#1D4230] bg-[#0D271A]/60">
                    {(!collapsed || mobileOpen) ? (
                        <div className="flex flex-col gap-2">
                            <a
                                href="/"
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#9EB2A8] hover:text-white hover:bg-[#19402D]/60 transition-colors"
                            >
                                <span className="flex items-center gap-2">
                                    <ExternalLink className="w-3.5 h-3.5 text-[#8EA499]" />
                                    Customer View
                                </span>
                                <span className="text-[10px] text-[#7E968A]">Dinhata Hub</span>
                            </a>
                        </div>
                    ) : (
                        <div className="flex justify-center">
                            <a
                                href="/"
                                target="_blank"
                                rel="noreferrer"
                                className="p-2 rounded-lg text-[#9EB2A8] hover:text-white hover:bg-[#19402D]"
                                title="Customer View"
                            >
                                <ExternalLink className="w-4 h-4" />
                            </a>
                        </div>
                    )}
                </div>
            </aside>
        </>
    );
};
