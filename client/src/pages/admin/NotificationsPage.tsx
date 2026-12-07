import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import { mockNotifications } from "../../data/mockAdminData";
import { StatCard } from "../../components/admin/StatCard";
import { Bell, Send } from "lucide-react";

export const NotificationsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [notifications, setNotifications] = useState(mockNotifications);
    const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
    const [broadcastTarget, setBroadcastTarget] = useState(
        "All Providers in Dinhata"
    );
    const [broadcastTitle, setBroadcastTitle] = useState("");
    const [broadcastMessage, setBroadcastMessage] = useState("");

    const handleSendBroadcast = () => {
        if (!broadcastTitle.trim()) {
            showToast("Please enter an alert title.", "error");
            return;
        }

        const newNotif = {
            id: `NOTIF-0${notifications.length + 1}`,
            recipient: broadcastTarget,
            type: "SYSTEM_BROADCAST",
            title: broadcastTitle,
            time: "Just now",
            status: "DELIVERED",
            read: true,
        };

        setNotifications((prev) => [newNotif, ...prev]);
        setIsBroadcastModalOpen(false);
        setBroadcastTitle("");
        setBroadcastMessage("");
        showToast(
            `Broadcast alert sent to ${broadcastTarget} via Push & SMS!`,
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Notification &amp; Dispatch Broadcast Desk
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Internal administrative alerts, system broadcasts, and
                        SMS delivery to field personnel
                    </p>
                </div>

                <button
                    onClick={() => setIsBroadcastModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors"
                >
                    <Send className="w-4 h-4" />
                    <span>New System Broadcast</span>
                </button>
            </AdminHeaderBanner>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Dispatched"
                    value="14,820"
                    change="Push & SMS channel"
                    isPositive={true}
                    icon="Bell"
                    subtext="This month"
                />
                <StatCard
                    title="Delivery Rate"
                    value="99.4%"
                    change="DLT registered SMS"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Carrier verified"
                />
                <StatCard
                    title="Unread Admin Alerts"
                    value="1 Alert"
                    change="Provider KYC details"
                    isPositive={false}
                    icon="AlertTriangle"
                    subtext="Needs action"
                />
                <StatCard
                    title="Active Surge Broadcasts"
                    value="1 Active"
                    change="Heavy Rain Warning"
                    isPositive={true}
                    icon="Radio"
                    subtext="Dinhata Ward 1-16"
                />
            </div>

            {/* Notifications Feed */}
            <div className="p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4 transition-colors">
                <div className="flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                    <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                        <Bell className="w-5 h-5 text-[#B69348]" />
                        Administrative Broadcast Log
                    </h2>
                    <span className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                        Real-time Event Stream
                    </span>
                </div>

                <div className="divide-y divide-[#EAE6DC] dark:divide-[#1E293B]">
                    {notifications.map((notif) => (
                        <div
                            key={notif.id}
                            className="py-4 flex items-start justify-between gap-4"
                        >
                            <div className="flex items-start gap-3">
                                <div
                                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                        notif.type === "SYSTEM_BROADCAST"
                                            ? "bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]"
                                            : notif.type === "NEW_REQUEST"
                                              ? "bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24]"
                                              : "bg-[#F2EFE9] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8]"
                                    }`}
                                >
                                    <Bell className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="font-bold tracking-tight text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {notif.title}
                                    </h4>
                                    <div className="flex items-center gap-3 mt-1 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        <span>
                                            Target:{" "}
                                            <strong className="text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {notif.recipient}
                                            </strong>
                                        </span>
                                        <span>•</span>
                                        <span className="font-mono tabular-nums text-[#8C877E] dark:text-[#94A3B8]">
                                            {notif.time}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                    notif.status === "DELIVERED"
                                        ? "bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                        : notif.status === "ACKNOWLEDGED"
                                          ? "bg-[#DBEAFE] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA]"
                                          : "bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]"
                                }`}
                            >
                                {notif.status}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Broadcast Modal */}
            {isBroadcastModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18]/55 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <h3 className="text-base font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                                <Send className="w-5 h-5 text-[#B69348]" />
                                Dispatch System Broadcast
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                Send push notification and carrier SMS alert to
                                marketplace actors
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Audience Target *
                                    </label>
                                    <select
                                        value={broadcastTarget}
                                        onChange={(e) =>
                                            setBroadcastTarget(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                    >
                                        <option value="All Providers in Dinhata">
                                            All Providers in Dinhata
                                        </option>
                                        <option value="All Providers in Cooch Behar">
                                            All Providers in Cooch Behar
                                        </option>
                                        <option value="All Active Electricians">
                                            All Active Electricians
                                        </option>
                                        <option value="All Active Plumbers">
                                            All Active Plumbers
                                        </option>
                                        <option value="All Customers in Cooch Behar & Dinhata">
                                            All Registered Customers
                                        </option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Broadcast Headline *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Surge Compensation Active: Rainy Season"
                                        value={broadcastTitle}
                                        onChange={(e) =>
                                            setBroadcastTitle(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Message Body (Max 160 Chars for SMS)
                                    </label>
                                    <textarea
                                        rows={3}
                                        maxLength={160}
                                        value={broadcastMessage}
                                        onChange={(e) =>
                                            setBroadcastMessage(e.target.value)
                                        }
                                        placeholder="Enter short text for broadcast..."
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden resize-none"
                                    />
                                    <span className="text-[10px] text-[#8C877E] dark:text-[#94A3B8] text-right block mt-0.5 tabular-nums">
                                        {160 - broadcastMessage.length}{" "}
                                        characters left
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsBroadcastModalOpen(false)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSendBroadcast}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] transition-colors"
                            >
                                Send Broadcast
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationsPage;
