import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
    AlertCircle,
    Calendar,
    CheckCircle2,
    Clock,
    FileText,
    MapPin,
    RefreshCw,
    Repeat,
    Send,
    Sparkles,
    X,
    XCircle,
} from "lucide-react";
import { formatDisplayDate } from "../../features/customer/customerApi";
import type { OngoingPricingBasis } from "../../features/customer/ongoingEnquiryApi";
import type { ProviderProfileData } from "../../features/provider/providerApi";
import {
    declineOngoingEnquiry,
    expressOngoingEnquiryInterest,
    getProviderEnquiryAttachmentUrl,
    getProviderOngoingEnquiries,
    submitOngoingEnquiryProposal,
    updateProviderOngoingOptIn,
    withdrawOngoingProposal,
    type ProviderOngoingEnquiryFeedItem,
} from "../../features/provider/providerOngoingEnquiryApi";
import { useProviderOngoingSocket } from "../../features/provider/useProviderOngoingSocket";

interface OptionalOutletContext {
    profile?: ProviderProfileData;
    showToast?: (msg: string) => void;
    refreshData?: () => Promise<void>;
}

const PRICING_LABELS: Record<OngoingPricingBasis, string> = {
    PER_VISIT: "Per Visit",
    PER_HOUR: "Per Hour",
    PER_DAY: "Per Day",
    PER_WEEK: "Per Week",
    PER_MONTH: "Per Month",
    FIXED: "Fixed",
};

const FILTER_TABS = [
    { value: "ALL", label: "All Enquiries" },
    { value: "INVITED", label: "New Invitations" },
    { value: "INTERESTED", label: "Interested" },
    { value: "PROPOSAL_SUBMITTED", label: "Proposal Submitted" },
    { value: "CLOSED", label: "Closed / Expired" },
] as const;

function getStatusBadge(status: string): string {
    switch (status) {
        case "INVITED":
            return "bg-sky-50 text-sky-700 border-sky-200";
        case "INTERESTED":
            return "bg-indigo-50 text-indigo-700 border-indigo-200";
        case "PROPOSAL_SUBMITTED":
            return "bg-amber-50 text-amber-800 border-amber-200";
        case "SELECTED":
            return "bg-emerald-50 text-emerald-700 border-emerald-200";
        default:
            return "bg-stone-100 text-stone-600 border-stone-200";
    }
}

