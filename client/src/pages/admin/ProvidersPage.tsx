import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext } from "react-router-dom";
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
import { LoaderCircle } from "lucide-react";

type TabKey = "ALL" | "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";

export const ProvidersPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [isLoading, setIsLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [providers, setProviders] = useState<RegistrationItem[]>([]);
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
    const [selectedProvider, setSelectedProvider] = useState<RegistrationItem | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [rejectionReason, setRejectionReason] = useState("");

    const isFetchingRef = useRef(false);

    const loadData = useCallback(async () => {
        if (isFetchingRef.current) return;
        isFetchingRef.current = true;
        setIsLoading(true);
        try {
            const statusParam =
                activeTab === "ALL"
                    ? "all"
                    : (activeTab.toLowerCase() as
                          | "pending"
                          | "under_review"
                          | "approved"
                          | "rejected");

            const [regResult, statsResult] = await Promise.allSettled([
                fetchRegistrations({
                    role: "provider",
                    status: statusParam,
                    limit: 100,
                }),
                fetchRegistrationStats(),
            ]);

            if (regResult.status === "fulfilled") {
                setProviders(regResult.value.items);
            } else {
                showToast(
                    regResult.reason instanceof Error
                        ? regResult.reason.message
                        : "Failed to load providers from server.",
                    "error"
                );
            }

            if (statsResult.status === "fulfilled" && statsResult.value?.provider) {
                setStats(statsResult.value.provider);
            }
        } finally {
            setIsLoading(false);
            isFetchingRef.current = false;
        }
    }, [activeTab]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const columns = [
        { key: "id", label: "Provider ID", isMono: true },
        { key: "fullName", label: "Technician / Artisan" },
        { key: "trade", label: "Primary Trade" },
        { key: "locationDisplay", label: "Base Location" },
        { key: "experience", label: "Experience" },
        { key: "kycBadge", label: "KYC Status" },
        { key: "approvalBadge", label: "Approval Status" },
        { key: "dispatchStatus", label: "Live Dispatch" },
    ];

    const tableRows = providers.map((p) => {
        const kycStatus = p.providerProfile?.kycStatus || "not_submitted";
        const isLive = Boolean(p.providerProfile?.isAvailable && p.approvalStatus === "approved" && kycStatus === "verified");

        return {
            ...p,
            id: p.id.slice(-8).toUpperCase(),
            trade: p.providerProfile?.mainCategory || "General",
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

            const kycVerified = selectedProvider.providerProfile?.kycStatus === "verified";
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
                error instanceof Error ? error.message : "Failed to approve provider.",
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
            showToast("Please provide a rejection reason (minimum 5 characters).", "error");
            return;
        }

        setActionLoading(true);
        try {
            const result = await rejectRegistration(selectedProvider.id, rejectionReason.trim());
            setIsRejectModalOpen(false);
            showToast(
                `Registration rejected for ${selectedProvider.fullName}.${
                    result.emailSent ? " Rejection update email sent." : " Email queued."
                }`,
                "info"
            );
            await loadData();
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : "Failed to reject provider.",
                "error"
            );
        } finally {
            setActionLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div>
                <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                    Service Provider Directory &amp; Onboarding
                </h1>
                <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                    Verified artisans, trade classifications, KYC state, and dispatch authorization
                </p>
            </div>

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
                    change={stats.pending > 0 ? "Requires review" : "Queue clear"}
                    isPositive={stats.pending === 0}
                    icon="Radio"
                    subtext="Awaiting admin check"
                />
                <StatCard
                    title="KYC Pending / Review"
                    value={(stats.kycPending + stats.kycUnderReview).toLocaleString()}
                    change="Identity dossiers"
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
            <div className="flex items-center gap-2 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-2 overflow-x-auto">
                {(
                    [
                        { key: "ALL", label: "All Providers", count: stats.total },
                        { key: "PENDING", label: "Pending", count: stats.pending },
                        { key: "UNDER_REVIEW", label: "Under Review", count: stats.under_review },
                        { key: "APPROVED", label: "Approved", count: stats.approved },
                        { key: "REJECTED", label: "Rejected", count: stats.rejected },
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            activeTab === tab.key
                                ? "bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30]"
                                : "text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43]"
                        }`}
                    >
                        <span>{tab.label}</span>
                        <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                                activeTab === tab.key
                                    ? "bg-white/20 text-white dark:bg-[#101F30]/20 dark:text-[#101F30]"
                                    : "bg-[#E9E5DD] dark:bg-[#1E344F] text-[#576561] dark:text-[#B3C1BD]"
                            }`}
                        >
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* Provider Data Table */}
            {isLoading ? (
                <div className="grid h-64 place-items-center rounded-2xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30]">
                    <div className="flex flex-col items-center gap-3">
                        <LoaderCircle className="size-8 text-[#C6A56B] animate-spin" />
                        <span className="text-xs font-semibold tracking-wide text-[#576561] dark:text-[#B3C1BD]">
                            Loading live provider records…
                        </span>
                    </div>
                </div>
            ) : (
                <DataTable
                    title="Enrolled Service Providers Directory"
                    subtitle={`Live directory of ${providers.length} provider profiles (${activeTab.toLowerCase()} status)`}
                    columns={columns}
                    rows={tableRows}
                    onInspect={handleInspect}
                    onExport={() => {
                        const csv = [
                            ["Provider ID", "Full Name", "Primary Trade", "Mobile", "Location", "KYC Status", "Approval Status", "Live Dispatch"].join(","),
                            ...providers.map((p) =>
                                [
                                    p.id,
                                    `"${p.fullName}"`,
                                    `"${p.providerProfile?.mainCategory || "General"}"`,
                                    p.mobile,
                                    `"${p.locationDisplay}"`,
                                    p.providerProfile?.kycStatus || "not_submitted",
                                    p.approvalStatus,
                                    p.providerProfile?.isAvailable ? "ONLINE" : "OFFLINE",
                                ].join(",")
                            ),
                        ].join("\n");
                        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                        const link = document.createElement("a");
                        link.href = URL.createObjectURL(blob);
                        link.setAttribute("download", `nexora_providers_${activeTab.toLowerCase()}.csv`);
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        showToast("Exported provider ledger to CSV.", "info");
                    }}
                    actionLabel="Review Dossier"
                />
            )}

            {/* Detail Drawer */}
            {selectedProvider && (
                <DetailDrawer
                    isOpen={isDrawerOpen}
                    title="Provider Profile Dossier"
                    subtitle={`Artisan credentials and verification status for ${selectedProvider.fullName}`}
                    data={{
                        id: selectedProvider.id,
                        fullName: selectedProvider.fullName,
                        email: selectedProvider.email,
                        mobile: selectedProvider.mobile,
                        role: "provider",
                        mainTrade: selectedProvider.providerProfile?.mainCategory || "General",
                        additionalSkills: selectedProvider.providerProfile?.skills?.join(", ") || "None",
                        yearsExperience: selectedProvider.providerProfile?.yearsExperience
                            ? `${selectedProvider.providerProfile.yearsExperience} Years`
                            : "Not specified",
                        serviceArea: selectedProvider.providerProfile?.serviceArea || "Municipal Area",
                        expectedDailyRate: selectedProvider.providerProfile?.expectedCharges
                            ? `₹${selectedProvider.providerProfile.expectedCharges}`
                            : "Flexible",
                        location: selectedProvider.locationDisplay,
                        kycStatus: selectedProvider.providerProfile?.kycStatus || "not_submitted",
                        identityDocumentType: selectedProvider.providerProfile?.identityDocumentType || "Aadhaar Card",
                        approvalStatus: selectedProvider.approvalStatus,
                        rejectionReason: selectedProvider.rejectionReason || "None",
                        liveDispatchEligibility:
                            selectedProvider.approvalStatus === "approved" &&
                            selectedProvider.providerProfile?.kycStatus === "verified"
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
                confirmDisabled={actionLoading || rejectionReason.trim().length < 5}
                onConfirm={handleConfirmReject}
                onClose={() => setIsRejectModalOpen(false)}
            >
                <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#101F30] dark:text-[#F8F6F1]">
                        Rejection Reason <span className="text-red-500">*</span>
                    </label>
                    <textarea
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g. Ineligible trade credentials or unreadable government identification."
                        rows={3}
                        className="w-full rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#142232] p-2.5 text-xs text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-none"
                    />
                    <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                        Minimum 5 characters. Stored securely and dispatched via operational email.
                    </p>
                </div>
            </ConfirmationModal>
        </div>
    );
};

export default ProvidersPage;
