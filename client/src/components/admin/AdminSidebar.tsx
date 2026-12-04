import React, { useState, useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
    LayoutDashboard,
    Users,
    HardHat,
    ShieldCheck,
    Layers,
    Inbox,
    Radar,
    CalendarCheck,
    Briefcase,
    CreditCard,
    BadgeIndianRupee,
    Star,
    LifeBuoy,
    Bell,
    MapPin,
    BarChart3,
    Settings,
    UserCheck,
    ScrollText,
    FileText,
    Shield,
    X,
    LogOut,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";
import { ADMIN_NAVIGATION } from "../../data/mockAdminData";
import { useAdmin } from "../../context/AdminContext";
import {
    getAdminSidebarCounts,
    type AdminProfileData,
    type AdminSidebarCounts,
} from "../../features/admin/adminManagementApi";

function getLiveBadge(
    itemId: string,
    counts: AdminSidebarCounts | null,
    fallbackBadge?: string
): string | undefined {
    if (!counts) return fallbackBadge;
    switch (itemId) {
        case "customers":
            return typeof counts.customers === "number"
                ? counts.customers.toLocaleString("en-IN")
                : undefined;
        case "providers":
            return typeof counts.providers === "number"
                ? counts.providers.toLocaleString("en-IN")
                : undefined;
        case "kyc":
            return counts.kycPending > 0 ? `${counts.kycPending} New` : undefined;
        case "requests":
            return counts.liveServiceRequests > 0
                ? `${counts.liveServiceRequests} Live`
                : undefined;
        case "manpower":
            return counts.pendingManpower > 0
                ? `${counts.pendingManpower} Pending`
                : undefined;
        case "complaints":
            return counts.openComplaints > 0
                ? `${counts.openComplaints} Open`
                : undefined;
        default:
            return fallbackBadge;
    }
}

const iconMap: Record<string, React.ElementType> = {
    LayoutDashboard,
    Users,
    HardHat,
    ShieldCheck,
    Layers,
    Inbox,
    Radar,
    CalendarCheck,
    Briefcase,
    CreditCard,
    BadgeIndianRupee,
    Star,
    LifeBuoy,
    Bell,
    MapPin,
    BarChart3,
    Settings,
    UserCheck,
    ScrollText,
    FileText,
    Shield,
};

interface AdminSidebarProps {
    isCollapsed: boolean;
    isMobileOpen: boolean;
    onToggleCollapse: () => void;
    onCloseMobile: () => void;
    onSignOut: () => void;
    admin?: AdminProfileData | null;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
    isCollapsed,
    isMobileOpen,
    onToggleCollapse,
    onCloseMobile,
    onSignOut,
    admin: propAdmin,
}) => {
    const { admin: contextAdmin } = useAdmin();
    const admin = propAdmin !== undefined ? propAdmin : contextAdmin;
    const location = useLocation();

    const adminName = admin?.fullName || "NEXORA Admin";
    const avatarUrl = admin?.profilePhoto?.secureUrl || undefined;
    const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
    const [counts, setCounts] = useState<AdminSidebarCounts | null>(null);

    useEffect(() => {
        setAvatarLoadFailed(false);
    }, [avatarUrl]);

    useEffect(() => {
        let cancelled = false;
        getAdminSidebarCounts()
            .then((data) => {
                if (!cancelled) {
                    setCounts(data);
                }
            })
            .catch(() => {
                // Keep existing counts if background refresh fails
            });
        return () => {
            cancelled = true;
        };
    }, [location.pathname]);
    const initials =
        adminName
            .trim()
            .split(" ")
            .map((n) => n[0])
            .slice(0, 2)
            .join("")
            .toUpperCase() || "NA";

    const roleTitle =
        admin?.role === "admin"
            ? "Super Admin (HQ)"
            : (admin?.role || "Staff Admin");
    return (
        <>
            {/* Mobile Drawer Backdrop */}
            {isMobileOpen && (
                <div
                    onClick={onCloseMobile}
                    className="fixed inset-0 z-40 bg-[#0A1420]/65 backdrop-blur-sm md:hidden animate-in fade-in duration-200"
                />
            )}

            {/* Main Sidebar Container */}
            <aside
                className={`fixed md:sticky top-0 left-0 h-screen bg-[#101F30] text-[#F8F6F1] border-r border-[#1E344F]/60 dark:border-[#1E344F] z-50 flex flex-col shrink-0 transition-all duration-300 shadow-md ${
                    isMobileOpen
                        ? "translate-x-0"
                        : "-translate-x-full md:translate-x-0"
                } ${isCollapsed ? "md:w-20" : "md:w-68 w-72"}`}
            >
                {/* Header / Branding */}
                <div className="h-16 px-4 flex items-center justify-between border-b border-[#1E344F]/60 dark:border-[#1E344F]">
                    <div className="flex items-center gap-3 overflow-hidden">
                        <span className="grid size-9 place-items-center rounded-full border border-[#C6A56B] bg-[#C6A56B] font-['Cormorant_Garamond',Georgia,serif] text-xl font-bold text-[#101F30] shrink-0 shadow-[0_4px_16px_rgba(198,165,107,0.28)]">
                            N
                        </span>
                        {!isCollapsed && (
                            <div className="truncate">
                                <span className="font-['Cormorant_Garamond',Georgia,serif] text-[1.25rem] font-bold tracking-[0.17em] text-[#F8F6F1] block leading-tight">
                                    NEXORA
                                </span>
                                <span className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-[#B3C1BD] block truncate">
                                    Services &amp; Manpower
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Desktop collapse toggle & Mobile close */}
                    <div className="flex items-center">
                        <button
                            onClick={onCloseMobile}
                            className="md:hidden text-[#B3C1BD] hover:text-[#C6A56B] p-1"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <button
                            onClick={onToggleCollapse}
                            className="hidden md:flex text-[#B3C1BD] hover:text-[#C6A56B] p-1.5 rounded-lg hover:bg-[#182C43] transition-colors"
                            title={
                                isCollapsed
                                    ? "Expand Sidebar"
                                    : "Collapse Sidebar"
                            }
                        >
                            {isCollapsed ? (
                                <ChevronRight className="w-4 h-4" />
                            ) : (
                                <ChevronLeft className="w-4 h-4" />
                            )}
                        </button>
                    </div>
                </div>

                {/* Live Marketplace Status Indicator */}
                {!isCollapsed ? (
                    <div className="px-4 py-2.5 bg-[#0A1420]/50 border-b border-[#1E344F]/60 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse"></span>
                            <span className="text-[#B3C1BD] font-medium text-[11px]">
                                Cooch Behar &amp; Dinhata
                            </span>
                        </div>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#C6A56B]/15 text-[#E0C797] border border-[#C6A56B]/30">
                            LIVE
                        </span>
                    </div>
                ) : (
                    <div
                        className="py-2 flex justify-center border-b border-[#1E344F]/60"
                        title="Cooch Behar & Dinhata: LIVE"
                    >
                        <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse"></span>
                    </div>
                )}

                {/* Navigation Section Links */}
                <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4 scrollbar-thin scrollbar-thumb-[#182C43]">
                    {ADMIN_NAVIGATION.map((section) => (
                        <div key={section.title} className="space-y-1">
                            {!isCollapsed && (
                                <div className="px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-[#83918D] uppercase">
                                    {section.title}
                                </div>
                            )}
                            {section.items.map((item) => {
                                const IconComponent =
                                    iconMap[item.icon] || LayoutDashboard;
                                const liveBadge = getLiveBadge(
                                    item.id,
                                    counts,
                                    item.badge
                                );

                                return (
                                    <NavLink
                                        key={item.id}
                                        to={item.path}
                                        onClick={onCloseMobile}
                                        title={
                                            isCollapsed ? item.name : undefined
                                        }
                                        className={({ isActive }) =>
                                            `flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-medium transition-all ${
                                                isActive
                                                    ? "bg-[#182C43] text-white border-l-4 border-[#C6A56B] shadow-xs font-semibold"
                                                    : "text-[#B3C1BD] hover:text-[#F8F6F1] hover:bg-[#182C43]/60"
                                            } ${isCollapsed ? "justify-center px-0" : ""}`
                                        }
                                    >
                                        <div className="flex items-center gap-3 truncate">
                                            <IconComponent className="w-4 h-4 shrink-0 text-[#C6A56B]" />
                                            {!isCollapsed && (
                                                <span className="truncate">
                                                    {item.name}
                                                </span>
                                            )}
                                        </div>

                                        {!isCollapsed && liveBadge && (
                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#C6A56B]/20 text-[#E0C797] border border-[#C6A56B]/40 shrink-0">
                                                {liveBadge}
                                            </span>
                                        )}
                                    </NavLink>
                                );
                            })}
                        </div>
                    ))}
                </div>

                {/* User Profile Card / Footer */}
                <div className="p-3 border-t border-[#1E344F]/60 bg-[#0A1420]/50 flex items-center justify-between">
                    <Link
                        to="/admin/profile"
                        title={isCollapsed ? `${adminName} - Admin Profile` : "View Admin Profile"}
                        className="flex items-center gap-2.5 overflow-hidden group hover:opacity-90 transition-opacity flex-1 min-w-0 mr-1"
                    >
                        <span className="grid size-9 place-items-center rounded-full border border-[#C6A56B]/40 bg-[#C6A56B]/20 text-[#E0C797] font-bold text-xs shrink-0 shadow-xs overflow-hidden">
                            {avatarUrl && !avatarLoadFailed ? (
                                <img
                                    src={avatarUrl}
                                    alt={adminName}
                                    onError={() => setAvatarLoadFailed(true)}
                                    className="w-full h-full object-cover rounded-full"
                                />
                            ) : (
                                <span>{initials}</span>
                            )}
                        </span>
                        {!isCollapsed && (
                            <div className="overflow-hidden text-left">
                                <div className="text-xs font-semibold text-[#F8F6F1] group-hover:text-[#C6A56B] transition-colors truncate">
                                    {adminName}
                                </div>
                                <div className="text-[11px] text-[#B3C1BD] truncate">
                                    {roleTitle}
                                </div>
                            </div>
                        )}
                    </Link>

                    <button
                        onClick={onSignOut}
                        title="Sign Out"
                        className="text-[#B3C1BD] hover:text-[#C6A56B] hover:bg-[#182C43] p-1.5 rounded-lg transition-colors shrink-0"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </div>
            </aside>
        </>
    );
};

export default AdminSidebar;
