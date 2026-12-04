import React, { useState, useEffect } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { Link } from "react-router-dom";
import {
    CheckCheck,
    Zap,
    ShieldCheck,
    IndianRupee,
    Info,
    ChevronRight,
} from "lucide-react";
import {
    getProviderNotifications,
    markNotificationRead,
    type NotificationItem,
} from "../../features/provider/providerApi";
import { INITIAL_NOTIFICATIONS } from "../../features/provider/mockProviderData";

const CATEGORIES = ["ALL", "BOOKING", "KYC", "PAYMENT", "SYSTEM"];

export const NotificationsPage: React.FC = () => {
    const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
    const [filter, setFilter] = useState("ALL");

    useEffect(() => {
        getProviderNotifications().then(setNotifications);
    }, []);

    const handleMarkAllRead = async () => {
        await markNotificationRead();
        setNotifications(notifications.map((n) => ({ ...n, read: true })));
    };

    const handleMarkSingleRead = async (id: string) => {
        await markNotificationRead(id);
        setNotifications(
            notifications.map((n) => (n.id === id ? { ...n, read: true } : n))
        );
    };

    const filtered =
        filter === "ALL"
            ? notifications
            : notifications.filter((n) => n.type === filter);

    const getIcon = (type: NotificationItem["type"]) => {
        switch (type) {
            case "BOOKING":
                return <Zap className="w-4 h-4 text-amber-500" />;
            case "KYC":
                return <ShieldCheck className="w-4 h-4 text-emerald-500" />;
            case "PAYMENT":
                return <IndianRupee className="w-4 h-4 text-[#9E7F46]" />;
            default:
                return <Info className="w-4 h-4 text-[#1C1B18] dark:text-[#E2B94B]" />;
        }
    };

    return (
        <div className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        In-App Notifications
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Real-time alerts regarding matches, KYC verification status, and bank IMPS settlements
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#B89A56] transition-colors"
                >
                    <CheckCheck className="w-4 h-4 text-[#9E7F46]" />
                    <span>Mark All Read</span>
                </button>
            </PortalHeaderBanner>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 p-1.5 rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] overflow-x-auto w-fit max-w-full">
                {CATEGORIES.map((cat) => (
                    <button
                        key={cat}
                        type="button"
                        onClick={() => setFilter(cat)}
                        className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                            filter === cat
                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-xs"
                                : "text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                        }`}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {/* Notifications List */}
            <div className="space-y-3">
                {filtered.map((item) => (
                    <div
                        key={item.id}
                        className={`flex items-start gap-4 p-4 sm:px-5 sm:py-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] border-l-[3px] transition-all ${
                            item.read
                                ? "bg-white/70 dark:bg-[#131B29]/60 border-l-[#D6D1C4] dark:border-l-[#334155] opacity-85"
                                : "bg-white dark:bg-[#131B29] border-l-[#D97706] dark:border-l-[#E2B94B] shadow-[0_2px_10px_-3px_rgba(28,27,24,0.06)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)]"
                        }`}
                    >
                        <div className="w-10 h-10 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border border-[#EDE0C2] dark:border-[#D4AF37]/30 flex items-center justify-center shrink-0 mt-0.5">
                            {getIcon(item.type)}
                        </div>

                        <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-2 min-w-0">
                                    {!item.read && (
                                        <span className="w-2 h-2 rounded-full bg-[#D97706] dark:bg-[#E2B94B] shrink-0" />
                                    )}
                                    <h4 className="text-[13px] font-bold text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                        {item.title}
                                    </h4>
                                </div>
                                <span className="text-[11px] text-[#8C877E] dark:text-[#64748B] shrink-0 whitespace-nowrap">{item.createdAt}</span>
                            </div>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1 leading-relaxed">{item.message}</p>
                            <div className="flex items-center gap-3.5 mt-2.5">
                                <Link
                                    to={item.link}
                                    onClick={() => handleMarkSingleRead(item.id)}
                                    className="text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B] hover:underline inline-flex items-center gap-0.5"
                                >
                                    <span>Take Action</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Link>
                                {!item.read && (
                                    <button
                                        type="button"
                                        onClick={() => handleMarkSingleRead(item.id)}
                                        className="text-xs font-medium text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] transition-colors"
                                    >
                                        Mark read
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
