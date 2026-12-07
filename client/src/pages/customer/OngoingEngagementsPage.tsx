import React, { useCallback, useEffect, useMemo, useState } from "react";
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
            return "bg-emerald-50 text-emerald-700 border-emerald-200";
        case "PAUSED":
            return "bg-amber-50 text-amber-800 border-amber-200";
        case "COMPLETED":
            return "bg-sky-50 text-sky-700 border-sky-200";
        case "TERMINATED":
        case "CANCELLED":
            return "bg-rose-50 text-rose-700 border-rose-200";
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
            <div className="flex flex-col gap-4 rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF7F2] px-3 py-1 text-xs font-semibold text-[#8A6D3B] border border-[#E5DEC9]">
                        <Repeat className="h-3.5 w-3.5" />
                        Active Long-Term Contracts
                    </div>
                    <h1 className="mt-2 font-['Cormorant_Garamond',Georgia,serif] text-3xl font-semibold text-[#0A1420]">
                        My Ongoing Engagements
                    </h1>
                    <p className="mt-1 text-sm text-[#4A5568]">
                        Track agreed recurring terms, status history, and lifecycle controls for selected ongoing services.
                    </p>
                </div>
                <Link
                    to="/customer/ongoing-enquiries"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#D8CFC0] bg-[#FAF7F2] px-4 py-2.5 text-sm font-semibold text-[#0A1420] hover:bg-[#F2ECE0]"
                >
                    ← Back to Ongoing Enquiries
                </Link>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#4A5568]">
                <CreditCard className="h-4 w-4 text-[#8A6D3B]" />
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
                                    ? "border-[#0A1420] bg-[#0A1420] text-white"
                                    : "border-[#E5DEC9] bg-white text-[#4A5568]"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() => void loadEngagements()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-white px-3 py-1.5 text-xs font-semibold text-[#0A1420]"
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
                <div className="rounded-2xl border border-[#E5DEC9] bg-white p-8 text-center text-sm text-slate-500">
                    Loading ongoing engagements...
                </div>
            ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D8CFC0] bg-white p-10 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-[#C6A56B]" />
                    <h3 className="mt-3 text-base font-bold text-[#0A1420]">
                        No ongoing engagements yet
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                        Select a provider proposal from your Ongoing Enquiries to create an active engagement.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {filtered.map((eng) => (
                        <div
                            key={eng._id}
                            className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-sm space-y-4"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <span className="rounded-md bg-[#0A1420] px-2.5 py-0.5 text-xs font-bold text-[#E0C797]">
                                        {eng.engagementId}
                                    </span>
                                    <h3 className="mt-2 text-lg font-bold text-[#0A1420]">
                                        {eng.serviceSnapshot.serviceName}
                                    </h3>
                                    <p className="text-xs text-slate-600">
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
                                    <div className="mt-2 text-base font-bold text-[#0A1420]">
                                        ₹{eng.agreedPrice}{" "}
                                        <span className="text-xs font-normal text-slate-600">
                                            ({eng.pricingBasis.replace(/_/g, " ")})
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                                <span className="inline-flex items-center gap-1">
                                    <Repeat className="h-3.5 w-3.5 text-[#8A6D3B]" />
                                    {eng.agreedFrequency} • {eng.durationType}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5 text-[#8A6D3B]" />
                                    {eng.recurringSchedule.preferredTimeWindow}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Calendar className="h-3.5 w-3.5 text-[#8A6D3B]" />
                                    Start: {eng.startDate}
                                    {eng.endDate ? ` → End: ${eng.endDate}` : " (Indefinite)"}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3.5 w-3.5 text-[#8A6D3B]" />
                                    {eng.serviceSnapshot.location.address},{" "}
                                    {eng.serviceSnapshot.location.locality} (
                                    {eng.serviceSnapshot.location.pinCode})
                                </span>
                            </div>

                            {eng.termsAndConditions && (
                                <div className="rounded-xl bg-[#FAF7F2] p-3 text-xs text-slate-700">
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
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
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
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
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
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                                    >
                                        <XCircle className="h-3.5 w-3.5" />
                                        Terminate
                                    </button>
                                </div>
                            )}

                            {reasonTarget?.engagementId === eng.engagementId && (
                                <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                                    <input
                                        type="text"
                                        placeholder="Enter reason (minimum 3 characters) *"
                                        value={reasonText}
                                        onChange={(e) => setReasonText(e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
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
                                            className="rounded-lg border bg-white px-3 py-1 text-xs"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}

                            {eng.statusHistory && eng.statusHistory.length > 0 && (
                                <div className="border-t border-[#F0EAE0] pt-3 text-xs text-slate-600">
                                    <div className="font-semibold text-[#0A1420]">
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
