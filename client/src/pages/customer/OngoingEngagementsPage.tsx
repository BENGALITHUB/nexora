import React, { useCallback, useEffect, useMemo, useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { Link, useOutletContext } from "react-router-dom";
import {
    Calendar,
    CheckCircle2,
    Clock,
    CreditCard,
    MapPin,
    PauseCircle,
    PlayCircle,
    RefreshCw,
    Repeat,
    XCircle,
} from "lucide-react";
import { formatDisplayDate } from "../../features/customer/customerApi";
import {
    getCustomerOngoingEngagements,
    updateCustomerEngagementStatus,
    type OngoingEngagementItem,
    type OngoingEngagementStatus,
} from "../../features/customer/ongoingEnquiryApi";
import { useOngoingEnquirySocket } from "../../features/customer/useOngoingEnquirySocket";

interface OptionalOutletContext {
    showToast?: (msg: string) => void;
}

const ENGAGEMENT_TABS = [
    { value: "ALL", label: "All Engagements" },
    { value: "ACTIVE", label: "Active" },
    { value: "PAUSED", label: "Paused" },
    { value: "COMPLETED", label: "Completed" },
    { value: "CLOSED", label: "Terminated / Cancelled" },
] as const;

function getStatusBadge(status: OngoingEngagementStatus): string {
    switch (status) {
        case "ACTIVE":
            return "bg-emerald-50 text-emerald-700 dark:text-emerald-300 border-emerald-200";
        case "PAUSED":
            return "bg-amber-50 text-amber-800 dark:text-amber-300 border-amber-200";
        case "COMPLETED":
            return "bg-sky-50 text-sky-700 border-sky-200";
        case "TERMINATED":
        case "CANCELLED":
            return "bg-rose-50 text-rose-700 dark:text-rose-300 border-rose-200";
    }
}

export const OngoingEngagementsPage: React.FC = () => {
    const context = (useOutletContext<OptionalOutletContext>() || {}) as OptionalOutletContext;
    const [engagements, setEngagements] = useState<OngoingEngagementItem[]>([]);
    const [filter, setFilter] = useState<(typeof ENGAGEMENT_TABS)[number]["value"]>("ALL");
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reasonTarget, setReasonTarget] = useState<{
        engagementId: string;
        status: "TERMINATED" | "CANCELLED";
    } | null>(null);
    const [reasonText, setReasonText] = useState("");
    const [isMutating, setIsMutating] = useState(false);

    const loadEngagements = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const list = await getCustomerOngoingEngagements();
            setEngagements(list);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load ongoing engagements."
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadEngagements();
    }, [loadEngagements]);

    useOngoingEnquirySocket({
        enabled: true,
        onEvent: (evt) => {
            if (evt === "ongoing:provider-selected" || evt === "ongoing:enquiry-updated") {
                void loadEngagements();
            }
        },
        onReconnect: () => {
            void loadEngagements();
        },
    });

    const handleTransition = async (
        engagementId: string,
        nextStatus: OngoingEngagementStatus,
        reason?: string
    ) => {
        setIsMutating(true);
        setError(null);
        try {
            await updateCustomerEngagementStatus(engagementId, nextStatus, reason);
            context.showToast?.(`Engagement ${engagementId} updated to ${nextStatus}.`);
            setReasonTarget(null);
            setReasonText("");
            await loadEngagements();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to update engagement status."
            );
        } finally {
            setIsMutating(false);
        }
    };

    const filtered = useMemo(() => {
        if (filter === "ALL") return engagements;
        if (filter === "CLOSED") {
            return engagements.filter(
                (e) => e.status === "TERMINATED" || e.status === "CANCELLED"
            );
        }
        return engagements.filter((e) => e.status === filter);
    }, [engagements, filter]);

    return (
        <div className="space-y-6">
            <PortalHeaderBanner>
                <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/15 px-3 py-1 text-xs font-semibold text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/30">
                        <Repeat className="h-3.5 w-3.5" />
                        Active Long-Term Contracts
                    </div>
                    <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Ongoing Engagements
                    </h1>
                    <p className="mt-1 text-xs sm:text-sm text-[#6B675E] dark:text-[#94A3B8]">
                        Track agreed recurring terms, status history, and lifecycle controls for selected ongoing services.
                    </p>
                </div>
                <Link
                    to="/customer/ongoing-enquiries"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#1C273A] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#243044] transition-colors"
                >
                    ← Back to Ongoing Enquiries
                </Link>
            </PortalHeaderBanner>

            <div className="flex items-center gap-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] px-4 py-2.5 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                <CreditCard className="h-4 w-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                <span>
                    Online payment automation is <strong>Coming Soon</strong>; agreed rates are tracked for transparent engagement records.
                </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    {ENGAGEMENT_TABS.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => setFilter(tab.value)}
                            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                                filter === tab.value
                                    ? "border-[#1C1B18] dark:border-[#D4AF37] bg-[#1C1B18] dark:bg-[#D4AF37] text-white"
                                    : "border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-[#6B675E] dark:text-[#94A3B8]"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() => void loadEngagements()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-700 dark:text-rose-300">
                    {error}
                </div>
            )}

            {isLoading ? (
                <div className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-8 text-center text-sm text-[#8C877E] dark:text-[#94A3B8]">
                    Loading ongoing engagements...
                </div>
            ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] p-10 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-[#9E7F46] dark:text-[#E2B94B]" />
                    <h3 className="mt-3 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No ongoing engagements yet
                    </h3>
                    <p className="mt-1 text-sm text-[#8C877E] dark:text-[#94A3B8]">
                        Select a provider proposal from your Ongoing Enquiries to create an active engagement.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {filtered.map((eng) => (
                        <div
                            key={eng._id}
                            className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-sm space-y-4"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <span className="rounded-md bg-[#1C1B18] dark:bg-[#D4AF37] px-2.5 py-0.5 text-xs font-bold text-[#E0C797]">
                                        {eng.engagementId}
                                    </span>
                                    <h3 className="mt-2 text-lg font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {eng.serviceSnapshot.serviceName}
                                    </h3>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        {eng.serviceSnapshot.description}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <span
                                        className={`inline-block rounded-full border px-3 py-1 text-xs font-bold ${getStatusBadge(
                                            eng.status
                                        )}`}
                                    >
                                        {eng.status}
                                    </span>
                                    <div className="mt-2 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        ₹{eng.agreedPrice}{" "}
                                        <span className="text-xs font-normal text-[#6B675E] dark:text-[#94A3B8]">
                                            ({eng.pricingBasis.replace(/_/g, " ")})
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-4 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                <span className="inline-flex items-center gap-1">
                                    <Repeat className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                    {eng.agreedFrequency} • {eng.durationType}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                    {eng.recurringSchedule.preferredTimeWindow}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Calendar className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                    Start: {eng.startDate}
                                    {eng.endDate ? ` → End: ${eng.endDate}` : " (Indefinite)"}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                    {eng.serviceSnapshot.location.address},{" "}
                                    {eng.serviceSnapshot.location.locality} (
                                    {eng.serviceSnapshot.location.pinCode})
                                </span>
                            </div>

                            {eng.termsAndConditions && (
                                <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] p-3 text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                    <strong>Agreed Terms:</strong> {eng.termsAndConditions}
                                </div>
                            )}

                            {(eng.status === "ACTIVE" || eng.status === "PAUSED") && (
                                <div className="flex flex-wrap gap-2 pt-1">
                                    {eng.status === "ACTIVE" && (
                                        <button
                                            type="button"
                                            disabled={isMutating}
                                            onClick={() =>
                                                void handleTransition(eng.engagementId, "PAUSED")
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300"
                                        >
                                            <PauseCircle className="h-3.5 w-3.5" />
                                            Pause
                                        </button>
                                    )}
                                    {eng.status === "PAUSED" && (
                                        <button
                                            type="button"
                                            disabled={isMutating}
                                            onClick={() =>
                                                void handleTransition(eng.engagementId, "ACTIVE")
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                                        >
                                            <PlayCircle className="h-3.5 w-3.5" />
                                            Resume
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        disabled={isMutating}
                                        onClick={() =>
                                            void handleTransition(eng.engagementId, "COMPLETED")
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800"
                                    >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Mark Completed
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isMutating}
                                        onClick={() =>
                                            setReasonTarget({
                                                engagementId: eng.engagementId,
                                                status: "TERMINATED",
                                            })
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                                    >
                                        <XCircle className="h-3.5 w-3.5" />
                                        Terminate
                                    </button>
                                </div>
                            )}

                            {reasonTarget?.engagementId === eng.engagementId && (
                                <div className="space-y-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30/50 p-3">
                                    <input
                                        type="text"
                                        placeholder="Enter reason (minimum 3 characters) *"
                                        value={reasonText}
                                        onChange={(e) => setReasonText(e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 bg-white dark:bg-[#131B29] px-3 py-1.5 text-xs"
                                    />
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            disabled={isMutating || reasonText.trim().length < 3}
                                            onClick={() =>
                                                void handleTransition(
                                                    eng.engagementId,
                                                    reasonTarget.status,
                                                    reasonText.trim()
                                                )
                                            }
                                            className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                                        >
                                            Confirm {reasonTarget.status}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setReasonTarget(null);
                                                setReasonText("");
                                            }}
                                            className="rounded-lg border bg-white dark:bg-[#131B29] px-3 py-1 text-xs"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}

                            {eng.statusHistory && eng.statusHistory.length > 0 && (
                                <div className="border-t border-[#EAE6DC] dark:border-[#1E293B] pt-3 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    <div className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Status History
                                    </div>
                                    <ul className="mt-1 space-y-1">
                                        {eng.statusHistory.map((h, idx) => (
                                            <li key={idx}>
                                                {formatDisplayDate(h.changedAt)}: {h.previousStatus} →{" "}
                                                <strong>{h.nextStatus}</strong> ({h.changedByRole})
                                                {h.reason ? ` — ${h.reason}` : ""}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
