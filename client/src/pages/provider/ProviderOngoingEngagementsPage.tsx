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
    User,
    XCircle,
} from "lucide-react";
import { formatDisplayDate } from "../../features/customer/customerApi";
import type { OngoingEngagementStatus } from "../../features/customer/ongoingEnquiryApi";
import {
    getProviderOngoingEngagements,
    updateProviderEngagementStatus,
} from "../../features/provider/providerOngoingEnquiryApi";
import { useProviderOngoingSocket } from "../../features/provider/useProviderOngoingSocket";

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

export const ProviderOngoingEngagementsPage: React.FC = () => {
    const context = (useOutletContext<OptionalOutletContext>() || {}) as OptionalOutletContext;
    const [engagements, setEngagements] = useState<
        Awaited<ReturnType<typeof getProviderOngoingEngagements>>
    >([]);
    const [filter, setFilter] = useState<(typeof ENGAGEMENT_TABS)[number]["value"]>("ALL");
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [terminateTarget, setTerminateTarget] = useState<string | null>(null);
    const [terminateReason, setTerminateReason] = useState("");
    const [isMutating, setIsMutating] = useState(false);

    const loadEngagements = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const list = await getProviderOngoingEngagements();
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

    useProviderOngoingSocket({
        enabled: true,
        onEvent: (evt) => {
            if (evt === "ongoing:provider-selected" || evt === "ongoing:enquiry-updated") {
                void loadEngagements();
            }
        },
        onReconnect: () => void loadEngagements(),
    });

    const handleTransition = async (
        engagementId: string,
        nextStatus: OngoingEngagementStatus,
        reason?: string
    ) => {
        setIsMutating(true);
        setError(null);
        try {
            await updateProviderEngagementStatus(engagementId, nextStatus, reason);
            context.showToast?.(`Engagement ${engagementId} updated to ${nextStatus}.`);
            setTerminateTarget(null);
            setTerminateReason("");
            await loadEngagements();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to update engagement."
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
            <div className="flex flex-col gap-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] px-3 py-1 text-xs font-semibold text-[#9E7F46] dark:text-[#E2B94B]">
                        <Repeat className="h-3.5 w-3.5" />
                        Long-Term Service Contracts
                    </div>
                    <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Ongoing Engagements
                    </h1>
                    <p className="mt-1 text-sm text-[#6B675E] dark:text-[#94A3B8]">
                        Manage active recurring service agreements selected by customers.
                    </p>
                </div>
                <Link
                    to="/provider/ongoing-enquiries"
                    className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#1C273A] px-4 py-2.5 text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                >
                    ← Back to Ongoing Enquiries
                </Link>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] px-4 py-2.5 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                <CreditCard className="h-4 w-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                <span>
                    Online payment automation is <strong>Coming Soon</strong>; agreed rates are tracked for transparency.
                </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    {ENGAGEMENT_TABS.map((t) => (
                        <button
                            key={t.value}
                            type="button"
                            onClick={() => setFilter(t.value)}
                            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                                filter === t.value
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
                    onClick={() => void loadEngagements()}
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
                    Loading ongoing engagements...
                </div>
            ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] p-10 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-[#9E7F46] dark:text-[#E2B94B]" />
                    <h3 className="mt-3 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No ongoing engagements yet
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                        When a customer selects your proposal, your ongoing engagement will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {filtered.map((eng) => {
                        const cust =
                            typeof eng.customerId === "object" ? eng.customerId : null;
                        return (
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
                                        {cust && (
                                            <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                <User className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                                {cust.fullName}
                                                {cust.mobile ? ` • ${cust.mobile}` : ""}
                                            </p>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <span className="inline-block rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] px-3 py-1 text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {eng.status}
                                        </span>
                                        <div className="mt-2 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            ₹{eng.agreedPrice}{" "}
                                            <span className="text-xs font-normal text-slate-600">
                                                ({eng.pricingBasis.replace(/_/g, " ")})
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-4 text-xs text-slate-600">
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
                                            onClick={() => setTerminateTarget(eng.engagementId)}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                                        >
                                            <XCircle className="h-3.5 w-3.5" />
                                            Terminate
                                        </button>
                                    </div>
                                )}

                                {terminateTarget === eng.engagementId && (
                                    <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                                        <input
                                            type="text"
                                            placeholder="Reason for termination (minimum 3 characters) *"
                                            value={terminateReason}
                                            onChange={(e) => setTerminateReason(e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white dark:bg-[#131B29] px-3 py-1.5 text-xs"
                                        />
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                disabled={isMutating || terminateReason.trim().length < 3}
                                                onClick={() =>
                                                    void handleTransition(
                                                        eng.engagementId,
                                                        "TERMINATED",
                                                        terminateReason.trim()
                                                    )
                                                }
                                                className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                                            >
                                                Confirm Terminate
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setTerminateTarget(null);
                                                    setTerminateReason("");
                                                }}
                                                className="rounded-lg border bg-white dark:bg-[#131B29] px-3 py-1 text-xs"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {eng.statusHistory && eng.statusHistory.length > 0 && (
                                    <div className="border-t border-[#EAE6DC] dark:border-[#1E293B] pt-3 text-xs text-slate-600">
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
                        );
                    })}
                </div>
            )}
        </div>
    );
};
