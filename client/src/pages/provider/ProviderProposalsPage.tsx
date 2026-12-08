import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Clock, RefreshCw, Repeat } from "lucide-react";
import { formatDisplayDate } from "../../features/customer/customerApi";
import type { ProviderEnquiryResponseStatus } from "../../features/customer/ongoingEnquiryApi";
import {
    getProviderProposalHistory,
    type ProviderOngoingEnquiryFeedItem,
} from "../../features/provider/providerOngoingEnquiryApi";
import { useProviderOngoingSocket } from "../../features/provider/useProviderOngoingSocket";

const PROPOSAL_TABS: Array<{
    value: "ALL" | ProviderEnquiryResponseStatus;
    label: string;
}> = [
    { value: "ALL", label: "All" },
    { value: "INTERESTED", label: "Interested" },
    { value: "PROPOSAL_SUBMITTED", label: "Proposal Submitted" },
    { value: "SELECTED", label: "Selected" },
    { value: "NOT_SELECTED", label: "Not Selected" },
    { value: "WITHDRAWN", label: "Withdrawn" },
    { value: "DECLINED", label: "Declined" },
    { value: "EXPIRED", label: "Expired" },
    { value: "CANCELLED", label: "Cancelled" },
];

export const ProviderProposalsPage: React.FC = () => {
    const [items, setItems] = useState<ProviderOngoingEnquiryFeedItem[]>([]);
    const [tab, setTab] = useState<"ALL" | ProviderEnquiryResponseStatus>("ALL");
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadHistory = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const list = await getProviderProposalHistory();
            setItems(list);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load proposal history."
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadHistory();
    }, [loadHistory]);

    useProviderOngoingSocket({
        enabled: true,
        onEvent: () => void loadHistory(),
        onReconnect: () => void loadHistory(),
    });

    const filtered = useMemo(() => {
        if (tab === "ALL") return items;
        return items.filter((i) => i.response.status === tab);
    }, [items, tab]);

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] px-3 py-1 text-xs font-semibold text-[#9E7F46] dark:text-[#E2B94B]">
                        <Repeat className="h-3.5 w-3.5" />
                        Proposal History & Outcomes
                    </div>
                    <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Proposals
                    </h1>
                    <p className="mt-1 text-sm text-[#6B675E] dark:text-[#94A3B8]">
                        Track every ongoing enquiry you responded to, proposal revisions, and customer selection outcomes.
                    </p>
                </div>
                <Link
                    to="/provider/ongoing-enquiries"
                    className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#1C273A] px-4 py-2.5 text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                >
                    ← Back to Ongoing Enquiries
                </Link>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                    {PROPOSAL_TABS.map((t) => (
                        <button
                            key={t.value}
                            type="button"
                            onClick={() => setTab(t.value)}
                            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                tab === t.value
                                    ? "border-[#1C1B18] dark:border-[#D4AF37] bg-[#1C1B18] dark:bg-[#D4AF37] text-white"
                                    : "border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-[#6B675E] dark:text-[#94A3B8]"
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() => void loadHistory()}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] px-3 py-1.5 text-xs font-semibold"
                >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    {error}
                </div>
            )}

            {isLoading ? (
                <div className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-8 text-center text-sm text-slate-500">
                    Loading proposals...
                </div>
            ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] p-10 text-center text-sm text-slate-500">
                    No proposals found in this category.
                </div>
            ) : (
                <div className="space-y-3">
                    {filtered.map(({ enquiry, response }) => (
                        <div
                            key={response._id}
                            className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-5 shadow-sm space-y-2"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                    <span className="rounded-md bg-[#1C1B18] dark:bg-[#D4AF37] px-2 py-0.5 text-xs font-bold text-[#E0C797]">
                                        {enquiry.enquiryId}
                                    </span>
                                    <h3 className="mt-1.5 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {enquiry.serviceName}
                                    </h3>
                                </div>
                                <span className="rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] px-3 py-0.5 text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {response.status.replace(/_/g, " ")}
                                </span>
                            </div>

                            <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                                {response.proposedRate !== undefined && (
                                    <span>
                                        <strong>Proposed Rate:</strong> ₹{response.proposedRate} (
                                        {response.pricingBasis?.replace(/_/g, " ")})
                                    </span>
                                )}
                                {response.proposalSubmittedAt && (
                                    <span className="inline-flex items-center gap-1">
                                        <Calendar className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                        Submitted {formatDisplayDate(response.proposalSubmittedAt)}
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                    Updated {formatDisplayDate(response.updatedAt)}
                                </span>
                            </div>

                            {response.proposalHistory && response.proposalHistory.length > 0 && (
                                <div className="rounded-lg bg-[#FAF8F4] dark:bg-[#0B111A] p-2.5 text-xs text-slate-600">
                                    <strong>Revision History ({response.proposalHistory.length}):</strong>{" "}
                                    {response.proposalHistory
                                        .map(
                                            (h) =>
                                                `${h.action} (₹${h.proposedRate ?? "-"} on ${formatDisplayDate(h.recordedAt)})`
                                        )
                                        .join(" • ")}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
