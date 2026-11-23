import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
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
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Notification &amp; Dispatch Broadcast Desk
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Internal administrative alerts, system broadcasts, and
                        SMS delivery to field personnel
                    </p>
                </div>

                <button
                    onClick={() => setIsBroadcastModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                >
                    <Send className="w-4 h-4" />
                    <span>New System Broadcast</span>
                </button>
            </div>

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
                    change="Provider KYC dossier"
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
            <div className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4 transition-colors">
                <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                    <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                        <Bell className="w-5 h-5 text-[#C6A56B]" />
                        Administrative Broadcast Log
                    </h2>
                    <span className="text-xs font-semibold text-[#576561] dark:text-[#B3C1BD]">
                        Real-time Event Stream
                    </span>
                </div>

                <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                    {notifications.map((notif) => (
                        <div
                            key={notif.id}
                            className="py-4 flex items-start justify-between gap-4"
                        >
                            <div className="flex items-start gap-3">
                                <div
                                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                        notif.type === "SYSTEM_BROADCAST"
                                            ? "bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]"
                                            : notif.type === "NEW_REQUEST"
                                              ? "bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24]"
                                              : "bg-[#FAF8F5] dark:bg-[#0A1420] text-[#576561] dark:text-[#B3C1BD]"
                                    }`}
                                >
                                    <Bell className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="font-headline font-bold text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                        {notif.title}
                                    </h4>
                                    <div className="flex items-center gap-3 mt-1 text-xs text-[#576561] dark:text-[#B3C1BD]">
                                        <span>
                                            Target:{" "}
                                            <strong className="text-[#101F30] dark:text-[#F8F6F1]">
                                                {notif.recipient}
                                            </strong>
                                        </span>
                                        <span>•</span>
                                        <span className="font-mono text-[#83918D] dark:text-[#697B76]">
                                            {notif.time}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                    notif.status === "DELIVERED"
                                        ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                        : notif.status === "ACKNOWLEDGED"
                                          ? "bg-[#DBEAFE] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA]"
                                          : "bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]"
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101F30]/60 dark:bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                <Send className="w-5 h-5 text-[#C6A56B]" />
                                Dispatch System Broadcast
                            </h3>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                Send push notification and carrier SMS alert to
                                marketplace actors
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Audience Target *
                                    </label>
                                    <select
                                        value={broadcastTarget}
                                        onChange={(e) =>
                                            setBroadcastTarget(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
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
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Broadcast Headline *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Surge Compensation Active: Rainy Season"
                                        value={broadcastTitle}
                                        onChange={(e) =>
                                            setBroadcastTitle(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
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
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden resize-none"
                                    />
                                    <span className="text-[10px] text-[#83918D] dark:text-[#697B76] text-right block mt-0.5">
                                        {160 - broadcastMessage.length}{" "}
                                        characters left
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsBroadcastModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSendBroadcast}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] transition-colors"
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
