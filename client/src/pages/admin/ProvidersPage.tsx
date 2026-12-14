import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import {
    fetchRegistrations,
    fetchRegistrationStats,
    approveRegistration,
    rejectRegistration,
    type RegistrationItem,
    type RegistrationStatsResponse,
} from "../../features/admin/adminRegistrationApi";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import { ConfirmationModal } from "../../components/admin/ConfirmationModal";

type TabKey = "ALL" | "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";

export const ProvidersPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [isLoading, setIsLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [providers, setProviders] = useState<RegistrationItem[]>([]);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [loadError, setLoadError] = useState<string | null>(null);
    const [stats, setStats] = useState<RegistrationStatsResponse["provider"]>({
        total: 0,
        pending: 0,
        under_review: 0,
        approved: 0,
        rejected: 0,
        kycPending: 0,
        kycUnderReview: 0,
        kycVerified: 0,
        kycRejected: 0,
    });

    const [activeTab, setActiveTab] = useState<TabKey>("ALL");
    const [selectedProvider, setSelectedProvider] =
        useState<RegistrationItem | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [rejectionReason, setRejectionReason] = useState("");

    const requestIdRef = useRef(0);

    useEffect(() => {
        const timer = window.setTimeout(
            () => setDebouncedSearch(searchQuery.trim()),
            300
        );
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    const loadData = useCallback(async () => {
        const requestId = ++requestIdRef.current;
        setIsLoading(true);
        setLoadError(null);
        try {
            const statusParam =
                activeTab === "ALL"
                    ? "all"
                    : (activeTab.toLowerCase() as
                          "pending" | "under_review" | "approved" | "rejected");

            const [regResult, statsResult] = await Promise.allSettled([
                fetchRegistrations({
                    role: "provider",
                    status: statusParam,
                    search: debouncedSearch || undefined,
                    page,
                    limit: pageSize,
                }),
                fetchRegistrationStats(),
            ]);

            if (regResult.status === "fulfilled") {
                if (requestId === requestIdRef.current) {
                    setProviders(regResult.value.items);
                    setTotalRecords(regResult.value.pagination.totalCount);
                }
            } else {
                const message =
                    regResult.reason instanceof Error
                        ? regResult.reason.message
                        : "Failed to load providers from server.";
                if (requestId === requestIdRef.current) setLoadError(message);
                showToast(message, "error");
            }

            if (
                statsResult.status === "fulfilled" &&
                statsResult.value?.provider
            ) {
                setStats(statsResult.value.provider);
            }
        } finally {
            if (requestId === requestIdRef.current) setIsLoading(false);
        }
    }, [activeTab, debouncedSearch, page, pageSize]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const columns = [
        { key: "id", label: "Provider ID", isMono: true },
        { key: "fullName", label: "Organization / Provider" },
        { key: "trade", label: "Services Offered" },
        { key: "locationDisplay", label: "Base Location" },
        { key: "experience", label: "Experience" },
        { key: "kycBadge", label: "KYC Status" },
        { key: "approvalBadge", label: "Approval Status" },
        { key: "dispatchStatus", label: "Live Dispatch" },
    ];

    const tableRows = providers.map((p) => {
        const kycStatus = p.providerProfile?.kycStatus || "not_submitted";
        const isLive = Boolean(
            p.providerProfile?.isAvailable &&
            p.approvalStatus === "approved" &&
            kycStatus === "verified"
        );
        const servicesOffered = [
            p.providerProfile?.mainCategory,
            ...(p.providerProfile?.additionalCategories || []),
        ]
            .filter(Boolean)
            .join(", ");

        return {
            ...p,
            id: p.id.slice(-8).toUpperCase(),
            trade: servicesOffered || "General",
            experience: p.providerProfile?.yearsExperience
                ? `${p.providerProfile.yearsExperience} yrs`
                : "Fresher",
            kycBadge: kycStatus.toUpperCase(),
            approvalBadge: p.approvalStatus.toUpperCase(),
            dispatchStatus: isLive ? "ONLINE" : "OFFLINE",
            status: p.approvalStatus.toUpperCase(),
            rawProvider: p,
        };
    });

    const handleInspect = (row: Record<string, any>) => {
        const item = row.rawProvider as RegistrationItem;
        setSelectedProvider(item);
        setIsDrawerOpen(true);
    };

    const handleOpenApproveModal = () => {
        setIsDrawerOpen(false);
        setIsApproveModalOpen(true);
    };

    const handleConfirmApprove = async () => {
        if (!selectedProvider) return;
        setActionLoading(true);
        try {
            const result = await approveRegistration(selectedProvider.id);
            setIsApproveModalOpen(false);

            const kycVerified =
                selectedProvider.providerProfile?.kycStatus === "verified";
            const dispatchNote = kycVerified
                ? " Account is active for live client dispatches."
                : " Note: Dispatch will remain offline until KYC is verified in the KYC ledger.";

            showToast(
                `Provider registration approved for ${selectedProvider.fullName}.${dispatchNote}${
                    result.emailSent ? " Email delivered." : " Email queued."
                }`,
                "success"
            );
            await loadData();
        } catch (error) {
            showToast(
                error instanceof Error
                    ? error.message
                    : "Failed to approve provider.",
                "error"
            );
        } finally {
            setActionLoading(false);
        }
    };

    const handleOpenRejectModal = () => {
        setIsDrawerOpen(false);
        setRejectionReason("");
        setIsRejectModalOpen(true);
    };

    const handleConfirmReject = async () => {
        if (!selectedProvider) return;
        if (rejectionReason.trim().length < 5) {
            showToast(
                "Please provide a rejection reason (minimum 5 characters).",
                "error"
            );
            return;
        }

        setActionLoading(true);
        try {
            const result = await rejectRegistration(
                selectedProvider.id,
                rejectionReason.trim()
            );
            setIsRejectModalOpen(false);
            showToast(
                `Registration rejected for ${selectedProvider.fullName}.${
                    result.emailSent
                        ? " Rejection update email sent."
                        : " Email queued."
                }`,
                "info"
            );
            await loadData();
        } catch (error) {
            showToast(
                error instanceof Error
                    ? error.message
                    : "Failed to reject provider.",
                "error"
            );
        } finally {
            setActionLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Service Provider Directory &amp; Onboarding
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Verified artisans, trade classifications, KYC state, and
                        dispatch authorization
                    </p>
                </div>
            </AdminHeaderBanner>

            {/* Provider Real Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Enrolled Providers"
                    value={stats.total.toLocaleString()}
                    change="MongoDB record count"
                    isPositive={true}
                    icon="HardHat"
                    subtext="All registered trades"
                />
                <StatCard
                    title="Pending Approval"
                    value={stats.pending.toLocaleString()}
                    change={
                        stats.pending > 0 ? "Requires review" : "Queue clear"
                    }
                    isPositive={stats.pending === 0}
                    icon="Radio"
                    subtext="Awaiting admin check"
                />
                <StatCard
                    title="KYC Pending / Review"
                    value={(
                        stats.kycPending + stats.kycUnderReview
                    ).toLocaleString()}
                    change="Identity records"
                    isPositive={false}
                    icon="ShieldCheck"
                    subtext="Awaiting KYC desk"
                />
                <StatCard
                    title="Fully Verified (KYC)"
                    value={stats.kycVerified.toLocaleString()}
                    change="Trade certified"
                    isPositive={true}
                    icon="Star"
                    subtext="KYC approved talent"
                />
            </div>

            {/* Status Filter Tabs */}
            <div className="flex items-center gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-2.5 overflow-x-auto">
                {(
                    [
                        {
                            key: "ALL",
                            label: "All Providers",
                            count: stats.total,
                        },
                        {
                            key: "PENDING",
                            label: "Pending",
                            count: stats.pending,
                        },
                        {
                            key: "UNDER_REVIEW",
                            label: "Under Review",
                            count: stats.under_review,
                        },
                        {
                            key: "APPROVED",
                            label: "Approved",
                            count: stats.approved,
                        },
                        {
                            key: "REJECTED",
                            label: "Rejected",
                            count: stats.rejected,
                        },
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => {
                            setActiveTab(tab.key);
                            setPage(1);
                        }}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                            activeTab === tab.key
                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A]"
                                : "text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                        }`}
                    >
                        <span>{tab.label}</span>
                        <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                                activeTab === tab.key
                                    ? "bg-white/20 text-white dark:bg-[#131B29]/15 dark:text-[#0B111A] tabular-nums"
                                    : "bg-[#EAE6DC] dark:bg-[#2C2A25] text-[#6B675E] dark:text-[#94A3B8] tabular-nums"
                            }`}
                        >
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* Provider Data Table */}
            <DataTable
                title="Enrolled Service Providers Directory"
                subtitle={`Live MongoDB provider directory (${activeTab.toLowerCase()} status)`}
                columns={columns}
                rows={tableRows}
                getRowId={(row) => String(row.rawProvider.id)}
                loading={isLoading}
                error={loadError}
                onRetry={loadData}
                serverPagination={{
                    page,
                    pageSize,
                    totalRecords,
                    searchQuery,
                    onPageChange: setPage,
                    onPageSizeChange: (size) => {
                        setPageSize(size);
                        setPage(1);
                    },
                    onSearchChange: (query) => {
                        setSearchQuery(query);
                        setPage(1);
                    },
                }}
                onInspect={handleInspect}
                onExport={() => {
                    const csv = [
                        [
                            "Provider ID",
                            "Full Name",
                            "Primary Trade",
                            "Mobile",
                            "Location",
                            "KYC Status",
                            "Approval Status",
                            "Live Dispatch",
                        ].join(","),
                        ...providers.map((p) =>
                            [
                                p.id,
                                `"${p.fullName}"`,
                                `"${p.providerProfile?.mainCategory || "General"}"`,
                                p.mobile,
                                `"${p.locationDisplay}"`,
                                p.providerProfile?.kycStatus || "not_submitted",
                                p.approvalStatus,
                                p.providerProfile?.isAvailable
                                    ? "ONLINE"
                                    : "OFFLINE",
                            ].join(",")
                        ),
                    ].join("\n");
                    const blob = new Blob([csv], {
                        type: "text/csv;charset=utf-8;",
                    });
                    const link = document.createElement("a");
                    link.href = URL.createObjectURL(blob);
                    link.setAttribute(
                        "download",
                        `nexora_providers_${activeTab.toLowerCase()}.csv`
                    );
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    showToast("Exported provider ledger to CSV.", "info");
                }}
                actionLabel="Review Details"
            />

            {/* Detail Drawer */}
            {selectedProvider && (
                <DetailDrawer
                    isOpen={isDrawerOpen}
                    title="Provider Organization Details"
                    subtitle={`Organization credentials and verification status for ${selectedProvider.providerProfile?.organizationName || selectedProvider.fullName}`}
                    data={{
                        id: selectedProvider.id,
                        organizationName:
                            selectedProvider.providerProfile?.organizationName ||
                            selectedProvider.fullName,
                        authorizedContactPerson:
                            selectedProvider.providerProfile
                                ?.authorizedContactPerson || "Not specified",
                        fullName: selectedProvider.fullName,
                        email: selectedProvider.email,
                        mobile: selectedProvider.mobile,
                        role: "provider",
                        servicesOffered:
                            [
                                selectedProvider.providerProfile?.mainCategory,
                                ...(selectedProvider.providerProfile
                                    ?.additionalCategories || []),
                            ]
                                .filter(Boolean)
                                .join(", ") || "General",
                        additionalSkills:
                            selectedProvider.providerProfile?.skillCapabilities?.length
                                ? selectedProvider.providerProfile.skillCapabilities
                                      .map(
                                          (c) =>
                                              `${c.skill} (${c.verificationStatus})`
                                      )
                                      .join(", ")
                                : selectedProvider.providerProfile?.skills?.join(
                                      ", "
                                  ) || "None",
                        capabilitiesUpdatedAt:
                            selectedProvider.providerProfile?.capabilitiesUpdatedAt
                                ? new Date(
                                      selectedProvider.providerProfile.capabilitiesUpdatedAt
                                  ).toLocaleString()
                                : "At registration",
                        yearsExperience: selectedProvider.providerProfile
                            ?.yearsExperience
                            ? `${selectedProvider.providerProfile.yearsExperience} Years`
                            : "Not specified",
                        serviceArea:
                            selectedProvider.providerProfile?.serviceArea ||
                            "Municipal Area",
                        coverageRadius: selectedProvider.providerProfile
                            ?.travelRadiusKm
                            ? `${selectedProvider.providerProfile.travelRadiusKm} km`
                            : "Default",
                        workingLocation:
                            selectedProvider.providerProfile?.workingAddress ||
                            selectedProvider.locationDisplay,
                        expectedDailyRate: selectedProvider.providerProfile
                            ?.expectedCharges
                            ? `₹${selectedProvider.providerProfile.expectedCharges}`
                            : "Flexible",
                        location: selectedProvider.locationDisplay,
                        kycStatus:
                            selectedProvider.providerProfile?.kycStatus ||
                            "not_submitted",
                        identityDocumentType:
                            selectedProvider.providerProfile
                                ?.identityDocumentType || "Aadhaar Card",
                        approvalStatus: selectedProvider.approvalStatus,
                        rejectionReason:
                            selectedProvider.rejectionReason || "None",
                        liveDispatchEligibility:
                            selectedProvider.approvalStatus === "approved" &&
                            selectedProvider.providerProfile?.kycStatus ===
                                "verified"
                                ? "ACTIVE FOR CLIENT BOOKINGS"
                                : "BLOCKED (PENDING KYC / APPROVAL)",
                    }}
                    type="provider"
                    onClose={() => setIsDrawerOpen(false)}
                    primaryActionLabel={
                        selectedProvider.approvalStatus === "approved"
                            ? "Approved"
                            : "Approve Provider"
                    }
                    onPrimaryAction={
                        selectedProvider.approvalStatus !== "approved"
                            ? handleOpenApproveModal
                            : undefined
                    }
                    secondaryActionLabel={
                        selectedProvider.approvalStatus === "rejected"
                            ? "Rejected"
                            : "Reject Provider"
                    }
                    onSecondaryAction={
                        selectedProvider.approvalStatus !== "rejected"
                            ? handleOpenRejectModal
                            : undefined
                    }
                />
            )}

            {/* Approve Confirmation Modal */}
            <ConfirmationModal
                isOpen={isApproveModalOpen}
                title={`Approve Provider: ${selectedProvider?.fullName}`}
                message={`Are you sure you want to approve this provider account? Note: Providers will only become active for live customer bookings and dispatch if their identity documents are also verified in the KYC module.`}
                confirmText={actionLoading ? "Approving…" : "Confirm Approval"}
                confirmType="primary"
                confirmDisabled={actionLoading}
                onConfirm={handleConfirmApprove}
                onClose={() => setIsApproveModalOpen(false)}
            />

            {/* Reject Confirmation Modal with Reason Input */}
            <ConfirmationModal
                isOpen={isRejectModalOpen}
                title={`Reject Provider: ${selectedProvider?.fullName}`}
                message={`Please specify an administrative rejection reason. This reason will be safely communicated in the notification email sent to ${selectedProvider?.email}.`}
                confirmText={actionLoading ? "Rejecting…" : "Confirm Rejection"}
                confirmType="danger"
                confirmDisabled={
                    actionLoading || rejectionReason.trim().length < 5
                }
                onConfirm={handleConfirmReject}
                onClose={() => setIsRejectModalOpen(false)}
            >
                <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1B18] dark:text-[#F8FAFC]">
                        Rejection Reason <span className="text-red-500">*</span>
                    </label>
                    <textarea
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g. Ineligible trade credentials or unreadable government identification."
                        rows={3}
                        className="w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] p-2.5 text-xs text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-none"
                    />
                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                        Minimum 5 characters. Stored securely and dispatched via
                        operational email.
                    </p>
                </div>
            </ConfirmationModal>
        </div>
    );
};

export default ProvidersPage;
