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
    Image as ImageIcon,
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
    Image: ImageIcon,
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
                    className="fixed inset-0 z-40 bg-[#1C1B18]/50 backdrop-blur-sm md:hidden animate-in fade-in duration-200"
                />
            )}

            {/* Main Sidebar Container */}
            <aside
                className={`fixed md:sticky top-0 left-0 h-screen bg-white dark:bg-[#0F1622] text-[#1C1B18] dark:text-[#F8FAFC] border-r border-[#EAE6DC] dark:border-[#1E293B] z-50 flex flex-col shrink-0 transition-all duration-300 shadow-xs ${
                    isMobileOpen
                        ? "translate-x-0"
                        : "-translate-x-full md:translate-x-0"
                } ${isCollapsed ? "md:w-20" : "md:w-68 w-72"}`}
            >
                {/* Header / Branding */}
                <div className="h-16 px-4 flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B]">
                    <div className="flex items-center gap-3 overflow-hidden">
                        <span className="grid size-9 place-items-center rounded-xl border border-[#1C1B18] bg-[#1C1B18] text-base font-bold text-[#E0C797] dark:border-[#D4AF37]/40 dark:bg-[#151E2E] dark:text-[#E2B94B] shrink-0 shadow-xs">
                            N
                        </span>
                        {!isCollapsed && (
                            <div className="truncate">
                                <span className="text-sm font-extrabold tracking-wider text-[#1C1B18] dark:text-[#F8FAFC] block leading-tight">
                                    NEXORA
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C877E] dark:text-[#94A3B8] block truncate">
                                    Services &amp; Manpower
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Desktop collapse toggle & Mobile close */}
                    <div className="flex items-center">
                        <button
                            onClick={onCloseMobile}
                            className="md:hidden text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] p-1"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <button
                            onClick={onToggleCollapse}
                            className="hidden md:flex text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] p-1.5 rounded-lg hover:bg-[#F7F5F0] dark:hover:bg-[#1C273A] transition-colors"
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
                    <div className="px-4 py-2.5 bg-[#FAF8F4] dark:bg-[#131B29] border-b border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse"></span>
                            <span className="text-[#6B675E] dark:text-[#94A3B8] font-medium text-[11px]">
                                Cooch Behar &amp; Dinhata
                            </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-md text-[9.5px] font-bold tracking-wider bg-[#E6F4EC] text-[#16A34A] border border-[#CBEAD7] dark:bg-[#16A34A]/20 dark:text-[#4ADE80] dark:border-[#16A34A]/30">
                            LIVE
                        </span>
                    </div>
                ) : (
                    <div
                        className="py-2.5 flex justify-center border-b border-[#EAE6DC] dark:border-[#1E293B]"
                        title="Cooch Behar & Dinhata: LIVE"
                    >
                        <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse"></span>
                    </div>
                )}

                {/* Navigation Section Links */}
                <div className="flex-1 overflow-y-auto px-3 py-3.5 space-y-4 custom-scrollbar">
                    {ADMIN_NAVIGATION.map((section) => (
                        <div key={section.title} className="space-y-1">
                            {!isCollapsed && (
                                <div className="px-3 py-1 text-[10px] font-bold tracking-[0.08em] text-[#8C877E] dark:text-[#64748B] uppercase">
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
                                            `group flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                                                isActive
                                                    ? "bg-[#FAF1DA] dark:bg-[#1C273A] text-[#1C1B18] dark:text-[#F8FAFC] border border-[#EDE0C2] dark:border-[#2A374E] font-semibold"
                                                    : "text-[#5C584F] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#F7F5F0] dark:hover:bg-[#1C273A] border border-transparent"
                                            } ${isCollapsed ? "justify-center px-0" : ""}`
                                        }
                                    >
                                        {({ isActive }) => (
                                            <>
                                                <div className="flex items-center gap-3 truncate">
                                                    <IconComponent
                                                        className={`w-4 h-4 shrink-0 transition-colors ${
                                                            isActive
                                                                ? "text-[#B69348] dark:text-[#E2B94B]"
                                                                : "text-[#7A766E] dark:text-[#94A3B8] group-hover:text-[#B69348] dark:group-hover:text-[#E0C797]"
                                                        }`}
                                                    />
                                                    {!isCollapsed && (
                                                        <span className="truncate">
                                                            {item.name}
                                                        </span>
                                                    )}
                                                </div>

                                                {!isCollapsed && liveBadge && (
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 tabular-nums ${
                                                            liveBadge.includes("Live")
                                                                ? "bg-[#E6F4EC] text-[#16A34A] border-[#CBEAD7] dark:bg-[#16A34A]/20 dark:text-[#4ADE80] dark:border-[#16A34A]/30"
                                                                : liveBadge.includes("Open") || liveBadge.includes("Pending")
                                                                  ? "bg-[#FAF1DA] text-[#9E7F46] border-[#EDE0C2] dark:bg-[#D4AF37]/20 dark:text-[#E2B94B] dark:border-[#D4AF37]/40"
                                                                  : "bg-[#F2EFE9] text-[#5C584F] border-[#EAE6DC] dark:bg-[#192336] dark:text-[#94A3B8] dark:border-[#1E293B]"
                                                        }`}
                                                    >
                                                        {liveBadge}
                                                    </span>
                                                )}
                                            </>
                                        )}
                                    </NavLink>
                                );
                            })}
                        </div>
                    ))}
                </div>

                {/* User Profile Card / Footer */}
                <div className="p-3 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4]/70 dark:bg-[#0B111A]/70 flex items-center justify-between">
                    <Link
                        to="/admin/profile"
                        title={isCollapsed ? `${adminName} - Admin Profile` : "View Admin Profile"}
                        className="flex items-center gap-2.5 overflow-hidden group hover:opacity-90 transition-opacity flex-1 min-w-0 mr-1"
                    >
                        <span className="grid size-9 place-items-center rounded-full border border-[#1C1B18] bg-[#1C1B18] text-[#FAF8F4] dark:border-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#0B111A] font-bold text-xs shrink-0 shadow-xs overflow-hidden">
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
                                <div className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] group-hover:text-[#B69348] transition-colors truncate">
                                    {adminName}
                                </div>
                                <div className="text-[11px] text-[#8C877E] dark:text-[#94A3B8] truncate">
                                    {roleTitle}
                                </div>
                            </div>
                        )}
                    </Link>

                    <button
                        onClick={onSignOut}
                        title="Sign Out"
                        className="text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#E2B94B] hover:bg-[#F7F5F0] dark:hover:bg-[#1C273A] p-1.5 rounded-lg transition-colors shrink-0"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </div>
            </aside>
        </>
    );
};

export default AdminSidebar;
