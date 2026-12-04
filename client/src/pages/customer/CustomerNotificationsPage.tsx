import React, { useState, useEffect, useCallback } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { Link, useOutletContext } from "react-router-dom";
import {
    CheckCheck,
    CheckCircle2,
    Zap,
    CalendarCheck,
    CreditCard,
    Info,
    MapPin,
    ChevronRight,
    Bell,
    AlertCircle,
    RefreshCw,
    Mail,
    ChevronLeft,
    WifiOff,
} from "lucide-react";
import {
    getCustomerNotificationsPaginated,
    markNotificationRead,
    formatDisplayDateTime,
    type CustomerNotificationItem,
} from "../../features/customer/customerApi";
import { createChatSocket } from "../../features/customer/chatSocket";

interface OutletContextType {
    refreshData: () => Promise<void>;
    showToast?: (msg: string) => void;
}

const CATEGORIES = ["ALL", "BOOKING", "MATCH", "PAYMENT", "MANPOWER", "SYSTEM"];
const PAGE_SIZE = 10;

export const CustomerNotificationsPage: React.FC = () => {
    const context = useOutletContext<OutletContextType | null>();
    const [notifications, setNotifications] = useState<CustomerNotificationItem[]>([]);
    const [total, setTotal] = useState(0);
    const [unreadCount, setUnreadCount] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState("ALL");
    const [unreadOnly, setUnreadOnly] = useState(false);
    const [socketLive, setSocketLive] = useState(false);

    const loadNotifications = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await getCustomerNotificationsPaginated({
                page,
                limit: PAGE_SIZE,
                type: filter,
                unreadOnly,
            });
            setNotifications(res.items);
            setTotal(res.total);
            setUnreadCount(res.unreadCount);
            setTotalPages(res.totalPages);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load notifications."
            );
        } finally {
            setLoading(false);
        }
    }, [page, filter, unreadOnly]);

    useEffect(() => {
        void loadNotifications();
    }, [loadNotifications]);

    useEffect(() => {
        const socket = createChatSocket();

        const handleConnect = () => {
            setSocketLive(true);
            void loadNotifications();
        };
        const handleDisconnect = () => {
            setSocketLive(false);
        };
        const handleNew = (item: CustomerNotificationItem) => {
            setUnreadCount((c) => c + 1);
            if (
                page === 1 &&
                (filter === "ALL" || filter === item.type)
            ) {
                setNotifications((prev) => {
                    if (prev.some((n) => n.id === item.id)) return prev;
                    return [item, ...prev].slice(0, PAGE_SIZE);
                });
                setTotal((t) => t + 1);
            }
        };
        const handleRead = (payload: { notificationId?: string; all?: boolean }) => {
            if (payload.all) {
                setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                setUnreadCount(0);
            } else if (payload.notificationId) {
                setNotifications((prev) =>
                    prev.map((n) =>
                        n.id === payload.notificationId ? { ...n, read: true } : n
                    )
                );
                setUnreadCount((c) => Math.max(0, c - 1));
            }
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("notification:new", handleNew);
        socket.on("notification:read", handleRead);

        return () => {
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.off("notification:new", handleNew);
            socket.off("notification:read", handleRead);
            socket.disconnect();
        };
    }, [loadNotifications, page, filter]);

    // REST polling fallback while socket disconnected
    useEffect(() => {
        if (socketLive) return;
        const timer = setInterval(() => {
            void loadNotifications();
        }, 20_000);
        return () => clearInterval(timer);
    }, [socketLive, loadNotifications]);

    const handleMarkAllRead = async () => {
        try {
            await markNotificationRead();
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            setUnreadCount(0);
            await context?.refreshData();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Could not mark notifications as read."
            );
        }
    };

    const handleMarkSingleRead = async (id: string) => {
        const target = notifications.find((n) => n.id === id);
        try {
            await markNotificationRead(id);
            setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, read: true } : n))
            );
            if (target && !target.read) {
                setUnreadCount((c) => Math.max(0, c - 1));
            }
            await context?.refreshData();
        } catch {
            // ignore non-critical error on link click
        }
    };

    const getNotificationVisuals = (item: CustomerNotificationItem) => {
        const upperTitle = item.title.toUpperCase();
        const isCompleted =
            upperTitle.includes("COMPLETED") || upperTitle.includes("RESOLVED");
        const isArrived = upperTitle.includes("ARRIVED");
        const isRequestOrMatch =
            item.type === "MATCH" || upperTitle.includes("SERVICE REQUEST");

        let iconEl: React.ReactNode;
        if (isCompleted) {
            iconEl = <CheckCircle2 className="w-[18px] h-[18px]" />;
        } else if (isArrived) {
            iconEl = <MapPin className="w-[18px] h-[18px]" />;
        } else if (item.type === "BOOKING") {
            iconEl = <CalendarCheck className="w-[18px] h-[18px]" />;
        } else if (item.type === "MATCH") {
            iconEl = <Zap className="w-[18px] h-[18px]" />;
        } else if (item.type === "PAYMENT") {
            iconEl = <CreditCard className="w-[18px] h-[18px]" />;
        } else {
            iconEl = <Info className="w-[18px] h-[18px]" />;
        }

        if (isCompleted) {
            return {
                icon: iconEl,
                leftBorder: "border-l-[#10B981] dark:border-l-[#34D399]",
                dot: "bg-[#10B981] dark:bg-[#34D399]",
                iconBox:
                    "bg-[#E6F4EC] dark:bg-emerald-500/15 text-[#16A34A] dark:text-emerald-400 border-[#CBEAD7] dark:border-emerald-500/30",
            };
        }

        if (isRequestOrMatch) {
            return {
                icon: iconEl,
                leftBorder: "border-l-[#3B82F6] dark:border-l-[#60A5FA]",
                dot: "bg-[#3B82F6] dark:bg-[#60A5FA]",
                iconBox:
                    "bg-[#EFF6FF] dark:bg-sky-500/15 text-[#2563EB] dark:text-sky-400 border-[#DBEAFE] dark:border-sky-500/30",
            };
        }

        return {
            icon: iconEl,
            leftBorder: "border-l-[#D97706] dark:border-l-[#E2B94B]",
            dot: "bg-[#D97706] dark:bg-[#E2B94B]",
            iconBox:
                "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] border-[#EDE0C2] dark:border-[#D4AF37]/30",
        };
    };

    return (
        <div className="w-full space-y-6">
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Notifications & Service Updates
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Real-time alerts for requests, bookings, payments, manpower, and support updates
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                            socketLive
                                ? "bg-[#E6F4EC] dark:bg-emerald-500/15 text-[#16A34A] dark:text-emerald-400 border-[#CBEAD7] dark:border-emerald-500/30"
                                : "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] border-[#EDE0C2] dark:border-[#D4AF37]/30"
                        }`}
                        data-testid="notif-socket-status"
                    >
                        {socketLive ? (
                            <>
                                <span className="w-2 h-2 rounded-full bg-[#16A34A] dark:bg-emerald-400" />
                                <span>Live</span>
                            </>
                        ) : (
                            <>
                                <WifiOff className="w-3 h-3" />
                                <span>Polling Fallback</span>
                            </>
                        )}
                    </span>

                    <button
                        type="button"
                        disabled={unreadCount === 0}
                        onClick={() => void handleMarkAllRead()}
                        className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#B89A56] disabled:opacity-50 transition-colors shadow-2xs"
                    >
                        <CheckCheck className="w-3.5 h-3.5 text-[#1C1B18] dark:text-[#E2B94B]" />
                        <span>Mark All Read ({unreadCount})</span>
                    </button>
                </div>
            </PortalHeaderBanner>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadNotifications()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => {
                                setFilter(cat);
                                setPage(1);
                            }}
                            className={`px-4 py-2 rounded-full text-xs whitespace-nowrap transition-all ${
                                filter === cat
                                    ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] font-bold shadow-xs border border-[#B89A56]"
                                    : "bg-white dark:bg-[#131B29] text-[#2E2C27] dark:text-[#CBD5E1] font-semibold border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/60"
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] cursor-pointer">
                    <input
                        type="checkbox"
                        checked={unreadOnly}
                        onChange={(e) => {
                            setUnreadOnly(e.target.checked);
                            setPage(1);
                        }}
                        className="rounded border-[#EAE6DC] text-[#9E7F46] accent-[#E06236]"
                    />
                    <span>Unread only</span>
                </label>
            </div>

            {loading ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]">
                    Loading notifications…
                </div>
            ) : notifications.length === 0 ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2">
                    <Bell className="w-10 h-10 mx-auto text-[#9E7F46] opacity-75" />
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No notifications
                    </h3>
                    <p className="text-xs text-[#8C877E]">
                        Updates about your service requests, bookings, and account activity will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {notifications.map((item) => {
                        const visuals = getNotificationVisuals(item);
                        return (
                            <div
                                key={item.id}
                                className={`flex items-start gap-4 p-4 sm:px-5 sm:py-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] border-l-[3px] transition-all ${
                                    item.read
                                        ? "bg-white/70 dark:bg-[#131B29]/60 border-l-[#D6D1C4] dark:border-l-[#334155] opacity-85"
                                        : `bg-white dark:bg-[#131B29] ${visuals.leftBorder} shadow-[0_2px_10px_-3px_rgba(28,27,24,0.06)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)]`
                                }`}
                            >
                                <div
                                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${visuals.iconBox}`}
                                >
                                    {visuals.icon}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-2 min-w-0">
                                            {!item.read && (
                                                <span
                                                    className={`w-2 h-2 rounded-full shrink-0 ${visuals.dot}`}
                                                />
                                            )}
                                            <h4 className="text-[13px] font-bold text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                                {item.title}
                                            </h4>
                                        </div>
                                        <span className="text-[11px] text-[#8C877E] dark:text-[#64748B] shrink-0 whitespace-nowrap">
                                            {formatDisplayDateTime(item.createdAt)}
                                        </span>
                                    </div>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1 leading-relaxed">
                                        {item.message}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-3.5 mt-2.5">
                                        <Link
                                            to={item.link}
                                            onClick={() => void handleMarkSingleRead(item.id)}
                                            className="text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B] hover:underline inline-flex items-center gap-0.5"
                                        >
                                            <span>View Details</span>
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </Link>
                                        {!item.read && (
                                            <button
                                                type="button"
                                                onClick={() => void handleMarkSingleRead(item.id)}
                                                className="text-xs font-medium text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] transition-colors"
                                            >
                                                Mark read
                                            </button>
                                        )}
                                        {item.emailStatus &&
                                            item.emailStatus !== "NOT_APPLICABLE" && (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[11px] font-medium text-[#6B675E] dark:text-[#94A3B8]">
                                                    <Mail className="w-3 h-3 text-[#8C877E] dark:text-[#94A3B8]" />
                                                    <span>
                                                        Email:{" "}
                                                        {item.emailStatus === "SENT"
                                                            ? "Sent"
                                                            : item.emailStatus === "FAILED"
                                                              ? "Retrying"
                                                              : "Queued"}
                                                    </span>
                                                </span>
                                            )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {totalPages > 1 && (
                        <div className="flex items-center justify-between pt-3 text-xs">
                            <span className="text-[#8C877E]">
                                Page {page} of {totalPages} ({total} total)
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={page <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] disabled:opacity-40 font-bold"
                                >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                    Previous
                                </button>
                                <button
                                    type="button"
                                    disabled={page >= totalPages}
                                    onClick={() =>
                                        setPage((p) => Math.min(totalPages, p + 1))
                                    }
                                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] disabled:opacity-40 font-bold"
                                >
                                    Next
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
