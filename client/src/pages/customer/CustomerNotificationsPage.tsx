import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
    CheckCheck,
    Zap,
    CalendarCheck,
    CreditCard,
    Info,
    ChevronRight,
} from "lucide-react";
import {
    getCustomerNotifications,
    markNotificationRead,
    type CustomerNotificationItem,
} from "../../features/customer/customerApi";
import { INITIAL_CUSTOMER_NOTIFICATIONS } from "../../features/customer/mockCustomerData";

const CATEGORIES = ["ALL", "BOOKING", "MATCH", "PAYMENT", "SYSTEM"];

export const CustomerNotificationsPage: React.FC = () => {
    const [notifications, setNotifications] = useState<CustomerNotificationItem[]>(INITIAL_CUSTOMER_NOTIFICATIONS);
    const [filter, setFilter] = useState("ALL");

    useEffect(() => {
        getCustomerNotifications().then(setNotifications);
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
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Notifications & Service Updates
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Real-time alerts for provider arrival, start OTP codes, and completed service receipts
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B] transition-colors"
                >
                    <CheckCheck className="w-4 h-4 text-[#C6A56B]" />
                    <span>Mark All Read</span>
                </button>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] overflow-x-auto">
                {CATEGORIES.map((cat) => (
                    <button
                        key={cat}
                        type="button"
                        onClick={() => setFilter(cat)}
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

            {/* Notifications List */}
            <div className="space-y-3">
                {filtered.map((item) => (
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
                            <div className="flex items-center justify-between">
                                <h4 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {item.title}
                                </h4>
                                <span className="text-[10px] text-[#83918D]">{item.createdAt}</span>
                            </div>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">{item.message}</p>
                            <div className="flex items-center gap-3 pt-1">
                                <Link
                                    to={item.link}
                                    onClick={() => handleMarkSingleRead(item.id)}
                                    className="text-[11px] font-bold text-[#C6A56B] hover:underline flex items-center gap-0.5"
                                >
                                    <span>View Details</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Link>
                                {!item.read && (
                                    <button
                                        type="button"
                                        onClick={() => handleMarkSingleRead(item.id)}
                                        className="text-[10px] text-[#83918D] hover:underline"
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
