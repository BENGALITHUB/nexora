import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import { ConfirmationModal } from "../../components/admin/ConfirmationModal";
import {
    fetchRegistrations,
    fetchRegistrationStats,
    decideProviderKyc,
    type RegistrationItem,
} from "../../features/admin/adminRegistrationApi";

type KycTabKey = "ALL" | "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED";

export const KYCPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [applications, setApplications] = useState<RegistrationItem[]>([]);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [loadError, setLoadError] = useState<string | null>(null);
    const [stats, setStats] = useState({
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
    const [isLoading, setIsLoading] = useState(false);
    const [activeTab, setActiveTab] = useState<KycTabKey>("ALL");
    const [selectedApp, setSelectedApp] = useState<RegistrationItem | null>(
        null
    );
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [rejectionReason, setRejectionReason] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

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
            const kycStatusParam =
                activeTab === "ALL"
                    ? "all"
                    : (activeTab.toLowerCase() as
                          "pending" | "under_review" | "verified" | "rejected");

            const [regResult, statsResult] = await Promise.allSettled([
                fetchRegistrations({
                    role: "provider",
                    kycStatus: kycStatusParam,
                    search: debouncedSearch || undefined,
                    page,
                    limit: pageSize,
                }),
                fetchRegistrationStats(),
            ]);

            if (regResult.status === "fulfilled") {
                if (requestId === requestIdRef.current) {
                    setApplications(regResult.value.items);
                    setTotalRecords(regResult.value.pagination.totalCount);
                }
            } else {
                const message =
                    regResult.reason instanceof Error
                        ? regResult.reason.message
                        : "Failed to load KYC applications from server.";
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
        { key: "id", label: "Application ID", isMono: true },
        { key: "providerName", label: "Provider Name" },
        { key: "category", label: "Trade / Service" },
        { key: "docType", label: "ID Documents" },
        { key: "docNumber", label: "Doc Reference", isMono: true },
        { key: "location", label: "Location" },
        { key: "submitted", label: "Submission Date" },
        { key: "status", label: "Verification Status" },
        { key: "dispatchStatus", label: "Dispatch State" },
    ];

    const tableRows = applications.map((p) => {
        const kycStatus = p.providerProfile?.kycStatus || "not_submitted";
        const isEligible = Boolean(
            p.providerProfile?.isAvailable &&
            p.approvalStatus === "approved" &&
            kycStatus === "verified"
        );

        return {
            id: p.id,
            providerName: p.fullName,
            category: p.providerProfile?.mainCategory || "General Services",
            docType: p.providerProfile?.identityDocumentType || "Aadhaar Card",
            docNumber: p.providerProfile?.panLast4
                ? `PAN-***${p.providerProfile.panLast4}`
                : p.providerProfile?.identityDocumentType || "Gov ID Uploaded",
            location: p.locationDisplay || "Cooch Behar Sadar",
            submitted: new Date(
                p.providerProfile?.kycSubmittedAt ||
                    p.registeredAt ||
                    p.createdAt
            ).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            }),
            status: kycStatus.toUpperCase(),
            dispatchStatus: isEligible ? "LIVE DISPATCH" : "INACTIVE",
            _raw: p,
        };
    });

    const handleInspect = (row: Record<string, any>) => {
        const raw =
            (row._raw as RegistrationItem) ||
            applications.find((a) => a.id === row.id) ||
            null;
        setSelectedApp(raw);
        setIsDrawerOpen(true);
    };

    const handleConfirmApproveKyc = async () => {
        if (!selectedApp) return;
        setIsSubmitting(true);
        try {
            const res = await decideProviderKyc(selectedApp.id, "verified");
            setIsApproveModalOpen(false);
            setIsDrawerOpen(false);
            showToast(
                `KYC verified for ${selectedApp.fullName}. ${
                    res.isAvailable
                        ? "Account is approved — provider is now active for live dispatch!"
                        : "Account approval is still required before live dispatch activation."
                }`,
                "success"
            );
            await loadData();
        } catch (error) {
            showToast(
                error instanceof Error
                    ? error.message
                    : "Failed to approve provider KYC.",
                "error"
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleConfirmRejectKyc = async () => {
        if (!selectedApp) return;
        if (!rejectionReason.trim() || rejectionReason.trim().length < 5) {
            showToast(
                "Please provide a rejection reason of at least 5 characters.",
                "error"
            );
            return;
        }

        setIsSubmitting(true);
        try {
            await decideProviderKyc(
                selectedApp.id,
                "rejected",
                "Administrative KYC review rejected credentials",
                rejectionReason.trim()
            );
            setIsRejectModalOpen(false);
            setIsDrawerOpen(false);
            setRejectionReason("");
            showToast(
                `KYC rejected for ${selectedApp.fullName}. Provider has been notified via email.`,
                "info"
            );
            await loadData();
        } catch (error) {
            showToast(
                error instanceof Error
                    ? error.message
                    : "Failed to reject provider KYC.",
                "error"
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleExportLedger = () => {
        if (!applications.length) {
            showToast("No KYC applications available to export.", "info");
            return;
        }

        const headers = [
            "Provider ID",
            "Full Name",
            "Email",
            "Mobile",
            "Category",
            "Document Type",
            "KYC Status",
            "Account Approval Status",
            "Live Dispatch Available",
            "Registered Date",
        ];

        const rows = applications.map((p) => [
            `"${p.id}"`,
            `"${p.fullName.replace(/"/g, '""')}"`,
            `"${p.email}"`,
            `"${p.mobile}"`,
            `"${(p.providerProfile?.mainCategory || "").replace(/"/g, '""')}"`,
            `"${(p.providerProfile?.identityDocumentType || "").replace(/"/g, '""')}"`,
            `"${(p.providerProfile?.kycStatus || "pending").toUpperCase()}"`,
            `"${p.approvalStatus.toUpperCase()}"`,
            `"${p.providerProfile?.isAvailable ? "YES" : "NO"}"`,
            `"${new Date(p.registeredAt || p.createdAt).toISOString()}"`,
        ]);

        const csvContent =
            "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute(
            "download",
            `nexora_kyc_ledger_${activeTab.toLowerCase()}_${Date.now()}.csv`
        );
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        showToast(
            `Exported ${applications.length} KYC compliance records to CSV.`,
            "info"
        );
    };

    // Prepare drawer formatted data
    const drawerData = selectedApp
        ? {
              id: selectedApp.id,
              providerName: selectedApp.fullName,
              email: selectedApp.email,
              mobile: selectedApp.mobile,
              category:
                  selectedApp.providerProfile?.mainCategory ||
                  "General Services",
              docType:
                  selectedApp.providerProfile?.identityDocumentType ||
                  "Aadhaar Card",
              docNumber: selectedApp.providerProfile?.panLast4
                  ? `PAN-***${selectedApp.providerProfile.panLast4}`
                  : "Verified Government ID",
              identityDocument:
                  selectedApp.providerProfile?.identityDocument || null,
              professionalCertificate:
                  selectedApp.providerProfile?.professionalCertificate || null,
              location: selectedApp.locationDisplay || "Cooch Behar Sadar",
              submitted: new Date(
                  selectedApp.providerProfile?.kycSubmittedAt ||
                      selectedApp.registeredAt ||
                      selectedApp.createdAt
              ).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
              }),
              status: (
                  selectedApp.providerProfile?.kycStatus || "pending"
              ).toUpperCase(),
              approvalStatus: selectedApp.approvalStatus.toUpperCase(),
              dispatchEligibility:
                  selectedApp.approvalStatus === "approved" &&
                  selectedApp.providerProfile?.kycStatus === "verified"
                      ? "Eligible (Active for Dispatch)"
                      : selectedApp.approvalStatus !== "approved"
                        ? "Ineligible (Account Pending Approval)"
                        : "Ineligible (KYC Verification Required)",
              serviceArea:
                  selectedApp.providerProfile?.serviceArea ||
                  "Cooch Behar Sadar",
              experienceYears: selectedApp.providerProfile?.yearsExperience
                  ? `${selectedApp.providerProfile.yearsExperience} yrs`
                  : "N/A",
              bankAccount: selectedApp.providerProfile?.bankAccountLast4
                  ? `****${selectedApp.providerProfile.bankAccountLast4} (${selectedApp.providerProfile?.bankIfsc || ""})`
                  : "Not provided",
              kycRemarks: selectedApp.providerProfile?.kycRemarks || "None",
          }
        : null;

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Provider KYC &amp; Verification Desk
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Verify Aadhaar cards, government trade wireman licenses,
                        and local identity credentials
                    </p>
                </div>
                <button
                    onClick={loadData}
                    disabled={isLoading}
                    className="self-start sm:self-auto px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] shadow-2xs transition-colors flex items-center gap-1.5"
                >
                    <span
                        className={`w-2 h-2 rounded-full ${isLoading ? "bg-[#C6A56B] animate-ping" : "bg-[#16A34A]"}`}
                    />
                    <span>{isLoading ? "Refreshing..." : "Refresh Queue"}</span>
                </button>
            </AdminHeaderBanner>

            {/* KPI Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Applications"
                    value={String(stats.total)}
                    change="+100% live database"
                    isPositive={true}
                    icon="ShieldCheck"
                    subtext="All-time registered providers"
                />
                <StatCard
                    title="Pending Review"
                    value={String(stats.kycPending)}
                    change={
                        stats.kycPending > 0 ? "Requires review" : "Queue clear"
                    }
                    isPositive={stats.kycPending === 0}
                    icon="ShieldAlert"
                    subtext="Awaiting KYC verification"
                />
                <StatCard
                    title="Active Verified Pool"
                    value={String(stats.kycVerified)}
                    change={
                        stats.total > 0
                            ? `${Math.round((stats.kycVerified / stats.total) * 100)}% verified`
                            : "0%"
                    }
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="KYC credentialed"
                />
                <StatCard
                    title="Rejected / Resubmit"
                    value={String(stats.kycRejected)}
                    change={
                        stats.kycRejected > 0 ? "Deficient credentials" : "None"
                    }
                    isPositive={stats.kycRejected === 0}
                    icon="X"
                    subtext="Awaiting re-upload"
                />
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                {(
                    [
                        { key: "ALL", label: "ALL", count: stats.total },
                        {
                            key: "PENDING",
                            label: "PENDING",
                            count: stats.kycPending,
                        },
                        {
                            key: "UNDER_REVIEW",
                            label: "UNDER REVIEW",
                            count: stats.kycUnderReview,
                        },
                        {
                            key: "VERIFIED",
                            label: "VERIFIED",
                            count: stats.kycVerified,
                        },
                        {
                            key: "REJECTED",
                            label: "REJECTED",
                            count: stats.kycRejected,
                        },
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => {
                            setActiveTab(tab.key);
                            setPage(1);
                        }}
                        className={`px-4 py-2 rounded-full text-xs md:text-sm font-medium transition-all shrink-0 ${
                            activeTab === tab.key
                                ? "bg-[#1C1B18] dark:bg-[#D4AF37] text-white dark:text-[#0B111A] shadow-2xs font-semibold"
                                : "text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                        }`}
                    >
                        {tab.label}
                        <span className="ml-2 text-xs opacity-75 font-mono">
                            ({tab.count})
                        </span>
                    </button>
                ))}
            </div>

            {/* Data Table */}
            <DataTable
                title="KYC Application Ledger"
                subtitle="Chronological queue of service provider credentials submitted for administrative verification"
                columns={columns}
                rows={tableRows}
                getRowId={(row) => String(row._raw.id)}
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
                onExport={handleExportLedger}
                actionLabel="Review Details"
            />

            {/* Verification Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Provider Identity Details"
                subtitle="Aadhaar ID and Government Trade License Verification"
                data={drawerData}
                type="kyc"
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel={
                    selectedApp?.providerProfile?.kycStatus === "verified"
                        ? "KYC Already Verified"
                        : "Verify & Approve KYC"
                }
                onPrimaryAction={
                    selectedApp?.providerProfile?.kycStatus === "verified"
                        ? undefined
                        : () => setIsApproveModalOpen(true)
                }
                secondaryActionLabel={
                    selectedApp?.providerProfile?.kycStatus === "rejected"
                        ? "KYC Already Rejected"
                        : "Reject KYC Application"
                }
                onSecondaryAction={
                    selectedApp?.providerProfile?.kycStatus === "rejected"
                        ? undefined
                        : () => {
                              setRejectionReason("");
                              setIsRejectModalOpen(true);
                          }
                }
            />

            {/* Approve Confirmation Modal */}
            <ConfirmationModal
                isOpen={isApproveModalOpen}
                title={`Verify Provider KYC: ${selectedApp?.fullName}`}
                message={`Are you sure you want to verify KYC credentials for ${selectedApp?.fullName}? Note that live dispatch eligibility also requires account approval.`}
                confirmText={
                    isSubmitting ? "Verifying..." : "Confirm KYC Verification"
                }
                confirmType="primary"
                confirmDisabled={isSubmitting}
                onConfirm={handleConfirmApproveKyc}
                onClose={() => setIsApproveModalOpen(false)}
            />

            {/* Reject Confirmation Modal with Reason input */}
            <ConfirmationModal
                isOpen={isRejectModalOpen}
                title={`Reject KYC Credentials: ${selectedApp?.fullName}`}
                message="Specify the reason why these credentials were not approved (e.g., blurry document image, mismatched PAN/Aadhaar name, expired trade license)."
                confirmText={
                    isSubmitting ? "Rejecting..." : "Confirm KYC Rejection"
                }
                confirmType="danger"
                confirmDisabled={
                    isSubmitting || rejectionReason.trim().length < 5
                }
                onConfirm={handleConfirmRejectKyc}
                onClose={() => setIsRejectModalOpen(false)}
            >
                <div className="mt-3 space-y-1 text-left">
                    <label className="text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Rejection Reason{" "}
                        <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                        rows={3}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Provide clear rationale (minimum 5 characters)..."
                        className="w-full text-xs p-2.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:ring-1 focus:ring-[#C6A56B] focus:border-[#C6A56B] outline-none"
                    />
                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                        This reason will be recorded in the administrative audit
                        log and communicated to the provider.
                    </p>
                </div>
            </ConfirmationModal>
        </div>
    );
};

export default KYCPage;
