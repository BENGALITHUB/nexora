import React from "react";
import { NavLink } from "react-router-dom";
import {
    LayoutDashboard,
    Zap,
    CalendarCheck,
    Clock,
    CalendarDays,
    Repeat,
    FileText,
    UserCheck,
    Wrench,
    MapPin,
    ShieldCheck,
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
import { getInitials, type ProviderProfileData } from "../../features/provider/providerApi";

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
                    badgeColor: "bg-amber-500 text-white animate-pulse",
                },
                { label: "My Bookings", path: "/provider/bookings", icon: CalendarCheck },
                { label: "Ongoing Enquiries", path: "/provider/ongoing-enquiries", icon: Repeat },
                { label: "My Proposals", path: "/provider/proposals", icon: FileText },
                { label: "My Ongoing Engagements", path: "/provider/ongoing-engagements", icon: CalendarCheck },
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
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : "bg-amber-500/20 text-amber-300 border border-amber-500/30",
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
                    badgeColor: "bg-[#C6A56B] text-[#0A1420]",
                },
                { label: "Help & Grievance", path: "/provider/support", icon: Headphones },
            ],
        },
    ];

    const isAvailable = profile.providerProfile.isAvailable;

    return (
        <>
            {/* Mobile backdrop */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-[#0A1420]/70 backdrop-blur-sm transition-opacity md:hidden"
                    onClick={() => setMobileOpen(false)}
                    aria-hidden="true"
                />
            )}

            {/* Sidebar Container */}
            <aside
                className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col border-r transition-all duration-300 ease-in-out md:static
                    bg-[#101F30] border-[#1E344F] text-[#F8F6F1]
                    ${mobileOpen ? "translate-x-0 w-[280px]" : "-translate-x-full md:translate-x-0"}
                    ${collapsed ? "md:w-[76px]" : "md:w-[270px]"}
                `}
            >
                {/* Brand Header */}
                <div className="flex items-center justify-between h-16 px-4 border-b border-[#1E344F]">
                    <NavLink
                        to="/provider/overview"
                        className="flex items-center gap-3 overflow-hidden text-left focus:outline-none"
                    >
                        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[#C6A56B] to-[#9E7F46] text-[#0A1420] font-black text-lg shadow-md shrink-0">
                            N
                        </div>
                        {(!collapsed || mobileOpen) && (
                            <div className="flex flex-col">
                                <span className="font-['Manrope',sans-serif] text-base font-extrabold tracking-wider text-[#F8F6F1]">
                                    NEXORA
                                </span>
                                <span className="text-[10px] uppercase font-bold tracking-widest text-[#C6A56B]">
                                    Provider Desk
                                </span>
                            </div>
                        )}
                    </NavLink>

                    {/* Close mobile button */}
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        className="p-1.5 rounded-lg text-[#83918D] hover:text-[#F8F6F1] hover:bg-[#182C43] md:hidden focus:outline-none"
                        aria-label="Close menu"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    {/* Desktop collapse toggle */}
                    <button
                        type="button"
                        onClick={() => setCollapsed(!collapsed)}
                        className="hidden md:flex items-center justify-center w-7 h-7 rounded-lg text-[#83918D] hover:text-[#C6A56B] hover:bg-[#182C43] transition-colors focus:outline-none"
                        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    >
                        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
                </div>

                {/* Provider Mini Profile Card */}
                {(!collapsed || mobileOpen) ? (
                    <div className="p-3 mx-3 mt-3 rounded-xl bg-[#0A1420]/60 border border-[#1E344F] flex items-center gap-3">
                        <div className="relative shrink-0">
                            <div className="w-11 h-11 rounded-lg border border-[#C6A56B]/40 bg-[#182C43] overflow-hidden flex items-center justify-center">
                                {profile.profilePhoto ? (
                                    <img
                                        src={profile.profilePhoto}
                                        alt={profile.fullName}
                                        className="object-cover w-full h-full"
                                    />
                                ) : (
                                    <span className="text-xs font-black text-[#C6A56B]">
                                        {getInitials(profile.fullName)}
                                    </span>
                                )}
                            </div>
                            <span
                                className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-[#101F30] ${
                                    isAvailable ? "bg-emerald-500 animate-pulse" : "bg-slate-500"
                                }`}
                                title={isAvailable ? "Online for jobs" : "Offline / Paused"}
                            />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <h4 className="text-xs font-bold text-[#F8F6F1] truncate">
                                    {profile.fullName}
                                </h4>
                                {profile.providerProfile.kycStatus === "verified" && (
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                )}
                            </div>
                            <p className="text-[11px] text-[#C6A56B] truncate font-medium">
                                {profile.providerProfile.mainCategory || "Trade not set"}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] text-[#83918D] truncate">
                                    {profile.location?.city || profile.providerProfile.serviceArea || "Area not set"}
                                </span>
                                <span className="text-[10px] text-amber-400 font-bold shrink-0">
                                    {(profile.providerProfile.averageRating ?? 0) > 0
                                        ? `★ ${profile.providerProfile.averageRating.toFixed(1)}`
                                        : "New"}
                                </span>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex justify-center mt-3">
                        <div className="relative">
                            <div className="w-9 h-9 rounded-lg border border-[#C6A56B]/40 bg-[#182C43] overflow-hidden flex items-center justify-center">
                                {profile.profilePhoto ? (
                                    <img
                                        src={profile.profilePhoto}
                                        alt={profile.fullName}
                                        className="object-cover w-full h-full"
                                    />
                                ) : (
                                    <span className="text-[10px] font-black text-[#C6A56B]">
                                        {getInitials(profile.fullName)}
                                    </span>
                                )}
                            </div>
                            <span
                                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#101F30] ${
                                    isAvailable ? "bg-emerald-500" : "bg-slate-500"
                                }`}
                            />
                        </div>
                    </div>
                )}

                {/* Navigation Links */}
                <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto custom-scrollbar">
                    {navGroups.map((group) => (
                        <div key={group.title} className="space-y-1">
                            {(!collapsed || mobileOpen) && (
                                <p className="px-3 text-[10px] font-bold tracking-wider uppercase text-[#83918D]/70 mb-1.5">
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
                                            `group relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-150
                                            ${
                                                isActive
                                                    ? "bg-[#182C43] text-[#C6A56B] font-semibold shadow-inner"
                                                    : "text-[#83918D] hover:bg-[#182C43]/50 hover:text-[#F8F6F1]"
                                            }
                                            ${collapsed && !mobileOpen ? "justify-center px-0" : ""}
                                        `}
                                        title={collapsed && !mobileOpen ? item.label : undefined}
                                    >
                                        {({ isActive }) => (
                                            <>
                                                {isActive && (
                                                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-[#C6A56B] rounded-r-full" />
                                                )}
                                                <Icon
                                                    className={`w-4 h-4 shrink-0 transition-colors ${
                                                        isActive
                                                            ? "text-[#C6A56B]"
                                                            : "text-[#83918D] group-hover:text-[#F8F6F1]"
                                                    }`}
                                                />
                                                {(!collapsed || mobileOpen) && (
                                                    <span className="truncate flex-1">{item.label}</span>
                                                )}
                                                {(!collapsed || mobileOpen) && item.badge !== undefined && (
                                                    <span
                                                        className={`ml-auto px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                                                            item.badgeColor || "bg-[#182C43] text-[#C6A56B]"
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
                <div className="p-3 border-t border-[#1E344F] bg-[#0A1420]/40">
                    {(!collapsed || mobileOpen) ? (
                        <div className="flex flex-col gap-2">
                            <a
                                href="/"
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#83918D] hover:text-[#F8F6F1] hover:bg-[#182C43]/50 transition-colors"
                            >
                                <span className="flex items-center gap-2">
                                    <ExternalLink className="w-3.5 h-3.5 text-[#C6A56B]" />
                                    Customer View
                                </span>
                                <span className="text-[10px] text-[#83918D]/70 truncate max-w-[110px]">
                                    {profile.location?.city
                                        ? `${profile.location.city} Hub`
                                        : "Provider Hub"}
                                </span>
                            </a>
                        </div>
                    ) : (
                        <div className="flex justify-center">
                            <a
                                href="/"
                                target="_blank"
                                rel="noreferrer"
                                className="p-2 rounded-lg text-[#83918D] hover:text-[#C6A56B] hover:bg-[#182C43]"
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