export const ProviderOngoingEnquiriesPage: React.FC = () => {
    const context = (useOutletContext<OptionalOutletContext>() || {}) as OptionalOutletContext;
    const [acceptingOngoing, setAcceptingOngoing] = useState<boolean>(
        Boolean(context.profile?.providerProfile?.acceptingOngoingEnquiries)
    );
    const [isSavingOptIn, setIsSavingOptIn] = useState(false);
    const [optInError, setOptInError] = useState<string | null>(null);

    const [items, setItems] = useState<ProviderOngoingEnquiryFeedItem[]>([]);
    const [filter, setFilter] = useState<(typeof FILTER_TABS)[number]["value"]>("ALL");
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [selectedItem, setSelectedItem] =
        useState<ProviderOngoingEnquiryFeedItem | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [isMutating, setIsMutating] = useState(false);

    // Proposal form state
    const [showProposalForm, setShowProposalForm] = useState(false);
    const [showProposalSummary, setShowProposalSummary] = useState(false);
    const [proposedRate, setProposedRate] = useState("");
    const [pricingBasis, setPricingBasis] =
        useState<OngoingPricingBasis>("PER_MONTH");
    const [proposedAvailability, setProposedAvailability] = useState(
        "Monday - Friday, 09:00 - 18:00"
    );
    const [proposedSchedule, setProposedSchedule] = useState("");
    const [proposedStartDate, setProposedStartDate] = useState("");
    const [durationCommitment, setDurationCommitment] = useState("");
    const [termsAndConditions, setTermsAndConditions] = useState("");
    const [message, setMessage] = useState("");

    // Withdraw confirmation modal
    const [withdrawTargetId, setWithdrawTargetId] = useState<string | null>(null);

    useEffect(() => {
        if (context.profile?.providerProfile?.acceptingOngoingEnquiries !== undefined) {
            setAcceptingOngoing(
                Boolean(context.profile.providerProfile.acceptingOngoingEnquiries)
            );
        }
    }, [context.profile?.providerProfile?.acceptingOngoingEnquiries]);

    const loadEnquiries = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const list = await getProviderOngoingEnquiries();
            setItems(list);
            setSelectedItem((prev) =>
                prev
                    ? list.find((i) => i.enquiry.enquiryId === prev.enquiry.enquiryId) ||
                      null
                    : null
            );
        } catch (err) {
            setLoadError(
                err instanceof Error ? err.message : "Failed to load ongoing enquiries."
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadEnquiries();
    }, [loadEnquiries]);

    useProviderOngoingSocket({
        enabled: true,
        onEvent: () => {
            void loadEnquiries();
        },
        onReconnect: () => {
            void loadEnquiries();
        },
    });

    const handleToggleOptIn = async () => {
        const next = !acceptingOngoing;
        setIsSavingOptIn(true);
        setOptInError(null);
        try {
            await updateProviderOngoingOptIn(next);
            setAcceptingOngoing(next);
            context.showToast?.(
                next
                    ? "You are now opted in to receive Ongoing Service Enquiries."
                    : "Ongoing Service Enquiries disabled. Existing enquiries remain active."
            );
            await context.refreshData?.();
        } catch (err) {
            setOptInError(
                err instanceof Error
                    ? err.message
                    : "Could not save ongoing enquiry preference."
            );
        } finally {
            setIsSavingOptIn(false);
        }
    };

    const openDetail = (item: ProviderOngoingEnquiryFeedItem) => {
        setSelectedItem(item);
        setActionError(null);
        setShowProposalForm(false);
        setShowProposalSummary(false);
        setProposedRate(item.response.proposedRate ? String(item.response.proposedRate) : "");
        setPricingBasis(
            item.response.pricingBasis || item.enquiry.pricingBasis || "PER_MONTH"
        );
        setProposedAvailability(
            item.response.proposedAvailability || "Monday - Friday, 09:00 - 18:00"
        );
        setProposedSchedule(
            item.response.proposedSchedule || item.enquiry.preferredTimeWindow || ""
        );
        setProposedStartDate(
            item.response.proposedStartDate || item.enquiry.startDate || ""
        );
        setDurationCommitment(item.response.durationCommitment || "");
        setTermsAndConditions(item.response.termsAndConditions || "");
        setMessage(item.response.message || "");
    };

    const handleExpressInterest = async (enquiryId: string) => {
        setIsMutating(true);
        setActionError(null);
        try {
            await expressOngoingEnquiryInterest(
                enquiryId,
                "Interested in this ongoing service enquiry."
            );
            context.showToast?.(`Interest expressed for ${enquiryId}.`);
            await loadEnquiries();
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Failed to express interest."
            );
        } finally {
            setIsMutating(false);
        }
    };

    const handleDecline = async (enquiryId: string) => {
        setIsMutating(true);
        setActionError(null);
        try {
            await declineOngoingEnquiry(enquiryId);
            context.showToast?.(`Enquiry ${enquiryId} declined.`);
            await loadEnquiries();
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Failed to decline enquiry."
            );
        } finally {
            setIsMutating(false);
        }
    };

    const handleValidateProposal = (e: React.FormEvent) => {
        e.preventDefault();
        setActionError(null);
        const rateNum = Number(proposedRate);
        if (!rateNum || rateNum <= 0) {
            setActionError("Please enter a valid positive proposed rate.");
            return;
        }
        if (proposedSchedule.trim().length < 3) {
            setActionError("Please enter your proposed schedule.");
            return;
        }
        if (!proposedStartDate) {
            setActionError("Please select your proposed start date.");
            return;
        }
        if (termsAndConditions.trim().length < 5) {
            setActionError("Please provide terms and conditions (at least 5 characters).");
            return;
        }
        setShowProposalSummary(true);
    };

    const handleSubmitProposal = async () => {
        if (!selectedItem || isMutating) return;
        setIsMutating(true);
        setActionError(null);
        try {
            await submitOngoingEnquiryProposal(selectedItem.enquiry.enquiryId, {
                proposedRate: Number(proposedRate),
                pricingBasis,
                proposedSchedule: proposedSchedule.trim(),
                proposedAvailability: proposedAvailability.trim() || undefined,
                proposedStartDate,
                durationCommitment: durationCommitment.trim() || undefined,
                termsAndConditions: termsAndConditions.trim(),
                message: message.trim() || undefined,
            });
            setShowProposalForm(false);
            setShowProposalSummary(false);
            context.showToast?.(
                `Proposal saved for ${selectedItem.enquiry.enquiryId}.`
            );
            await loadEnquiries();
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Failed to submit proposal."
            );
        } finally {
            setIsMutating(false);
        }
    };

    const handleConfirmWithdraw = async () => {
        if (!withdrawTargetId || isMutating) return;
        setIsMutating(true);
        setActionError(null);
        try {
            await withdrawOngoingProposal(withdrawTargetId);
            setWithdrawTargetId(null);
            context.showToast?.(`Proposal withdrawn for ${withdrawTargetId}.`);
            await loadEnquiries();
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Failed to withdraw proposal."
            );
            setWithdrawTargetId(null);
        } finally {
            setIsMutating(false);
        }
    };

    const filteredItems = useMemo(() => {
        if (filter === "ALL") return items;
        if (filter === "CLOSED") {
            return items.filter((i) =>
                ["DECLINED", "WITHDRAWN", "NOT_SELECTED", "EXPIRED", "CANCELLED", "SELECTED"].includes(
                    i.response.status
                )
            );
        }
        return items.filter((i) => i.response.status === filter);
    }, [items, filter]);

    return (
        <div className="space-y-6">
            {/* Header + Independent Opt-In Setting */}
            <div className="flex flex-col gap-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] px-3 py-1 text-xs font-semibold text-[#9E7F46] dark:text-[#E2B94B]">
                        <Repeat className="h-3.5 w-3.5" />
                        Long-Term & Recurring Opportunities
                    </div>
                    <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Ongoing Enquiries
                    </h1>
                    <p className="mt-1 text-sm text-[#6B675E] dark:text-[#94A3B8]">
                        Review direct and broadcast recurring enquiries, express interest, and submit competitive proposals.
                    </p>
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] p-4 sm:min-w-[300px]">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <div className="text-xs font-bold uppercase tracking-wider text-[#1C1B18] dark:text-[#F8FAFC]">
                                Accepting Ongoing Enquiries
                            </div>
                            <p className="text-[11px] text-slate-600">
                                Independent of your one-time Online status and weekly hours.
                            </p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={acceptingOngoing}
                            aria-label="Accepting Ongoing Enquiries"
                            disabled={isSavingOptIn}
                            onClick={() => void handleToggleOptIn()}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                                acceptingOngoing
                                    ? "bg-emerald-600 text-white"
                                    : "bg-slate-200 text-slate-700"
                            } disabled:opacity-60`}
                        >
                            {isSavingOptIn
                                ? "Saving..."
                                : acceptingOngoing
                                ? "Opted In"
                                : "Opted Out"}
                        </button>
                    </div>
                    {optInError && (
                        <p className="text-xs text-rose-600">{optInError}</p>
                    )}
                </div>
            </div>

            {/* Quick Links & Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    {FILTER_TABS.map((tab) => (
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
                <div className="flex items-center gap-2">
                    <Link
                        to="/provider/proposals"
                        className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#FAF8F4] dark:bg-[#0B111A]"
                    >
                        My Proposals
                    </Link>
                    <Link
                        to="/provider/ongoing-engagements"
                        className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#FAF8F4] dark:bg-[#0B111A]"
                    >
                        My Ongoing Engagements
                    </Link>
                    <button
                        type="button"
                        onClick={() => void loadEnquiries()}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                    >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Refresh
                    </button>
                </div>
            </div>

            {loadError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    {loadError}
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                {/* Enquiry List */}
                <div className={selectedItem ? "lg:col-span-5 space-y-3" : "lg:col-span-12 space-y-3"}>
                    {isLoading ? (
                        <div className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-8 text-center text-sm text-slate-500">
                            Loading ongoing enquiries...
                        </div>
                    ) : filteredItems.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] p-10 text-center">
                            <Sparkles className="mx-auto h-10 w-10 text-[#9E7F46] dark:text-[#E2B94B]" />
                            <h3 className="mt-3 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                No ongoing enquiries in this view
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                                {acceptingOngoing
                                    ? "New direct or broadcast enquiries matching your category and area will appear here."
                                    : "Enable 'Accepting Ongoing Enquiries' above to start receiving recurring service invitations."}
                            </p>
                        </div>
                    ) : (
                        filteredItems.map((item) => {
                            const { enquiry, response } = item;
                            return (
                                <div
                                    key={response._id}
                                    onClick={() => openDetail(item)}
                                    className={`cursor-pointer rounded-2xl border bg-white dark:bg-[#131B29] p-5 shadow-sm transition hover:border-[#C6A56B] ${
                                        selectedItem?.enquiry.enquiryId === enquiry.enquiryId
                                            ? "border-[#1C1B18] dark:border-[#D4AF37] ring-1 ring-[#0A1420]"
                                            : "border-[#EAE6DC] dark:border-[#1E293B]"
                                    }`}
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="rounded-md bg-[#1C1B18] dark:bg-[#D4AF37] px-2 py-0.5 text-xs font-bold text-[#E0C797]">
                                                    {enquiry.enquiryId}
                                                </span>
                                                <span className="rounded-md border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] px-2 py-0.5 text-[11px] font-semibold text-[#9E7F46] dark:text-[#E2B94B]">
                                                    {enquiry.dispatchMode}
                                                </span>
                                            </div>
                                            <h3 className="mt-2 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {enquiry.serviceName}
                                            </h3>
                                            <p className="text-xs text-slate-500">
                                                {enquiry.categoryName}
                                            </p>
                                        </div>
                                        <span
                                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getStatusBadge(
                                                response.status
                                            )}`}
                                        >
                                            {response.status.replace(/_/g, " ")}
                                        </span>
                                    </div>

                                    <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                                        {enquiry.description}
                                    </p>

                                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                                        <span className="inline-flex items-center gap-1">
                                            <Repeat className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                            {enquiry.frequency} • {enquiry.durationType}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <MapPin className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                            {enquiry.location.locality}, {enquiry.location.pinCode}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Calendar className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                            Start: {enquiry.startDate}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Clock className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                            Expires {formatDisplayDate(enquiry.expiresAt)}
                                        </span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Enquiry Detail, Attachments & Proposal Form */}
                {selectedItem && (
                    <div className="lg:col-span-7 space-y-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-sm">
                        <div className="flex items-start justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {selectedItem.enquiry.serviceName} ({selectedItem.enquiry.enquiryId})
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Created {formatDisplayDate(selectedItem.enquiry.createdAt)} • Expires{" "}
                                    {formatDisplayDate(selectedItem.enquiry.expiresAt)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedItem(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {actionError && (
                            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{actionError}</span>
                            </div>
                        )}

                        {/* Authorized Requirements */}
                        <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] p-4 text-xs space-y-2">
                            <p className="text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                {selectedItem.enquiry.description}
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2 text-slate-600">
                                <span>
                                    <strong>Frequency:</strong> {selectedItem.enquiry.frequency}
                                </span>
                                <span>
                                    <strong>Duration:</strong> {selectedItem.enquiry.durationType}
                                    {selectedItem.enquiry.endDate
                                        ? ` (until ${selectedItem.enquiry.endDate})`
                                        : ""}
                                </span>
                                <span>
                                    <strong>Working Days:</strong>{" "}
                                    {selectedItem.enquiry.preferredDays?.length
                                        ? selectedItem.enquiry.preferredDays.join(", ")
                                        : "Flexible"}
                                </span>
                                <span>
                                    <strong>Time Window:</strong>{" "}
                                    {selectedItem.enquiry.preferredTimeWindow}
                                </span>
                                <span>
                                    <strong>Location:</strong>{" "}
                                    {selectedItem.response.status === "SELECTED" &&
                                    selectedItem.enquiry.location.address
                                        ? `${selectedItem.enquiry.location.address}, `
                                        : ""}
                                    {selectedItem.enquiry.location.locality} (
                                    {selectedItem.enquiry.location.pinCode})
                                </span>
                                {(selectedItem.enquiry.budgetMin !== undefined ||
                                    selectedItem.enquiry.budgetMax !== undefined) && (
                                    <span>
                                        <strong>Budget:</strong> ₹
                                        {selectedItem.enquiry.budgetMin ?? 0} – ₹
                                        {selectedItem.enquiry.budgetMax ?? "Open"}{" "}
                                        {selectedItem.enquiry.pricingBasis
                                            ? `(${PRICING_LABELS[selectedItem.enquiry.pricingBasis]})`
                                            : ""}
                                    </span>
                                )}
                            </div>

                            {selectedItem.enquiry.attachments &&
                                selectedItem.enquiry.attachments.length > 0 && (
                                    <div className="pt-2 space-y-1.5">
                                        <div className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            Attachments ({selectedItem.enquiry.attachments.length})
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {selectedItem.enquiry.attachments.map((att, idx) => (
                                                <button
                                                    key={`${att.publicId}-${idx}`}
                                                    type="button"
                                                    onClick={async () => {
                                                        try {
                                                            const res =
                                                                await getProviderEnquiryAttachmentUrl(
                                                                    selectedItem.enquiry.enquiryId,
                                                                    att.attachmentId || String(idx)
                                                                );
                                                            window.open(
                                                                res.url,
                                                                "_blank",
                                                                "noopener,noreferrer"
                                                            );
                                                        } catch (err) {
                                                            setActionError(
                                                                err instanceof Error
                                                                    ? err.message
                                                                    : "Unable to open attachment."
                                                            );
                                                        }
                                                    }}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] px-2.5 py-1 text-xs font-medium text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#C6A56B]"
                                                >
                                                    <FileText className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                                    {att.originalName || `Attachment ${idx + 1}`}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                        </div>

                        {/* Provider Action Buttons */}
                        {["OPEN", "RESPONSES_RECEIVED"].includes(
                            selectedItem.enquiry.status
                        ) &&
                            ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"].includes(
                                selectedItem.response.status
                            ) && (
                                <div className="flex flex-wrap gap-2">
                                    {selectedItem.response.status === "INVITED" && (
                                        <button
                                            type="button"
                                            disabled={isMutating}
                                            onClick={() =>
                                                void handleExpressInterest(
                                                    selectedItem.enquiry.enquiryId
                                                )
                                            }
                                            className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-800"
                                        >
                                            Express Interest
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        disabled={isMutating}
                                        onClick={() => {
                                            setShowProposalForm(true);
                                            setShowProposalSummary(false);
                                        }}
                                        className="rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white"
                                    >
                                        {selectedItem.response.status === "PROPOSAL_SUBMITTED"
                                            ? "Update Proposal"
                                            : "Submit Proposal"}
                                    </button>
                                    {["INVITED", "INTERESTED"].includes(
                                        selectedItem.response.status
                                    ) && (
                                        <button
                                            type="button"
                                            disabled={isMutating}
                                            onClick={() =>
                                                void handleDecline(
                                                    selectedItem.enquiry.enquiryId
                                                )
                                            }
                                            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700"
                                        >
                                            Decline
                                        </button>
                                    )}
                                    {["INTERESTED", "PROPOSAL_SUBMITTED"].includes(
                                        selectedItem.response.status
                                    ) && (
                                        <button
                                            type="button"
                                            disabled={isMutating}
                                            onClick={() =>
                                                setWithdrawTargetId(
                                                    selectedItem.enquiry.enquiryId
                                                )
                                            }
                                            className="rounded-xl border border-slate-300 bg-white dark:bg-[#131B29] px-3.5 py-2 text-xs font-semibold text-slate-700"
                                        >
                                            Withdraw Proposal
                                        </button>
                                    )}
                                </div>
                            )}

                        {selectedItem.response.status === "SELECTED" && (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                                <div className="flex items-center gap-1.5 font-bold">
                                    <CheckCircle2 className="h-4 w-4" />
                                    Your proposal was selected!
                                </div>
                                <p className="mt-1">
                                    View and manage this contract on{" "}
                                    <Link
                                        to="/provider/ongoing-engagements"
                                        className="font-bold underline"
                                    >
                                        My Ongoing Engagements
                                    </Link>
                                    .
                                </p>
                            </div>
                        )}

                        {/* Structured Proposal Form */}
                        {showProposalForm && (
                            <form
                                onSubmit={handleValidateProposal}
                                className="space-y-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] p-4"
                            >
                                <div className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {selectedItem.response.status === "PROPOSAL_SUBMITTED"
                                        ? "Update Your Proposal"
                                        : "Submit Proposal"}
                                </div>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600">
                                            Proposed Rate (₹) *
                                        </label>
                                        <input
                                            type="number"
                                            min={1}
                                            aria-label="Proposed Rate"
                                            value={proposedRate}
                                            onChange={(e) => setProposedRate(e.target.value)}
                                            className="mt-1 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600">
                                            Pricing Basis *
                                        </label>
                                        <select
                                            aria-label="Proposal Pricing Basis"
                                            value={pricingBasis}
                                            onChange={(e) =>
                                                setPricingBasis(
                                                    e.target.value as OngoingPricingBasis
                                                )
                                            }
                                            className="mt-1 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                                        >
                                            {Object.entries(PRICING_LABELS).map(([k, lbl]) => (
                                                <option key={k} value={k}>
                                                    {lbl}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600">
                                            Expected Start Date *
                                        </label>
                                        <input
                                            type="date"
                                            aria-label="Expected Start Date"
                                            value={proposedStartDate}
                                            onChange={(e) =>
                                                setProposedStartDate(e.target.value)
                                            }
                                            className="mt-1 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600">
                                            Proposed Schedule & Time Window *
                                        </label>
                                        <input
                                            type="text"
                                            aria-label="Proposed Schedule"
                                            value={proposedSchedule}
                                            onChange={(e) =>
                                                setProposedSchedule(e.target.value)
                                            }
                                            placeholder="e.g., Every Monday 10:00 - 12:00"
                                            className="mt-1 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600">
                                            Available Days & Hours
                                        </label>
                                        <input
                                            type="text"
                                            value={proposedAvailability}
                                            onChange={(e) =>
                                                setProposedAvailability(e.target.value)
                                            }
                                            className="mt-1 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600">
                                        Duration Commitment (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={durationCommitment}
                                        onChange={(e) => setDurationCommitment(e.target.value)}
                                        placeholder="e.g., Minimum 6 months"
                                        className="mt-1 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600">
                                        Terms and Conditions *
                                    </label>
                                    <textarea
                                        rows={2}
                                        aria-label="Terms and Conditions"
                                        value={termsAndConditions}
                                        onChange={(e) =>
                                            setTermsAndConditions(e.target.value)
                                        }
                                        placeholder="Specify inclusions, materials, and notice period..."
                                        className="mt-1 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600">
                                        Message to Customer (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        className="mt-1 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                    />
                                </div>

                                {!showProposalSummary ? (
                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowProposalForm(false)}
                                            className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white"
                                        >
                                            Review Proposal Summary
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-2 rounded-xl border border-[#C6A56B] bg-[#FAF8F4] dark:bg-[#0B111A] p-3 text-xs">
                                        <div className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            Proposal Summary Before Submission
                                        </div>
                                        <p>
                                            <strong>₹{proposedRate}</strong> ({PRICING_LABELS[pricingBasis]}) • Start:{" "}
                                            {proposedStartDate} • Schedule: {proposedSchedule}
                                        </p>
                                        <p>
                                            <strong>Terms:</strong> {termsAndConditions}
                                        </p>
                                        <div className="flex justify-end gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => setShowProposalSummary(false)}
                                                className="rounded-lg border bg-white dark:bg-[#131B29] px-3 py-1 text-xs"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isMutating}
                                                onClick={() => void handleSubmitProposal()}
                                                className="inline-flex items-center gap-1 rounded-lg bg-[#1C1B18] dark:bg-[#D4AF37] px-4 py-1.5 text-xs font-semibold text-white"
                                            >
                                                <Send className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                                {isMutating ? "Submitting..." : "Confirm & Submit Proposal"}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </form>
                        )}
                    </div>
                )}
            </div>

            {/* Withdraw Confirmation Dialog */}
            {withdrawTargetId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-sm rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-xl space-y-4">
                        <div className="flex items-start justify-between">
                            <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Withdraw Proposal?
                            </h3>
                            <button
                                type="button"
                                onClick={() => setWithdrawTargetId(null)}
                                className="text-slate-400"
                            >
                                <XCircle className="h-5 w-5" />
                            </button>
                        </div>
                        <p className="text-xs text-slate-600">
                            Withdrawing your proposal for <strong>{withdrawTargetId}</strong> cannot be undone. Your proposal history will be preserved.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setWithdrawTargetId(null)}
                                className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                            >
                                Keep Proposal
                            </button>
                            <button
                                type="button"
                                disabled={isMutating}
                                onClick={() => void handleConfirmWithdraw()}
                                className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white"
                            >
                                Confirm Withdraw
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
