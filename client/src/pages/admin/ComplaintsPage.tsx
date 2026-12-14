import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    LifeBuoy,
    Loader2,
    MessageSquare,
    Paperclip,
    RefreshCw,
    X,
} from "lucide-react";
import { DataTable, type ColumnDef } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { TicketAttachmentsList } from "../../components/support/TicketAttachmentPicker";
import { TicketSupportChatBox } from "../../components/support/TicketSupportChatBox";
import {
    getAdminSupportTickets,
    getAdminTicketMessages,
    sendAdminTicketMessage,
    updateAdminSupportTicket,
    type AdminSupportTicketItem,
} from "../../features/admin/adminManagementApi";

function formatTicketDate(iso?: string): string {
    if (!iso) return "—";
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(parsed);
}

export const ComplaintsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [tickets, setTickets] = useState<AdminSupportTicketItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [roleFilter, setRoleFilter] = useState<"ALL" | "customer" | "provider">("ALL");
    const [selectedTicket, setSelectedTicket] = useState<AdminSupportTicketItem | null>(null);
    const [updating, setUpdating] = useState(false);

    const loadTickets = useCallback(async () => {
        setLoading(true);
        try {
            const list = await getAdminSupportTickets();
            setTickets(list);
            setSelectedTicket((prev) =>
                prev ? list.find((item) => item.ticketId === prev.ticketId) ?? prev : null
            );
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to load support tickets.",
                "error"
            );
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        void loadTickets();
    }, [loadTickets]);

    const filteredTickets = useMemo(() => {
        return tickets.filter((t) =>
            roleFilter === "ALL" ? true : t.creatorRole === roleFilter
        );
    }, [roleFilter, tickets]);

    const rows = useMemo(() => {
        return filteredTickets.map((t) => ({
            ...t,
            id: t.ticketId,
            complainant: t.creatorName || "User",
            roleBadge: t.creatorRole === "provider" ? "Provider" : "Customer",
            bookingRef: t.bookingId || "—",
            date: formatTicketDate(t.createdAt),
            attachmentsCount: t.attachments?.length ?? 0,
        }));
    }, [filteredTickets]);

    const openCount = tickets.filter((t) => t.status === "OPEN").length;
    const reviewCount = tickets.filter((t) => t.status === "UNDER_REVIEW").length;
    const resolvedCount = tickets.filter((t) => t.status === "RESOLVED").length;
    const unreadCount = tickets.reduce((acc, t) => acc + (t.unreadCount || 0), 0);

    const columns: ColumnDef[] = [
        { key: "ticketId", label: "Ticket ID", isMono: true },
        { key: "complainant", label: "Complainant" },
        {
            key: "roleBadge",
            label: "Portal",
            render: (val) => (
                <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        val === "Provider"
                            ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                            : "bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797]"
                    }`}
                >
                    {String(val)}
                </span>
            ),
        },
        { key: "subject", label: "Subject" },
        { key: "bookingRef", label: "Booking Ref", isMono: true },
        {
            key: "attachmentsCount",
            label: "Files",
            render: (val) =>
                Number(val) > 0 ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        <Paperclip className="w-3 h-3 text-[#C6A56B]" />
                        {String(val)}
                    </span>
                ) : (
                    <span className="text-xs text-[#83918D]">0</span>
                ),
        },
        {
            key: "messageCount",
            label: "Chat",
            render: (val, row) => (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                    <MessageSquare className="w-3.5 h-3.5 text-[#C6A56B]" />
                    <span>{String(val ?? 0)}</span>
                    {Number(row.unreadCount) > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] text-white">
                            {row.unreadCount} new
                        </span>
                    )}
                </span>
            ),
        },
        { key: "date", label: "Logged Date" },
        { key: "status", label: "Ticket Status" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        const matched =
            tickets.find((t) => t.ticketId === row.ticketId) ??
            (row as AdminSupportTicketItem);
        setSelectedTicket(matched);
    };

    const handleUpdateTicketStatus = async (
        status: "UNDER_REVIEW" | "RESOLVED" | "REJECTED"
    ) => {
        if (!selectedTicket || updating) return;
        setUpdating(true);
        try {
            const updated = await updateAdminSupportTicket(selectedTicket.ticketId, {
                status,
            });
            setTickets((prev) =>
                prev.map((t) =>
                    t.ticketId === updated.ticketId ? updated : t
                )
            );
            setSelectedTicket(updated);
            showToast(
                `Support Ticket #${updated.ticketId} marked as ${status.replace(/_/g, " ")}.`,
                "success"
            );
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Could not update ticket.",
                "error"
            );
        } finally {
            setUpdating(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Platform Support &amp; Complaints Desk
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Review customer and service provider tickets, inspect attached files, and chat separately inside each complaint
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <select
                        value={roleFilter}
                        onChange={(e) =>
                            setRoleFilter(e.target.value as "ALL" | "customer" | "provider")
                        }
                        aria-label="Filter tickets by portal role"
                        className="px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1]"
                    >
                        <option value="ALL">All Portals ({tickets.length})</option>
                        <option value="customer">Customers Only</option>
                        <option value="provider">Providers Only</option>
                    </select>
                    <button
                        type="button"
                        onClick={() => void loadTickets()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43]"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Open Support Tickets"
                    value={`${openCount} Active`}
                    change={`${reviewCount} under review`}
                    isPositive={openCount === 0}
                    icon="LifeBuoy"
                    subtext="Awaiting desk response"
                />
                <StatCard
                    title="Unread Support Chats"
                    value={`${unreadCount}`}
                    change="Per-ticket isolated threads"
                    isPositive={unreadCount === 0}
                    icon="MessageSquare"
                    subtext="Across all complaints"
                />
                <StatCard
                    title="Resolved Tickets"
                    value={`${resolvedCount}`}
                    change="Completed investigations"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Closed with resolution"
                />
                <StatCard
                    title="Total Platform Tickets"
                    value={`${tickets.length}`}
                    change="Customers & Providers"
                    isPositive={true}
                    icon="TrendingUp"
                    subtext="Live support ledger"
                />
            </div>

            {/* Data Table */}
            {loading ? (
                <div className="flex items-center justify-center py-12 gap-2 text-xs font-semibold text-[#83918D]">
                    <Loader2 className="w-5 h-5 animate-spin text-[#C6A56B]" />
                    <span>Loading support tickets…</span>
                </div>
            ) : (
                <DataTable
                    title="Support Tickets Queue"
                    subtitle="Select any ticket to view attached files and open its dedicated support chatbox"
                    columns={columns}
                    rows={rows}
                    filterKey="status"
                    filterOptions={[
                        { value: "OPEN", label: "Open" },
                        { value: "UNDER_REVIEW", label: "Under Review" },
                        { value: "RESOLVED", label: "Resolved" },
                        { value: "REJECTED", label: "Rejected" },
                    ]}
                    onInspect={handleInspect}
                    actionLabel="Open Chat & Review"
                />
            )}

            {/* Ticket Details & Dedicated Per-Ticket Chat Modal */}
            {selectedTicket && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101F30]/65 dark:bg-black/75 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
                        {/* Modal Header */}
                        <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-start justify-between gap-3">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <LifeBuoy className="w-5 h-5 text-[#C6A56B]" />
                                    <h2 className="font-headline text-base md:text-lg font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        Ticket #{selectedTicket.ticketId}: {selectedTicket.subject}
                                    </h2>
                                    <span className="rounded-full bg-[#C6A56B]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#9E7F46] dark:text-[#E0C797]">
                                        {selectedTicket.creatorRole}
                                    </span>
                                </div>
                                <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                    Raised by <strong>{selectedTicket.creatorName || "User"}</strong>
                                    {selectedTicket.creatorEmail ? ` (${selectedTicket.creatorEmail})` : ""}
                                    {selectedTicket.bookingId ? ` · Booking: ${selectedTicket.bookingId}` : ""}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedTicket(null)}
                                aria-label="Close ticket modal"
                                className="p-1.5 rounded-full border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-5 space-y-4">
                            <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold uppercase tracking-wider text-[10px] text-[#83918D]">
                                        Category: {selectedTicket.category.replace(/_/g, " ")}
                                    </span>
                                    <span className="font-bold text-[11px] text-[#101F30] dark:text-[#F8F6F1]">
                                        Status: {selectedTicket.status}
                                    </span>
                                </div>
                                <p className="text-sm text-[#101F30] dark:text-[#F8F6F1] leading-relaxed">
                                    {selectedTicket.description}
                                </p>
                                <TicketAttachmentsList attachments={selectedTicket.attachments} />
                            </div>

                            {/* Dedicated Per-Ticket Chatbox */}
                            <TicketSupportChatBox
                                key={selectedTicket.ticketId}
                                ticketId={selectedTicket.ticketId}
                                ticketStatus={selectedTicket.status}
                                viewerRole="admin"
                                fetchMessages={getAdminTicketMessages}
                                sendMessage={sendAdminTicketMessage}
                                onStatusUpdate={(nextStatus) => {
                                    setSelectedTicket((prev) =>
                                        prev ? { ...prev, status: nextStatus } : prev
                                    );
                                }}
                            />
                        </div>

                        {/* Modal Footer Actions */}
                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={updating}
                                    onClick={() => void handleUpdateTicketStatus("UNDER_REVIEW")}
                                    className="px-3 py-2 rounded-lg text-xs font-semibold border border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-500/20 disabled:opacity-50"
                                >
                                    Mark Under Review
                                </button>
                                <button
                                    type="button"
                                    disabled={updating}
                                    onClick={() => void handleUpdateTicketStatus("REJECTED")}
                                    className="px-3 py-2 rounded-lg text-xs font-semibold border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                                >
                                    Close / Reject
                                </button>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedTicket(null)}
                                    className="px-3 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43]"
                                >
                                    Close Window
                                </button>
                                <button
                                    type="button"
                                    disabled={updating}
                                    onClick={() => void handleUpdateTicketStatus("RESOLVED")}
                                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] disabled:opacity-50"
                                >
                                    Mark as Resolved
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ComplaintsPage;
