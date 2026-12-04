import React from "react";
import { NavLink } from "react-router-dom";
import {
    LayoutDashboard,
    Compass,
    Users,
    Zap,
    CalendarCheck,
    HardHat,
    MessageSquare,
    Bell,
    CreditCard,
    Star,
    User,
    MapPin,
    Headphones,
    Settings,
    ChevronLeft,
    ChevronRight,
    X,
    ExternalLink,
} from "lucide-react";
import {
    getInitials,
    type CustomerProfileData,
} from "../../features/customer/customerApi";

interface CustomerSidebarProps {
    profile: CustomerProfileData;
    pendingRequestsCount: number;
    activeBookingsCount: number;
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

export const CustomerSidebar: React.FC<CustomerSidebarProps> = ({
    profile,
    pendingRequestsCount,
    activeBookingsCount,
    unreadNotificationsCount,
    collapsed,
    setCollapsed,
    mobileOpen,
    setMobileOpen,
}) => {
    const navGroups: NavGroup[] = [
        {
            title: "Main",
            items: [
                { label: "Overview", path: "/customer/overview", icon: LayoutDashboard },
                { label: "Explore Services", path: "/customer/services", icon: Compass },
                { label: "Find Professionals", path: "/customer/professionals", icon: Users },
                {
                    label: "My Service Requests",
                    path: "/customer/requests",
                    icon: Zap,
                    badge: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
                    badgeColor: "bg-[#E06236] text-white font-bold",
                },
                {
                    label: "My Bookings",
                    path: "/customer/bookings",
                    icon: CalendarCheck,
                    badge: activeBookingsCount > 0 ? activeBookingsCount : undefined,
                    badgeColor: "bg-[#E06236] text-white font-bold",
                },
            ],
        },
        {
            title: "My Activities",
            items: [
                { label: "Manpower Requirements", path: "/customer/manpower", icon: HardHat },
                { label: "Messages", path: "/customer/messages", icon: MessageSquare },
                {
                    label: "Notifications",
                    path: "/customer/notifications",
                    icon: Bell,
                    badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
                    badgeColor: "bg-[#E06236] text-white font-bold",
                },
                { label: "Payment History", path: "/customer/payments", icon: CreditCard },
                { label: "My Reviews", path: "/customer/reviews", icon: Star },
            ],
        },
        {
            title: "Account",
            items: [
                { label: "My Profile", path: "/customer/profile", icon: User },
                { label: "Saved Addresses", path: "/customer/addresses", icon: MapPin },
                { label: "Help & Support", path: "/customer/support", icon: Headphones },
                { label: "Settings", path: "/customer/settings", icon: Settings },
            ],
        },
    ];

    return (
        <>
            {/* Mobile Backdrop */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-[#0A1D14]/70 backdrop-blur-sm transition-opacity md:hidden"
                    onClick={() => setMobileOpen(false)}
                    aria-hidden="true"
                />
            )}

            {/* Sidebar Element */}
            <aside
                className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col border-r transition-all duration-300 ease-in-out md:static
                    bg-[#113122] dark:bg-[#0F1622] border-[#1D4230] dark:border-[#1E293B] text-[#F5F4EE] dark:text-[#F8FAFC]
                    ${mobileOpen ? "translate-x-0 w-[280px]" : "-translate-x-full md:translate-x-0"}
                    ${collapsed ? "md:w-[76px]" : "md:w-[270px]"}
                `}
            >
                {/* Brand Header */}
                <div className="flex items-center justify-between h-16 px-4 border-b border-[#1D4230] dark:border-[#1E293B]">
                    <NavLink
                        to="/customer/overview"
                        className="flex items-center gap-3 overflow-hidden text-left focus:outline-none"
                    >
                        <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#E06236] dark:bg-[#151E2E] dark:border dark:border-[#D4AF37]/40 text-white dark:text-[#E2B94B] font-bold text-base shadow-sm shrink-0">
                            N
                        </div>
                        {(!collapsed || mobileOpen) && (
                            <div className="flex flex-col">
                                <span className="font-['Inter','Manrope',system-ui,sans-serif] text-base font-bold tracking-wider text-white">
                                    NEXORA
                                </span>
                                <span className="text-[10px] uppercase font-bold tracking-widest text-[#EA815A] dark:text-[#E2B94B]">
                                    Customer Portal
                                </span>
                            </div>
                        )}
                    </NavLink>

                    {/* Mobile Close Button */}
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        className="p-1.5 rounded-lg text-[#9EB2A8] hover:text-white hover:bg-[#19402D] md:hidden focus:outline-none"
                        aria-label="Close menu"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    {/* Desktop Collapse Toggle */}
                    <button
                        type="button"
                        onClick={() => setCollapsed(!collapsed)}
                        className="hidden md:flex items-center justify-center w-7 h-7 rounded-lg text-[#9EB2A8] hover:text-white hover:bg-[#19402D] transition-colors focus:outline-none"
                        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    >
                        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
                </div>

                {/* Customer Mini Profile Card */}
                {(!collapsed || mobileOpen) ? (
                    <div className="p-3 mx-3 mt-3 rounded-xl bg-[#183E2C]/90 dark:bg-[#131B29] border border-[#24523C] dark:border-[#1E293B] flex items-center gap-3">
                        {profile.profilePhoto ? (
                            <img
                                src={profile.profilePhoto}
                                alt={profile.fullName}
                                className="object-cover w-10 h-10 rounded-xl border border-[#34684E] bg-[#224C38] shrink-0"
                            />
                        ) : (
                            <div className="flex items-center justify-center w-10 h-10 rounded-xl border border-[#34684E] bg-[#224C38] text-[#F5F4EE] text-xs font-extrabold shrink-0">
                                {getInitials(profile.fullName)}
                            </div>
                        )}
                        <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-bold text-white truncate">
                                {profile.fullName}
                            </h4>
                            <p className="text-[11px] text-[#9BB0A5] truncate font-medium">
                                {[profile.location?.city, profile.location?.district].filter(Boolean).join(" • ") ||
                                    "Location not set"}
                            </p>
                            <p className="text-[10px] text-emerald-400 truncate flex items-center gap-1.5 mt-0.5 font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                                <span className="truncate">
                                    {profile.stats?.activeBookings ?? 0} active{" "}
                                    {(profile.stats?.activeBookings ?? 0) === 1 ? "booking" : "bookings"}
                                </span>
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="flex justify-center mt-3">
                        {profile.profilePhoto ? (
                            <img
                                src={profile.profilePhoto}
                                alt={profile.fullName}
                                className="object-cover w-9 h-9 rounded-xl border border-[#34684E] bg-[#224C38]"
                            />
                        ) : (
                            <div className="flex items-center justify-center w-9 h-9 rounded-xl border border-[#34684E] bg-[#224C38] text-[#F5F4EE] text-[11px] font-extrabold">
                                {getInitials(profile.fullName)}
                            </div>
                        )}
                    </div>
                )}

                {/* Navigation Groups */}
                <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto custom-scrollbar">
                    {navGroups.map((group) => (
                        <div key={group.title} className="space-y-1">
                            {(!collapsed || mobileOpen) && (
                                <p className="px-3 text-[10px] font-bold tracking-wider uppercase text-[#7E968A] mb-1.5">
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
                                                {isActive && (
                                                    <span className="absolute left-0 top-2 bottom-2 w-1 bg-[#E06236] rounded-r-full" />
                                                )}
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
                                                        className={`ml-auto min-w-[18px] h-[18px] px-1.5 inline-flex items-center justify-center rounded-full text-[10px] font-bold leading-none ${
                                                            item.badgeColor || "bg-[#E06236] text-white"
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

                {/* Bottom Link to Public Landing Page */}
                <div className="p-3 border-t border-[#1D4230] bg-[#0D271A]/60">
                    {(!collapsed || mobileOpen) ? (
                        <a
                            href="/"
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#9EB2A8] hover:text-white hover:bg-[#19402D]/60 transition-colors"
                        >
                            <span className="flex items-center gap-2">
                                <ExternalLink className="w-3.5 h-3.5 text-[#8EA499]" />
                                NEXORA Home
                            </span>
                            <span className="text-[10px] text-[#7E968A]">Explore More</span>
                        </a>
                    ) : (
                        <div className="flex justify-center">
                            <a
                                href="/"
                                target="_blank"
                                rel="noreferrer"
                                className="p-2 rounded-lg text-[#9EB2A8] hover:text-white hover:bg-[#19402D]"
                                title="NEXORA Home"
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
