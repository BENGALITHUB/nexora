import React, { useState, useEffect, useCallback } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
    CheckCheck,
    Zap,
    CalendarCheck,
    CreditCard,
    Info,
    ChevronRight,
    Bell,
    AlertCircle,
    RefreshCw,
    Mail,
    ChevronLeft,
    Wifi,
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

    const getIcon = (type: CustomerNotificationItem["type"]) => {
        switch (type) {
            case "BOOKING":
                return <CalendarCheck className="w-4 h-4 text-emerald-500" />;
            case "MATCH":
                return <Zap className="w-4 h-4 text-amber-500" />;
            case "PAYMENT":
                return <CreditCard className="w-4 h-4 text-[#C6A56B]" />;
            default:
                return <Info className="w-4 h-4 text-blue-500" />;
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Notifications & Service Updates
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Real-time alerts for requests, bookings, payments, manpower, and support updates
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            socketLive
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        }`}
                        data-testid="notif-socket-status"
                    >
                        {socketLive ? (
                            <>
                                <Wifi className="w-3 h-3" />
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
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B] disabled:opacity-50 transition-colors"
                    >
                        <CheckCheck className="w-4 h-4 text-[#C6A56B]" />
                        <span>Mark All Read ({unreadCount})</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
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
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] overflow-x-auto">
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => {
                                setFilter(cat);
                                setPage(1);
                            }}
                            className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                                filter === cat
                                    ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                    : "text-[#576561] dark:text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#576561] dark:text-[#83918D] cursor-pointer">
                    <input
                        type="checkbox"
                        checked={unreadOnly}
                        onChange={(e) => {
                            setUnreadOnly(e.target.checked);
                            setPage(1);
                        }}
                        className="rounded border-[#E9E5DD] text-[#C6A56B]"
                    />
                    <span>Unread only</span>
                </label>
            </div>

            {loading ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#83918D]">
                    Loading notifications…
                </div>
            ) : notifications.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                    <Bell className="w-10 h-10 mx-auto text-[#C6A56B] opacity-70" />
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        No notifications
                    </h3>
                    <p className="text-xs text-[#83918D]">
                        Updates about your service requests, bookings, and account activity will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {notifications.map((item) => (
                        <div
                            key={item.id}
                            className={`flex items-start gap-4 p-4 rounded-xl border transition-all ${
                                item.read
                                    ? "bg-white/60 dark:bg-[#101F30]/40 border-[#E9E5DD] dark:border-[#1E344F] text-[#83918D]"
                                    : "bg-white dark:bg-[#101F30] border-[#C6A56B]/60 shadow-sm text-[#101F30] dark:text-[#F8F6F1]"
                            }`}
                        >
                            <div className="p-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] shrink-0">
                                {getIcon(item.type)}
                            </div>

                            <div className="flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                    <h4 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {item.title}
                                    </h4>
                                    <span className="text-[10px] text-[#83918D] shrink-0">
                                        {formatDisplayDateTime(item.createdAt)}
                                    </span>
                                </div>
                                <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                    {item.message}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    <Link
                                        to={item.link}
                                        onClick={() => void handleMarkSingleRead(item.id)}
                                        className="text-[11px] font-bold text-[#C6A56B] hover:underline flex items-center gap-0.5"
                                    >
                                        <span>View Details</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </Link>
                                    {!item.read && (
                                        <button
                                            type="button"
                                            onClick={() => void handleMarkSingleRead(item.id)}
                                            className="text-[10px] text-[#83918D] hover:underline"
                                        >
                                            Mark read
                                        </button>
                                    )}
                                    {item.emailStatus &&
                                        item.emailStatus !== "NOT_APPLICABLE" && (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#83918D]">
                                                <Mail className="w-3 h-3 text-[#C6A56B]" />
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
                    ))}

                    {totalPages > 1 && (
                        <div className="flex items-center justify-between pt-3 text-xs">
                            <span className="text-[#83918D]">
                                Page {page} of {totalPages} ({total} total)
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={page <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] disabled:opacity-40 font-bold"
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
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] disabled:opacity-40 font-bold"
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
