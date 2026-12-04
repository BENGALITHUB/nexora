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
                return <IndianRupee className="w-4 h-4 text-[#E06236]" />;
            default:
                return <Info className="w-4 h-4 text-[#183E2C] dark:text-[#E2B94B]" />;
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#14231C] dark:text-[#F8FAFC]">
                        In-App Notifications
                    </h2>
                    <p className="text-xs text-[#68736D] dark:text-[#94A3B8]">
                        Real-time alerts regarding matches, KYC verification status, and bank IMPS settlements
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] hover:border-[#E06236] transition-colors"
                >
                    <CheckCheck className="w-4 h-4 text-[#E06236]" />
                    <span>Mark All Read</span>
                </button>
            </PortalHeaderBanner>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 p-1.5 rounded-full bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] overflow-x-auto w-fit max-w-full">
                {CATEGORIES.map((cat) => (
                    <button
                        key={cat}
                        type="button"
                        onClick={() => setFilter(cat)}
                        className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                            filter === cat
                                ? "bg-[#E06236] text-white shadow-xs"
                                : "text-[#5F6D66] dark:text-[#94A3B8] hover:text-[#14231C] dark:hover:text-[#F8FAFC]"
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
                        className={`flex items-start gap-4 p-4 rounded-2xl border transition-all ${
                            item.read
                                ? "bg-white/75 dark:bg-[#131B29]/50 border-[#E7E5DE] dark:border-[#1E293B] text-[#68736D] dark:text-[#94A3B8]"
                                : "bg-white dark:bg-[#131B29] border-[#E06236]/55 shadow-xs text-[#14231C] dark:text-[#F8FAFC]"
                        }`}
                    >
                        <div className="p-2.5 rounded-xl bg-[#FDF1EC] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] shrink-0">
                            {getIcon(item.type)}
                        </div>

                        <div className="flex-1 space-y-1">
                            <div className="flex items-center justify-between">
                                <h4 className="text-xs font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                    {item.title}
                                </h4>
                                <span className="text-[10px] text-[#68736D] dark:text-[#94A3B8]">{item.createdAt}</span>
                            </div>
                            <p className="text-xs text-[#5F6D66] dark:text-[#CBD5E1]">{item.message}</p>
                            <div className="flex items-center gap-3 pt-1">
                                <Link
                                    to={item.link}
                                    onClick={() => handleMarkSingleRead(item.id)}
                                    className="text-[11px] font-bold text-[#E06236] hover:underline flex items-center gap-0.5"
                                >
                                    <span>Take Action</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Link>
                                {!item.read && (
                                    <button
                                        type="button"
                                        onClick={() => handleMarkSingleRead(item.id)}
                                        className="text-[10px] text-[#68736D] dark:text-[#94A3B8] hover:underline"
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
