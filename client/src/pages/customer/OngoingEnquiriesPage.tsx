import React, { useCallback, useEffect, useMemo, useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import {
    AlertCircle,
    Calendar,
    CheckCircle2,
    Clock,
    FileText,
    MapPin,
    Plus,
    RefreshCw,
    Repeat,
    Send,
    ShieldCheck,
    Star,
    Upload,
    Users,
    X,
    XCircle,
} from "lucide-react";
import {
    formatDisplayDate,
    getSavedAddresses,
    getServiceCategories,
    type CustomerSavedAddressItem,
    type ServiceCategoryItem,
} from "../../features/customer/customerApi";
import {
    cancelOngoingEnquiry,
    createOngoingEnquiry,
    extendOngoingEnquiryDeadline,
    getCustomerOngoingEnquiries,
    getCustomerOngoingEnquiryDetail,
    getOngoingEligibleProviders,
    getOngoingEnquiryAttachmentUrl,
    repostOngoingEnquiry,
    selectOngoingProposal,
    type OngoingDispatchMode,
    type OngoingDurationType,
    type OngoingEngagementItem,
    type OngoingEnquiryStatus,
    type OngoingFrequency,
    type OngoingPricingBasis,
    type OngoingServiceEnquiryItem,
    type ProviderEnquiryResponseItem,
} from "../../features/customer/ongoingEnquiryApi";
import { useOngoingEnquirySocket } from "../../features/customer/useOngoingEnquirySocket";

interface OptionalOutletContext {
    showToast?: (msg: string) => void;
    refreshData?: () => Promise<void>;
}

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_ATTACHMENT_MIMES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

const STATUS_TABS: Array<{ value: "ALL" | OngoingEnquiryStatus; label: string }> = [
    { value: "ALL", label: "All Enquiries" },
    { value: "OPEN", label: "Open" },
    { value: "RESPONSES_RECEIVED", label: "Receiving Proposals" },
    { value: "ENGAGEMENT_CREATED", label: "Provider Selected" },
    { value: "EXPIRED", label: "Expired" },
    { value: "CANCELLED", label: "Cancelled" },
];

const PRICING_LABELS: Record<OngoingPricingBasis, string> = {
    PER_VISIT: "Per Visit",
    PER_HOUR: "Per Hour",
    PER_DAY: "Per Day",
    PER_WEEK: "Per Week",
    PER_MONTH: "Per Month",
    FIXED: "Fixed",
};

function getStatusBadgeClass(status: string): string {
    switch (status) {
        case "OPEN":
            return "bg-sky-50 text-sky-700 border-sky-200";
        case "RESPONSES_RECEIVED":
        case "PROPOSAL_SUBMITTED":
            return "bg-amber-50 text-amber-800 dark:text-amber-300 border-amber-200";
        case "ENGAGEMENT_CREATED":
        case "SELECTED":
            return "bg-emerald-50 text-emerald-700 dark:text-emerald-300 border-emerald-200";
        case "EXPIRED":
            return "bg-stone-100 text-stone-600 border-stone-200";
        case "CANCELLED":
        case "DECLINED":
        case "WITHDRAWN":
        case "NOT_SELECTED":
            return "bg-rose-50 text-rose-700 dark:text-rose-300 border-rose-200";
        default:
            return "bg-slate-100 text-[#1C1B18] dark:text-[#F8FAFC] border-slate-200";
    }
}

export const OngoingEnquiriesPage: React.FC = () => {
    const context = (useOutletContext<OptionalOutletContext>() || {}) as OptionalOutletContext;
    const [searchParams, setSearchParams] = useSearchParams();

    const [enquiries, setEnquiries] = useState<OngoingServiceEnquiryItem[]>([]);
    const [categories, setCategories] = useState<ServiceCategoryItem[]>([]);
    const [savedAddresses, setSavedAddresses] = useState<CustomerSavedAddressItem[]>([]);
    const [eligibleProviders, setEligibleProviders] = useState<
        Awaited<ReturnType<typeof getOngoingEligibleProviders>>
    >([]);

    const [statusFilter, setStatusFilter] = useState<"ALL" | OngoingEnquiryStatus>("ALL");
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [showCreate, setShowCreate] = useState(searchParams.get("create") === "1");

    // Creation form state
    const [categoryId, setCategoryId] = useState("");
    const [subcategoryName, setSubcategoryName] = useState("");
    const [serviceName, setServiceName] = useState("");
    const [description, setDescription] = useState("");
    const [frequency, setFrequency] = useState<OngoingFrequency>("WEEKLY");
    const [durationType, setDurationType] = useState<OngoingDurationType>("INDEFINITE");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [preferredDays, setPreferredDays] = useState<string[]>(["Monday"]);
    const [preferredTimeWindow, setPreferredTimeWindow] = useState("10:00 - 12:00");
    const [expectedDurationMins, setExpectedDurationMins] = useState("60");
    const [selectedSavedAddrId, setSelectedSavedAddrId] = useState("");
    const [address, setAddress] = useState("");
    const [locality, setLocality] = useState("");
    const [city, setCity] = useState("");
    const [pinCode, setPinCode] = useState("");
    const [budgetMin, setBudgetMin] = useState("");
    const [budgetMax, setBudgetMax] = useState("");
    const [pricingBasis, setPricingBasis] = useState<OngoingPricingBasis>("PER_MONTH");
    const [dispatchMode, setDispatchMode] = useState<OngoingDispatchMode>("BROADCAST");
    const [invitedProviderId, setInvitedProviderId] = useState("");
    const [attachments, setAttachments] = useState<Array<{ file: File; previewUrl?: string }>>([]);
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Detail & comparison drawer state
    const [selectedEnquiryId, setSelectedEnquiryId] = useState<string | null>(null);
    const [detailData, setDetailData] = useState<{
        enquiry: OngoingServiceEnquiryItem;
        responses: ProviderEnquiryResponseItem[];
    } | null>(null);
    const [isDetailLoading, setIsDetailLoading] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
    const [cancelReason, setCancelReason] = useState("");
    const [isMutating, setIsMutating] = useState(false);

    // Proposal selection confirmation state
    const [proposalToSelect, setProposalToSelect] =
        useState<ProviderEnquiryResponseItem | null>(null);
    const [isSelectingProposal, setIsSelectingProposal] = useState(false);
    const [confirmedEngagement, setConfirmedEngagement] =
        useState<OngoingEngagementItem | null>(null);

    const loadAll = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const [list, cats, addrs] = await Promise.all([
                getCustomerOngoingEnquiries(),
                getServiceCategories().catch(() => []),
                getSavedAddresses().catch(() => []),
            ]);
            setEnquiries(list);
            setCategories(cats);
            setSavedAddresses(addrs);
            if (cats.length > 0 && !categoryId) {
                setCategoryId(cats[0].id);
                setServiceName(cats[0].name);
            }
        } catch (err) {
            setLoadError(
                err instanceof Error ? err.message : "Failed to load ongoing enquiries."
            );
        } finally {
            setIsLoading(false);
        }
    }, [categoryId]);

    const loadDetail = useCallback(async (enquiryId: string) => {
        setIsDetailLoading(true);
        setActionError(null);
        try {
            const detail = await getCustomerOngoingEnquiryDetail(enquiryId);
            setDetailData(detail);
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Failed to load enquiry details."
            );
        } finally {
            setIsDetailLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadAll();
    }, [loadAll]);

    const selectedCategory = useMemo(
        () => categories.find((c) => c.id === categoryId) || null,
        [categories, categoryId]
    );

    useEffect(() => {
        if (dispatchMode !== "DIRECT") return;
        let active = true;
        void getOngoingEligibleProviders({
            category: selectedCategory?.name,
        })
            .then((items) => {
                if (active) setEligibleProviders(items);
            })
            .catch(() => {
                if (active) setEligibleProviders([]);
            });
        return () => {
            active = false;
        };
    }, [dispatchMode, selectedCategory?.name]);

    useOngoingEnquirySocket({
        enabled: true,
        onEvent: (_evt, payload) => {
            void loadAll();
            if (
                selectedEnquiryId &&
                (!payload?.enquiryId || payload.enquiryId === selectedEnquiryId)
            ) {
                void loadDetail(selectedEnquiryId);
            }
        },
        onReconnect: () => {
            void loadAll();
            if (selectedEnquiryId) {
                void loadDetail(selectedEnquiryId);
            }
        },
    });

    const handleSavedAddressPick = (addrId: string) => {
        setSelectedSavedAddrId(addrId);
        const found = savedAddresses.find((a) => a.addressId === addrId);
        if (found) {
            setAddress(found.addressLine);
            setLocality(found.area);
            setCity(found.city || "");
            setPinCode(found.pinCode);
        }
    };

    const togglePreferredDay = (day: string) => {
        setPreferredDays((prev) =>
            prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
        );
    };

    const handleAttachmentsSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []);
        e.target.value = "";
        if (picked.length === 0) return;

        setFormError(null);
        const next = [...attachments];
        for (const file of picked) {
            if (next.length >= MAX_ATTACHMENTS) {
                setFormError(`You can attach up to ${MAX_ATTACHMENTS} files per enquiry.`);
                break;
            }
            if (!ALLOWED_ATTACHMENT_MIMES.has(file.type)) {
                setFormError(
                    `Unsupported file type for "${file.name}". Allowed: JPEG, PNG, WEBP, GIF, PDF, DOC, DOCX.`
                );
                continue;
            }
            if (file.size > MAX_ATTACHMENT_BYTES) {
                setFormError(`"${file.name}" exceeds the 5 MB file limit.`);
                continue;
            }
            const previewUrl =
                file.type.startsWith("image/") && typeof URL.createObjectURL === "function"
                    ? URL.createObjectURL(file)
                    : undefined;
            next.push({ file, previewUrl });
        }
        setAttachments(next);
    };

    const handleRemoveAttachment = (index: number) => {
        setAttachments((prev) => {
            const target = prev[index];
            if (target?.previewUrl && typeof URL.revokeObjectURL === "function") {
                URL.revokeObjectURL(target.previewUrl);
            }
            return prev.filter((_, i) => i !== index);
        });
    };

    const handleCreateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);

        const catName = selectedCategory?.name || serviceName;
        if (!catName || !serviceName.trim()) {
            setFormError("Please select a service category and service name.");
            return;
        }
        if (description.trim().length < 10) {
            setFormError("Please describe your ongoing requirements (at least 10 characters).");
            return;
        }
        if (!startDate) {
            setFormError("Please choose a preferred start date.");
            return;
        }
        if (durationType === "FIXED") {
            if (!endDate) {
                setFormError("End date is required for fixed-duration ongoing enquiries.");
                return;
            }
            if (endDate < startDate) {
                setFormError("End date cannot be earlier than the start date.");
                return;
            }
        }
        if (!address.trim() || !locality.trim() || !/^\d{6}$/.test(pinCode.trim())) {
            setFormError("Please provide address, locality, and a valid 6-digit PIN code.");
            return;
        }
        const minNum = budgetMin ? Number(budgetMin) : undefined;
        const maxNum = budgetMax ? Number(budgetMax) : undefined;
        if (minNum !== undefined && maxNum !== undefined && maxNum < minNum) {
            setFormError("Maximum budget cannot be lower than minimum budget.");
            return;
        }
        if (dispatchMode === "DIRECT" && !invitedProviderId) {
            setFormError("Please choose an eligible provider to invite directly.");
            return;
        }

        setIsSubmitting(true);
        setUploadProgress(attachments.length > 0 ? 0 : null);
        try {
            const res = await createOngoingEnquiry(
                {
                    categoryId: selectedCategory?.id || categoryId || "general",
                    categoryName: catName,
                    subcategoryName: subcategoryName.trim() || undefined,
                    serviceName: serviceName.trim(),
                    description: description.trim(),
                    location: {
                        address: address.trim(),
                        locality: locality.trim(),
                        city: city.trim() || undefined,
                        pinCode: pinCode.trim(),
                    },
                    frequency,
                    durationType,
                    startDate,
                    endDate: durationType === "FIXED" ? endDate : undefined,
                    preferredDays,
                    preferredTimeWindow: preferredTimeWindow.trim(),
                    expectedDurationPerVisitMinutes: expectedDurationMins
                        ? Number(expectedDurationMins)
                        : undefined,
                    budgetMin: minNum,
                    budgetMax: maxNum,
                    pricingBasis,
                    dispatchMode,
                    invitedProviderId: dispatchMode === "DIRECT" ? invitedProviderId : undefined,
                },
                attachments.map((a) => a.file),
                (pct) => setUploadProgress(pct)
            );
            context.showToast?.(
                `Ongoing enquiry ${res.enquiry.enquiryId} created (${res.invitedCount} provider(s) invited).`
            );
            setShowCreate(false);
            setSearchParams({});
            setDescription("");
            for (const a of attachments) {
                if (a.previewUrl && typeof URL.revokeObjectURL === "function") {
                    URL.revokeObjectURL(a.previewUrl);
                }
            }
            setAttachments([]);
            await loadAll();
            setSelectedEnquiryId(res.enquiry.enquiryId);
            await loadDetail(res.enquiry.enquiryId);
        } catch (err) {
            setFormError(
                err instanceof Error ? err.message : "Could not create ongoing enquiry."
            );
        } finally {
            setIsSubmitting(false);
            setUploadProgress(null);
        }
    };

    const handleExtend = async (enquiryId: string) => {
        setIsMutating(true);
        setActionError(null);
        try {
            const updated = await extendOngoingEnquiryDeadline(enquiryId, 7);
            context.showToast?.(
                `Deadline extended to ${formatDisplayDate(updated.expiresAt)}.`
            );
            await Promise.all([loadAll(), loadDetail(enquiryId)]);
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Failed to extend enquiry deadline."
            );
        } finally {
            setIsMutating(false);
        }
    };

    const handleCancel = async (enquiryId: string) => {
        if (cancelReason.trim().length < 3) {
            setActionError("Please enter a cancellation reason (at least 3 characters).");
            return;
        }
        setIsMutating(true);
        setActionError(null);
        try {
            await cancelOngoingEnquiry(enquiryId, cancelReason.trim());
            setCancelConfirmOpen(false);
            setCancelReason("");
            context.showToast?.(`Enquiry ${enquiryId} cancelled.`);
            await Promise.all([loadAll(), loadDetail(enquiryId)]);
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Failed to cancel enquiry."
            );
        } finally {
            setIsMutating(false);
        }
    };

    const handleRepost = async (enquiryId: string) => {
        setIsMutating(true);
        setActionError(null);
        try {
            const res = await repostOngoingEnquiry(enquiryId, {
                reason: "Reposted by customer",
            });
            context.showToast?.(
                `Reposted as ${res.enquiry.enquiryId} (${res.invitedCount} provider(s) invited).`
            );
            await loadAll();
            setSelectedEnquiryId(res.enquiry.enquiryId);
            await loadDetail(res.enquiry.enquiryId);
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Failed to repost enquiry."
            );
        } finally {
            setIsMutating(false);
        }
    };

    const handleConfirmSelectProposal = async () => {
        if (!detailData || !proposalToSelect || isSelectingProposal) return;
        setIsSelectingProposal(true);
        setActionError(null);
        try {
            const res = await selectOngoingProposal(
                detailData.enquiry.enquiryId,
                proposalToSelect._id
            );
            setConfirmedEngagement(res.engagement);
            setProposalToSelect(null);
            context.showToast?.(
                `Provider selected! Engagement ${res.engagement.engagementId} is now ACTIVE.`
            );
            await Promise.all([
                loadAll(),
                loadDetail(detailData.enquiry.enquiryId),
            ]);
        } catch (err) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : "Could not select proposal. The enquiry may have expired or already been claimed."
            );
            setProposalToSelect(null);
        } finally {
            setIsSelectingProposal(false);
        }
    };

    const filteredEnquiries = useMemo(() => {
        if (statusFilter === "ALL") return enquiries;
        return enquiries.filter((e) => e.status === statusFilter);
    }, [enquiries, statusFilter]);

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <PortalHeaderBanner>
                <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/15 px-3 py-1 text-xs font-semibold text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/30">
                        <Repeat className="h-3.5 w-3.5" />
                        Ongoing / Long-Term Services
                    </div>
                    <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Ongoing Enquiries
                    </h1>
                    <p className="mt-1 text-xs sm:text-sm text-[#6B675E] dark:text-[#94A3B8]">
                        Create recurring or indefinite service enquiries, compare provider proposals, and launch ongoing engagements.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <Link
                        to="/customer/ongoing-engagements"
                        className="inline-flex items-center gap-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#1C273A] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#243044] transition-colors"
                    >
                        <CheckCircle2 className="h-4 w-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                        My Ongoing Engagements
                    </Link>
                    <button
                        type="button"
                        onClick={() => setShowCreate((prev) => !prev)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white dark:text-[#0B111A] hover:bg-[#2E2C27] dark:hover:bg-[#E2B94B] transition-colors"
                    >
                        <Plus className="h-4 w-4 text-[#E0C797] dark:text-[#0B111A]" />
                        {showCreate ? "Hide Enquiry Form" : "New Ongoing Enquiry"}
                    </button>
                </div>
            </PortalHeaderBanner>

            {/* Creation Form */}
            {showCreate && (
                <form
                    onSubmit={handleCreateSubmit}
                    className="space-y-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-sm"
                >
                    <div className="flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                        <div>
                            <h2 className="text-lg font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Create Ongoing Service Enquiry
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Default proposal window is 7 days (configurable by Admin). No 60-second timer.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowCreate(false)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#6B675E] dark:text-[#94A3B8]"
                            aria-label="Close form"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {formError && (
                        <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-sm text-rose-700 dark:text-rose-300">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{formError}</span>
                        </div>
                    )}

                    {/* Service Details */}
                    <div className="grid gap-4 md:grid-cols-3">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Service Category *
                            </label>
                            <select
                                value={categoryId}
                                onChange={(e) => {
                                    const nextId = e.target.value;
                                    setCategoryId(nextId);
                                    const cat = categories.find((c) => c.id === nextId);
                                    if (cat) setServiceName(cat.name);
                                }}
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm text-[#1C1B18] dark:text-[#F8FAFC]"
                            >
                                {categories.length === 0 && (
                                    <option value="">Select category</option>
                                )}
                                {categories.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Subcategory (Optional)
                            </label>
                            <input
                                type="text"
                                value={subcategoryName}
                                onChange={(e) => setSubcategoryName(e.target.value)}
                                placeholder="e.g., Preventive Maintenance"
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Service Title *
                            </label>
                            <input
                                type="text"
                                value={serviceName}
                                onChange={(e) => setServiceName(e.target.value)}
                                placeholder="e.g., Weekly Office Electrical Checkup"
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                            Description of Requirements *
                        </label>
                        <textarea
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Describe scope, visit expectations, tools/materials, and site access..."
                            className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                        />
                    </div>

                    {/* Optional Attachments */}
                    <div className="space-y-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A]/60 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#1C1B18] dark:text-[#F8FAFC]">
                                Optional Attachments (Images & Documents, max {MAX_ATTACHMENTS})
                            </span>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-slate-50">
                                <Upload className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                Add Files
                                <input
                                    type="file"
                                    multiple
                                    accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx"
                                    onChange={handleAttachmentsSelected}
                                    className="hidden"
                                />
                            </label>
                        </div>
                        {attachments.length > 0 && (
                            <div className="flex flex-wrap gap-3 pt-1">
                                {attachments.map((item, idx) => (
                                    <div
                                        key={`${item.file.name}-${idx}`}
                                        className="flex items-center gap-2 rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-2 text-xs"
                                    >
                                        {item.previewUrl ? (
                                            <img
                                                src={item.previewUrl}
                                                alt={item.file.name}
                                                className="h-10 w-10 rounded object-cover"
                                            />
                                        ) : (
                                            <FileText className="h-6 w-6 text-[#9E7F46] dark:text-[#E2B94B]" />
                                        )}
                                        <div className="max-w-[140px] truncate font-medium text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {item.file.name}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveAttachment(idx)}
                                            className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                            aria-label={`Remove ${item.file.name}`}
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {uploadProgress !== null && (
                            <div className="space-y-1 pt-1">
                                <div className="flex justify-between text-[11px] font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    <span>Uploading attachments...</span>
                                    <span>{uploadProgress}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DEC9]">
                                    <div
                                        className="h-full bg-[#1C1B18] dark:bg-[#D4AF37] transition-all"
                                        style={{ width: `${uploadProgress}%` }}
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Frequency & Duration (Separate fields) */}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Frequency *
                            </label>
                            <select
                                aria-label="Frequency"
                                value={frequency}
                                onChange={(e) => setFrequency(e.target.value as OngoingFrequency)}
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                            >
                                <option value="DAILY">Daily</option>
                                <option value="WEEKLY">Weekly</option>
                                <option value="MONTHLY">Monthly</option>
                                <option value="CUSTOM">Custom</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Duration Type *
                            </label>
                            <select
                                aria-label="Duration Type"
                                value={durationType}
                                onChange={(e) => {
                                    const next = e.target.value as OngoingDurationType;
                                    setDurationType(next);
                                    if (next === "INDEFINITE") setEndDate("");
                                }}
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                            >
                                <option value="INDEFINITE">Indefinite (Ongoing)</option>
                                <option value="FIXED">Fixed Period</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Preferred Start Date *
                            </label>
                            <input
                                type="date"
                                aria-label="Preferred Start Date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                            />
                        </div>

                        {durationType === "FIXED" && (
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                    End Date *
                                </label>
                                <input
                                    type="date"
                                    aria-label="End Date"
                                    value={endDate}
                                    min={startDate || undefined}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                />
                            </div>
                        )}
                    </div>

                    {/* Preferred Working Days & Time */}
                    <div className="grid gap-4 md:grid-cols-3">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Preferred Working Days
                            </label>
                            <div className="mt-2 flex flex-wrap gap-2">
                                {WEEKDAYS.map((day) => {
                                    const active = preferredDays.includes(day);
                                    return (
                                        <button
                                            key={day}
                                            type="button"
                                            onClick={() => togglePreferredDay(day)}
                                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                                active
                                                    ? "border-[#1C1B18] dark:border-[#D4AF37] bg-[#1C1B18] dark:bg-[#D4AF37] text-white"
                                                    : "border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#1C273A] text-[#1C1B18] dark:text-[#F8FAFC]"
                                            }`}
                                        >
                                            {day.slice(0, 3)}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                    Time Window *
                                </label>
                                <input
                                    type="text"
                                    value={preferredTimeWindow}
                                    onChange={(e) => setPreferredTimeWindow(e.target.value)}
                                    placeholder="10:00 - 12:00"
                                    className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                    Mins / Visit
                                </label>
                                <input
                                    type="number"
                                    min={15}
                                    max={1440}
                                    value={expectedDurationMins}
                                    onChange={(e) => setExpectedDurationMins(e.target.value)}
                                    className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Location (Saved Address or Manual) */}
                    <div className="space-y-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A]/60 p-4">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#1C1B18] dark:text-[#F8FAFC]">
                                Service Location (No GPS required)
                            </span>
                            {savedAddresses.length > 0 && (
                                <select
                                    value={selectedSavedAddrId}
                                    onChange={(e) => handleSavedAddressPick(e.target.value)}
                                    className="rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-1.5 text-xs"
                                >
                                    <option value="">Load from saved address...</option>
                                    {savedAddresses.map((a) => (
                                        <option key={a.addressId} value={a.addressId}>
                                            {a.label}: {a.area} ({a.pinCode})
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>
                        <div className="grid gap-3 md:grid-cols-4">
                            <input
                                type="text"
                                placeholder="Full street address *"
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                className="md:col-span-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                            />
                            <input
                                type="text"
                                placeholder="Locality / Area *"
                                value={locality}
                                onChange={(e) => setLocality(e.target.value)}
                                className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="text"
                                    placeholder="City"
                                    value={city}
                                    onChange={(e) => setCity(e.target.value)}
                                    className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                                />
                                <input
                                    type="text"
                                    placeholder="PIN *"
                                    maxLength={6}
                                    value={pinCode}
                                    onChange={(e) => setPinCode(e.target.value)}
                                    className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Budget & Pricing Basis */}
                    <div className="grid gap-4 md:grid-cols-3">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Min Budget (₹, Optional)
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={budgetMin}
                                onChange={(e) => setBudgetMin(e.target.value)}
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Max Budget (₹, Optional)
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={budgetMax}
                                onChange={(e) => setBudgetMax(e.target.value)}
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                Preferred Pricing Basis
                            </label>
                            <select
                                value={pricingBasis}
                                onChange={(e) =>
                                    setPricingBasis(e.target.value as OngoingPricingBasis)
                                }
                                className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                            >
                                {Object.entries(PRICING_LABELS).map(([k, label]) => (
                                    <option key={k} value={k}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Provider Targeting */}
                    <div className="space-y-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] p-4">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#1C1B18] dark:text-[#F8FAFC]">
                            Provider Targeting Mode
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setDispatchMode("BROADCAST");
                                    setInvitedProviderId("");
                                }}
                                className={`rounded-xl border p-4 text-left transition ${
                                    dispatchMode === "BROADCAST"
                                        ? "border-[#0A1420] bg-[#FAF8F4] dark:bg-[#0B111A] ring-1 ring-[#0A1420]"
                                        : "border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29]"
                                }`}
                            >
                                <div className="flex items-center gap-2 font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    <Users className="h-4 w-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                                    Find Providers for Me (Broadcast)
                                </div>
                                <p className="mt-1 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    Sent simultaneously to all eligible opted-in providers in your area. Multiple providers can express interest and submit proposals for you to compare.
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setDispatchMode("DIRECT")}
                                className={`rounded-xl border p-4 text-left transition ${
                                    dispatchMode === "DIRECT"
                                        ? "border-[#0A1420] bg-[#FAF8F4] dark:bg-[#0B111A] ring-1 ring-[#0A1420]"
                                        : "border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29]"
                                }`}
                            >
                                <div className="flex items-center gap-2 font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    <ShieldCheck className="h-4 w-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                                    Invite a Specific Provider (Direct)
                                </div>
                                <p className="mt-1 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    Invite one verified provider who has opted in to ongoing service enquiries.
                                </p>
                            </button>
                        </div>

                        {dispatchMode === "DIRECT" && (
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                    Select Eligible Provider *
                                </label>
                                {eligibleProviders.length === 0 ? (
                                    <p className="mt-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                                        No verified providers in this category have opted in to ongoing enquiries yet. Try Broadcast mode or choose another category.
                                    </p>
                                ) : (
                                    <select
                                        aria-label="Select Eligible Provider"
                                        value={invitedProviderId}
                                        onChange={(e) => setInvitedProviderId(e.target.value)}
                                        className="mt-1.5 w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-2 text-sm"
                                    >
                                        <option value="">Choose a provider...</option>
                                        {eligibleProviders.map((prov) => (
                                            <option key={prov.id} value={prov.id}>
                                                {prov.fullName} — {prov.mainCategory} (★ {prov.averageRating}, {prov.yearsExperience} yrs)
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Pre-submission Summary */}
                    <div className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#131B29] p-4 text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                        <div className="font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E2B94B]">
                            Summary Before Submission
                        </div>
                        <p className="mt-1">
                            <strong>{serviceName || "Service"}</strong> • {frequency} •{" "}
                            {durationType === "FIXED"
                                ? `Fixed (${startDate || "TBD"} to ${endDate || "TBD"})`
                                : `Indefinite starting ${startDate || "TBD"}`}{" "}
                            • {locality || "Locality"}, {pinCode || "PIN"} •{" "}
                            <strong>
                                {dispatchMode === "BROADCAST"
                                    ? "Broadcast to eligible providers"
                                    : "Direct provider invitation"}
                            </strong>
                        </p>
                    </div>

                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={() => setShowCreate(false)}
                            className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-4 py-2 text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2E2C27] dark:hover:bg-[#E2B94B] disabled:opacity-60"
                        >
                            <Send className="h-4 w-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                            {isSubmitting ? "Submitting..." : "Submit Ongoing Enquiry"}
                        </button>
                    </div>
                </form>
            )}

            {/* Filter Tabs + Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    {STATUS_TABS.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => setStatusFilter(tab.value)}
                            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                                statusFilter === tab.value
                                    ? "border-[#1C1B18] dark:border-[#D4AF37] bg-[#1C1B18] dark:bg-[#D4AF37] text-white"
                                    : "border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#FAF8F4] dark:bg-[#0B111A]"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() => void loadAll()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#FAF8F4] dark:bg-[#0B111A]"
                >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                </button>
            </div>

            {loadError && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-700 dark:text-rose-300">
                    {loadError}
                </div>
            )}

            {/* Enquiry List & Detail Split */}
            <div className="grid gap-6 lg:grid-cols-12">
                <div className={selectedEnquiryId ? "lg:col-span-5 space-y-3" : "lg:col-span-12 space-y-3"}>
                    {isLoading ? (
                        <div className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-8 text-center text-sm text-[#8C877E] dark:text-[#94A3B8]">
                            Loading ongoing enquiries...
                        </div>
                    ) : filteredEnquiries.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] p-10 text-center">
                            <Repeat className="mx-auto h-10 w-10 text-[#9E7F46] dark:text-[#E2B94B]" />
                            <h3 className="mt-3 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                No ongoing enquiries found
                            </h3>
                            <p className="mt-1 text-sm text-[#8C877E] dark:text-[#94A3B8]">
                                Create a recurring or indefinite enquiry to invite verified providers and compare proposals.
                            </p>
                        </div>
                    ) : (
                        filteredEnquiries.map((item) => (
                            <div
                                key={item._id}
                                className={`cursor-pointer rounded-2xl border bg-white dark:bg-[#131B29] p-5 shadow-sm transition hover:border-[#C6A56B] ${
                                    selectedEnquiryId === item.enquiryId
                                        ? "border-[#0A1420] ring-1 ring-[#0A1420]"
                                        : "border-[#EAE6DC] dark:border-[#1E293B]"
                                }`}
                                onClick={() => {
                                    setSelectedEnquiryId(item.enquiryId);
                                    setConfirmedEngagement(null);
                                    void loadDetail(item.enquiryId);
                                }}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="rounded-md bg-[#1C1B18] dark:bg-[#D4AF37] px-2 py-0.5 text-xs font-bold text-[#E0C797]">
                                                {item.enquiryId}
                                            </span>
                                            {item.repostedFromEnquiryObjectId && (
                                                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300 border border-amber-200">
                                                    Reposted
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="mt-2 text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {item.serviceName}
                                        </h3>
                                    </div>
                                    <span
                                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${getStatusBadgeClass(
                                            item.status
                                        )}`}
                                    >
                                        {item.status.replace(/_/g, " ")}
                                    </span>
                                </div>

                                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    <span className="inline-flex items-center gap-1">
                                        <Repeat className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                        {item.frequency} • {item.durationType}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <MapPin className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                        {item.location.locality}, {item.location.pinCode}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <Calendar className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                        Created {formatDisplayDate(item.createdAt)}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                        Expires {formatDisplayDate(item.expiresAt)}
                                    </span>
                                </div>

                                <div className="mt-3 flex items-center justify-between border-t border-[#EAE6DC] dark:border-[#1E293B] pt-3 text-xs">
                                    <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {item.responseSummary?.proposalCount ?? 0} proposal(s) received
                                    </span>
                                    <span className="font-semibold text-[#9E7F46] dark:text-[#E2B94B]">
                                        View Proposals →
                                    </span>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Enquiry Detail & Proposal Comparison */}
                {selectedEnquiryId && (
                    <div className="lg:col-span-7 space-y-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-sm">
                        <div className="flex items-start justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    Enquiry Details & Proposals ({selectedEnquiryId})
                                </h2>
                                {detailData && (
                                    <p className="text-xs text-[#8C877E] dark:text-[#94A3B8]">
                                        {detailData.enquiry.serviceName} • Expires{" "}
                                        {formatDisplayDate(detailData.enquiry.expiresAt)} • Extensions used:{" "}
                                        {detailData.enquiry.extensionCount}
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedEnquiryId(null);
                                    setDetailData(null);
                                }}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {actionError && (
                            <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
                                {actionError}
                            </div>
                        )}

                        {confirmedEngagement && (
                            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-sm text-emerald-900">
                                <div className="font-bold">
                                    Engagement Confirmed: {confirmedEngagement.engagementId}
                                </div>
                                <p className="mt-1 text-xs">
                                    Agreed rate: ₹{confirmedEngagement.agreedPrice} (
                                    {PRICING_LABELS[confirmedEngagement.pricingBasis]}). Manage active recurring terms on{" "}
                                    <Link
                                        to="/customer/ongoing-engagements"
                                        className="font-bold underline"
                                    >
                                        My Ongoing Engagements
                                    </Link>
                                    .
                                </p>
                            </div>
                        )}

                        {isDetailLoading || !detailData ? (
                            <div className="py-8 text-center text-sm text-[#8C877E] dark:text-[#94A3B8]">
                                Loading enquiry details...
                            </div>
                        ) : (
                            <>
                                {/* Requirements Summary & Controls */}
                                <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] p-4 text-xs space-y-2">
                                    <p className="text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {detailData.enquiry.description}
                                    </p>
                                    {detailData.enquiry.attachments &&
                                        detailData.enquiry.attachments.length > 0 && (
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {detailData.enquiry.attachments.map((att, idx) => (
                                                    <button
                                                        key={`${att.publicId}-${idx}`}
                                                        type="button"
                                                        onClick={async () => {
                                                            try {
                                                                const res =
                                                                    await getOngoingEnquiryAttachmentUrl(
                                                                        detailData.enquiry.enquiryId,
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
                                                                        : "Failed to open attachment."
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
                                        )}
                                    <div className="flex flex-wrap gap-3 text-[#6B675E] dark:text-[#94A3B8]">
                                        <span>
                                            <strong>Frequency:</strong> {detailData.enquiry.frequency}
                                        </span>
                                        <span>
                                            <strong>Duration:</strong> {detailData.enquiry.durationType}
                                        </span>
                                        <span>
                                            <strong>Start:</strong> {detailData.enquiry.startDate}
                                        </span>
                                        {detailData.enquiry.endDate && (
                                            <span>
                                                <strong>End:</strong> {detailData.enquiry.endDate}
                                            </span>
                                        )}
                                        <span>
                                            <strong>Schedule:</strong> {detailData.enquiry.preferredTimeWindow}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap gap-2 pt-2">
                                        {["OPEN", "RESPONSES_RECEIVED"].includes(
                                            detailData.enquiry.status
                                        ) && (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled={isMutating}
                                                    onClick={() =>
                                                        void handleExtend(detailData.enquiry.enquiryId)
                                                    }
                                                    className="rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-slate-50"
                                                >
                                                    Extend Deadline (+7 Days)
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isMutating}
                                                    onClick={() => setCancelConfirmOpen(true)}
                                                    className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                                                >
                                                    Cancel Enquiry
                                                </button>
                                            </>
                                        )}
                                        {["EXPIRED", "CANCELLED"].includes(
                                            detailData.enquiry.status
                                        ) && (
                                            <button
                                                type="button"
                                                disabled={isMutating}
                                                onClick={() =>
                                                    void handleRepost(detailData.enquiry.enquiryId)
                                                }
                                                className="rounded-lg bg-[#1C1B18] dark:bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-white"
                                            >
                                                Repost Enquiry
                                            </button>
                                        )}
                                    </div>

                                    {cancelConfirmOpen && (
                                        <div className="mt-3 space-y-2 rounded-lg border border-rose-200 bg-white dark:bg-[#131B29] p-3">
                                            <input
                                                type="text"
                                                placeholder="Reason for cancelling enquiry *"
                                                value={cancelReason}
                                                onChange={(e) => setCancelReason(e.target.value)}
                                                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                            />
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    disabled={isMutating}
                                                    onClick={() =>
                                                        void handleCancel(detailData.enquiry.enquiryId)
                                                    }
                                                    className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white"
                                                >
                                                    Confirm Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setCancelConfirmOpen(false)}
                                                    className="rounded-lg border px-3 py-1 text-xs"
                                                >
                                                    Keep Open
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Provider Responses & Proposal Comparison */}
                                <div className="space-y-3">
                                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Provider Responses ({detailData.responses.length})
                                    </h3>

                                    {detailData.responses.length === 0 ? (
                                        <p className="text-xs text-[#8C877E] dark:text-[#94A3B8]">
                                            No provider invitations or proposals recorded yet.
                                        </p>
                                    ) : (
                                        detailData.responses.map((resp) => {
                                            const prov =
                                                typeof resp.providerId === "object"
                                                    ? resp.providerId
                                                    : null;
                                            const canSelect =
                                                resp.status === "PROPOSAL_SUBMITTED" &&
                                                ["OPEN", "RESPONSES_RECEIVED"].includes(
                                                    detailData.enquiry.status
                                                );

                                            return (
                                                <div
                                                    key={resp._id}
                                                    className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] p-4 space-y-2"
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex items-center gap-3">
                                                            {prov?.profilePhoto?.secureUrl ? (
                                                                <img
                                                                    src={prov.profilePhoto.secureUrl}
                                                                    alt={prov.fullName}
                                                                    className="h-10 w-10 rounded-full object-cover border border-[#EAE6DC] dark:border-[#1E293B]"
                                                                />
                                                            ) : (
                                                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1C1B18] dark:bg-[#D4AF37] text-xs font-bold text-[#E0C797]">
                                                                    {(prov?.fullName || "PR").slice(0, 2).toUpperCase()}
                                                                </div>
                                                            )}
                                                            <div>
                                                                <div className="flex items-center gap-1.5 font-bold text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                                                    {prov?.fullName || "Provider"}
                                                                    {prov?.providerProfile?.kycStatus === "verified" && (
                                                                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                                                                    )}
                                                                </div>
                                                                <div className="flex items-center gap-2 text-xs text-[#8C877E] dark:text-[#94A3B8]">
                                                                    <span>
                                                                        {prov?.providerProfile?.mainCategory || "Service Provider"}
                                                                    </span>
                                                                    {typeof prov?.providerProfile?.averageRating === "number" && (
                                                                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                                                                            <Star className="h-3 w-3 fill-amber-400" />
                                                                            {prov.providerProfile.averageRating}
                                                                        </span>
                                                                    )}
                                                                    {typeof prov?.providerProfile?.yearsExperience === "number" && (
                                                                        <span>
                                                                            • {prov.providerProfile.yearsExperience} yrs exp
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <span
                                                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getStatusBadgeClass(
                                                                resp.status
                                                            )}`}
                                                        >
                                                            {resp.status.replace(/_/g, " ")}
                                                        </span>
                                                    </div>

                                                    {resp.status === "PROPOSAL_SUBMITTED" ||
                                                    resp.status === "SELECTED" ? (
                                                        <div className="rounded-lg bg-[#FAF8F4] dark:bg-[#0B111A] p-3 text-xs space-y-1.5">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <span className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                                    ₹{resp.proposedRate}{" "}
                                                                    <span className="text-xs font-normal text-[#6B675E] dark:text-[#94A3B8]">
                                                                        (
                                                                        {resp.pricingBasis
                                                                            ? PRICING_LABELS[resp.pricingBasis]
                                                                            : ""}
                                                                        )
                                                                    </span>
                                                                </span>
                                                                <span className="text-[#6B675E] dark:text-[#94A3B8]">
                                                                    Start: <strong>{resp.proposedStartDate}</strong>
                                                                </span>
                                                            </div>
                                                            {resp.proposedSchedule && (
                                                                <p>
                                                                    <strong>Schedule:</strong> {resp.proposedSchedule}
                                                                </p>
                                                            )}
                                                            {resp.proposedAvailability && (
                                                                <p>
                                                                    <strong>Availability:</strong>{" "}
                                                                    {resp.proposedAvailability}
                                                                </p>
                                                            )}
                                                            {resp.durationCommitment && (
                                                                <p>
                                                                    <strong>Commitment:</strong>{" "}
                                                                    {resp.durationCommitment}
                                                                </p>
                                                            )}
                                                            {resp.termsAndConditions && (
                                                                <p>
                                                                    <strong>Terms:</strong> {resp.termsAndConditions}
                                                                </p>
                                                            )}
                                                            {resp.message && (
                                                                <p className="italic text-[#6B675E] dark:text-[#94A3B8]">
                                                                    "{resp.message}"
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        resp.message && (
                                                            <p className="text-xs italic text-[#6B675E] dark:text-[#94A3B8]">
                                                                "{resp.message}"
                                                            </p>
                                                        )
                                                    )}

                                                    {canSelect && (
                                                        <div className="flex justify-end pt-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => setProposalToSelect(resp)}
                                                                className="rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E2C27] dark:hover:bg-[#E2B94B]"
                                                            >
                                                                Select Provider
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Selection Confirmation Modal */}
            {proposalToSelect && detailData && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] p-6 shadow-xl space-y-4">
                        <div className="flex items-start justify-between">
                            <h3 className="text-lg font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Confirm Provider Selection
                            </h3>
                            <button
                                type="button"
                                onClick={() => setProposalToSelect(null)}
                                className="text-slate-400 hover:text-[#6B675E] dark:text-[#94A3B8]"
                            >
                                <XCircle className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] p-4 text-xs space-y-1.5">
                            <p>
                                <strong>Provider:</strong>{" "}
                                {typeof proposalToSelect.providerId === "object"
                                    ? proposalToSelect.providerId.fullName
                                    : "Selected Provider"}
                            </p>
                            <p>
                                <strong>Agreed Rate:</strong> ₹{proposalToSelect.proposedRate} (
                                {proposalToSelect.pricingBasis
                                    ? PRICING_LABELS[proposalToSelect.pricingBasis]
                                    : ""}
                                )
                            </p>
                            <p>
                                <strong>Schedule:</strong> {proposalToSelect.proposedSchedule}
                            </p>
                            <p>
                                <strong>Terms:</strong> {proposalToSelect.termsAndConditions}
                            </p>
                        </div>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Selecting this proposal will create an active Ongoing Engagement and automatically close all competing proposals for{" "}
                            <strong>{detailData.enquiry.enquiryId}</strong>.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={isSelectingProposal}
                                onClick={() => setProposalToSelect(null)}
                                className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] px-4 py-2 text-xs font-semibold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isSelectingProposal}
                                onClick={() => void handleConfirmSelectProposal()}
                                className="rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                            >
                                {isSelectingProposal ? "Confirming..." : "Confirm & Create Engagement"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
