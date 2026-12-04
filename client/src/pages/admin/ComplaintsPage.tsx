import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import { mockComplaints } from "../../data/mockAdminData";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { LifeBuoy } from "lucide-react";

export const ComplaintsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [complaints, setComplaints] = useState(mockComplaints);
    const [selectedTicket, setSelectedTicket] = useState<Record<
        string,
        any
    > | null>(null);
    const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);
    const [resolutionNote, setResolutionNote] = useState("");

    const columns = [
        { key: "id", label: "Ticket ID", isMono: true },
        { key: "customer", label: "Complainant" },
        { key: "provider", label: "Technician" },
        { key: "bookingId", label: "Booking Ref", isMono: true },
        { key: "type", label: "Issue Nature" },
        { key: "priority", label: "Urgency" },
        { key: "date", label: "Logged Date" },
        { key: "status", label: "Ticket Status" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        setSelectedTicket(row);
        setResolutionNote(row.notes || "");
        setIsResolveModalOpen(true);
    };

    const handleResolveTicket = () => {
        if (!selectedTicket) return;
        setComplaints((prev) =>
            prev.map((c) =>
                c.id === selectedTicket.id
                    ? {
                          ...c,
                          status: "RESOLVED",
                          notes: resolutionNote || "Resolved by Support Desk.",
                      }
                    : c
            )
        );
        setIsResolveModalOpen(false);
        showToast(
            `Support Ticket ${selectedTicket.id} marked as RESOLVED. Customer SMS dispatched.`,
            "success"
        );
    };

    const handleProcessRefund = () => {
        if (!selectedTicket) return;
        setComplaints((prev) =>
            prev.map((c) =>
                c.id === selectedTicket.id
                    ? {
                          ...c,
                          status: "RESOLVED",
                          notes: `Full refund issued. ${resolutionNote}`,
                      }
                    : c
            )
        );
        setIsResolveModalOpen(false);
        showToast(
            `Refund processed for ${selectedTicket.bookingId} via original UPI account.`,
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Customer Complaints &amp; Dispute Mediation
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Mediate consumer disputes, delay penalties, overcharge
                        claims, and automated refund escalations
                    </p>
                </div>
            </AdminHeaderBanner>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Open Support Tickets"
                    value="3 Active"
                    change="1 under review"
                    isPositive={false}
                    icon="LifeBuoy"
                    subtext="Awaiting desk resolution"
                />
                <StatCard
                    title="Avg Resolution Time"
                    value="18 Mins"
                    change="SLA: < 30 mins"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Direct customer calls"
                />
                <StatCard
                    title="Dispute Settlement Rate"
                    value="98.5%"
                    change="Resolved without escalation"
                    isPositive={true}
                    icon="TrendingUp"
                    subtext="Satisfactory outcome"
                />
                <StatCard
                    title="Total Refunds This Month"
                    value="₹3,400"
                    change="3 eligible claims"
                    isPositive={true}
                    icon="RotateCcw"
                    subtext="Automated UPI reversals"
                />
            </div>

            {/* Data Table */}
            <DataTable
                title="Support Tickets Queue"
                subtitle="Active consumer inquiries and billing grievance tickets"
                columns={columns}
                rows={complaints}
                filterKey="status"
                filterOptions={[
                    { value: "OPEN", label: "Open" },
                    { value: "UNDER_REVIEW", label: "Under Review" },
                    { value: "RESOLVED", label: "Resolved" },
                ]}
                onInspect={handleInspect}
                onExport={() =>
                    showToast(
                        "Exported complaints register to CSV format.",
                        "info"
                    )
                }
                actionLabel="Resolve Ticket"
            />

            {/* Resolve Modal */}
            {isResolveModalOpen && selectedTicket && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18]/55 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl max-w-lg w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <div className="flex items-start justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                                <div>
                                    <h3 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                                        <LifeBuoy className="w-5 h-5 text-[#B69348]" />
                                        Mediate Dispute: {selectedTicket.id}
                                    </h3>
                                    <span className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        Customer:{" "}
                                        <strong>
                                            {selectedTicket.customer}
                                        </strong>{" "}
                                        • Technician:{" "}
                                        <strong>
                                            {selectedTicket.provider}
                                        </strong>
                                    </span>
                                </div>
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                        selectedTicket.priority === "HIGH"
                                            ? "bg-[#FEECEC] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171]"
                                            : "bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]"
                                    }`}
                                >
                                    {selectedTicket.priority} PRIORITY
                                </span>
                            </div>

                            <div className="mt-4 space-y-3 text-xs">
                                <div className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B]">
                                    <span className="font-semibold text-[#8C877E] dark:text-[#94A3B8] block text-[10px] uppercase">
                                        Issue Category
                                    </span>
                                    <span className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {selectedTicket.type} (Booking{" "}
                                        {selectedTicket.bookingId})
                                    </span>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Internal Mediation Notes / Action Taken:
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={resolutionNote}
                                        onChange={(e) =>
                                            setResolutionNote(e.target.value)
                                        }
                                        placeholder="Enter resolution details, customer call outcome, or refund verification..."
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden resize-none"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex items-center justify-between gap-2">
                            <button
                                onClick={handleProcessRefund}
                                className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#DC2626] hover:bg-[#B91C1C] text-white transition-colors"
                            >
                                Issue Instant Refund
                            </button>

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setIsResolveModalOpen(false)}
                                    className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleResolveTicket}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] transition-colors"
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
