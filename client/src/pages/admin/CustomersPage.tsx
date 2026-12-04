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

export const CustomersPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [isLoading, setIsLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [customers, setCustomers] = useState<RegistrationItem[]>([]);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [loadError, setLoadError] = useState<string | null>(null);
    const [stats, setStats] = useState<RegistrationStatsResponse["customer"]>({
        total: 0,
        pending: 0,
        under_review: 0,
        approved: 0,
        rejected: 0,
    });

    const [activeTab, setActiveTab] = useState<TabKey>("ALL");
    const [selectedCustomer, setSelectedCustomer] =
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
                    role: "customer",
                    status: statusParam,
                    search: debouncedSearch || undefined,
                    page,
                    limit: pageSize,
                }),
                fetchRegistrationStats(),
            ]);

            if (regResult.status === "fulfilled") {
                if (requestId === requestIdRef.current) {
                    setCustomers(regResult.value.items);
                    setTotalRecords(regResult.value.pagination.totalCount);
                }
            } else {
                const message =
                    regResult.reason instanceof Error
                        ? regResult.reason.message
                        : "Failed to load customers from server.";
                if (requestId === requestIdRef.current) setLoadError(message);
                showToast(message, "error");
            }

            if (
                statsResult.status === "fulfilled" &&
                statsResult.value?.customer
            ) {
                setStats(statsResult.value.customer);
            }
        } finally {
            if (requestId === requestIdRef.current) setIsLoading(false);
        }
    }, [activeTab, debouncedSearch, page, pageSize]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const columns = [
        { key: "id", label: "Customer ID", isMono: true },
        { key: "fullName", label: "Customer Name" },
        { key: "email", label: "Email Address" },
        { key: "mobile", label: "Mobile" },
        { key: "locationDisplay", label: "Location" },
        { key: "registeredAt", label: "Registered" },
        { key: "emailVerification", label: "Email OTP" },
        { key: "approvalStatusBadge", label: "Approval Status" },
    ];

    const tableRows = customers.map((c) => ({
        ...c,
        id: c.id.slice(-8).toUpperCase(),
        registeredAt: new Date(c.registeredAt).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        }),
        emailVerification: c.emailVerified ? "VERIFIED" : "UNVERIFIED",
        approvalStatusBadge: c.approvalStatus.toUpperCase(),
        status: c.approvalStatus.toUpperCase(),
        rawCustomer: c,
    }));

    const handleInspect = (row: Record<string, any>) => {
        const item = row.rawCustomer as RegistrationItem;
        setSelectedCustomer(item);
        setIsDrawerOpen(true);
    };

    const handleOpenApproveModal = () => {
        setIsDrawerOpen(false);
        setIsApproveModalOpen(true);
    };

    const handleConfirmApprove = async () => {
        if (!selectedCustomer) return;
        setActionLoading(true);
        try {
            const result = await approveRegistration(selectedCustomer.id);
            setIsApproveModalOpen(false);
            showToast(
                `Registration approved for ${selectedCustomer.fullName}.${
                    result.emailSent
                        ? " Welcome email delivered."
                        : " Email queued."
                }`,
                "success"
            );
            await loadData();
        } catch (error) {
            showToast(
                error instanceof Error
                    ? error.message
                    : "Failed to approve customer.",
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
        if (!selectedCustomer) return;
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
                selectedCustomer.id,
                rejectionReason.trim()
            );
            setIsRejectModalOpen(false);
            showToast(
                `Registration rejected for ${selectedCustomer.fullName}.${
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
                    : "Failed to reject customer.",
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
                        Customer Directory &amp; Registration Approval
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Real-time MongoDB customer records, email OTP standing, and
                        administrative decision desk
                    </p>
                </div>
            </AdminHeaderBanner>

            {/* Customer Real Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Registered Customers"
                    value={stats.total.toLocaleString()}
                    change="MongoDB record count"
                    isPositive={true}
                    icon="Users"
                    subtext="All customer accounts"
                />
                <StatCard
                    title="Pending Admin Review"
                    value={stats.pending.toLocaleString()}
                    change={
                        stats.pending > 0 ? "Requires action" : "Queue clear"
                    }
                    isPositive={stats.pending === 0}
                    icon="Clock"
                    subtext="Awaiting first approval"
                />
                <StatCard
                    title="Under Active Review"
                    value={stats.under_review.toLocaleString()}
                    change="In-progress evaluations"
                    isPositive={true}
                    icon="ShieldCheck"
                    subtext="Under examination"
                />
                <StatCard
                    title="Approved Customers"
                    value={stats.approved.toLocaleString()}
                    change={`${stats.total > 0 ? Math.round((stats.approved / stats.total) * 100) : 0}% approval rate`}
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Eligible for active login"
                />
            </div>

            {/* Status Filter Tabs */}
            <div className="flex items-center gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-2.5 overflow-x-auto">
                {(
                    [
                        {
                            key: "ALL",
                            label: "All Customers",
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
                                : "text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#EAE6DC] dark:hover:bg-[#1C273A]"
                        }`}
                    >
                        <span>{tab.label}</span>
                        <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                                activeTab === tab.key
                                    ? "bg-white/20 text-white tabular-nums"
                                    : "bg-[#EAE6DC] dark:bg-[#2C2A25] text-[#6B675E] dark:text-[#94A3B8] tabular-nums"
                            }`}
                        >
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* Customer Data Table */}
            <DataTable
                title="Customer Registry Ledger"
                subtitle={`MongoDB Atlas customer records (${activeTab.toLowerCase()} status)`}
                columns={columns}
                rows={tableRows}
                getRowId={(row) => String(row.rawCustomer.id)}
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
                            "Customer ID",
                            "Full Name",
                            "Email",
                            "Mobile",
                            "Location",
                            "Registered At",
                            "Approval Status",
                        ].join(","),
                        ...customers.map((c) =>
                            [
                                c.id,
                                `"${c.fullName}"`,
                                c.email,
                                c.mobile,
                                `"${c.locationDisplay}"`,
                                c.registeredAt,
                                c.approvalStatus,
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
                        `nexora_customers_${activeTab.toLowerCase()}.csv`
                    );
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    showToast("Exported customer ledger to CSV.", "info");
                }}
                actionLabel="Review Dossier"
            />

            {/* Detail Drawer */}
            {selectedCustomer && (
                <DetailDrawer
                    isOpen={isDrawerOpen}
                    title="Customer Application Dossier"
                    subtitle={`Review registration details for ${selectedCustomer.fullName}`}
                    data={{
                        id: selectedCustomer.id,
                        fullName: selectedCustomer.fullName,
                        email: selectedCustomer.email,
                        mobile: selectedCustomer.mobile,
                        role: selectedCustomer.role,
                        location: selectedCustomer.locationDisplay,
                        registeredDate: new Date(
                            selectedCustomer.registeredAt
                        ).toLocaleString("en-IN"),
                        emailVerificationStatus: selectedCustomer.emailVerified
                            ? "OTP Verified"
                            : "Unverified",
                        accountStatus: selectedCustomer.status,
                        approvalStatus: selectedCustomer.approvalStatus,
                        rejectionReason:
                            selectedCustomer.rejectionReason || "None",
                        approvedBy: selectedCustomer.approvedBy?.name || "N/A",
                        approvedAt: selectedCustomer.approvedAt
                            ? new Date(
                                  selectedCustomer.approvedAt
                              ).toLocaleString("en-IN")
                            : "N/A",
                    }}
                    type="customer"
                    onClose={() => setIsDrawerOpen(false)}
                    primaryActionLabel={
                        selectedCustomer.approvalStatus === "approved"
                            ? "Approved"
                            : "Approve Customer"
                    }
                    onPrimaryAction={
                        selectedCustomer.approvalStatus !== "approved"
                            ? handleOpenApproveModal
                            : undefined
                    }
                    secondaryActionLabel={
                        selectedCustomer.approvalStatus === "rejected"
                            ? "Rejected"
                            : "Reject Customer"
                    }
                    onSecondaryAction={
                        selectedCustomer.approvalStatus !== "rejected"
                            ? handleOpenRejectModal
                            : undefined
                    }
                />
            )}

            {/* Approve Confirmation Modal */}
            <ConfirmationModal
                isOpen={isApproveModalOpen}
                title={`Approve Customer: ${selectedCustomer?.fullName}`}
                message={`Are you sure you want to approve this customer registration? This will mark their account as active, allow them to sign in via Email OTP, and dispatch a welcome confirmation email.`}
                confirmText={actionLoading ? "Approving…" : "Confirm Approval"}
                confirmType="primary"
                confirmDisabled={actionLoading}
                onConfirm={handleConfirmApprove}
                onClose={() => setIsApproveModalOpen(false)}
            />

            {/* Reject Confirmation Modal with Reason Input */}
            <ConfirmationModal
                isOpen={isRejectModalOpen}
                title={`Reject Customer: ${selectedCustomer?.fullName}`}
                message={`Please specify an administrative rejection reason. This reason will be safely communicated in the notification email sent to ${selectedCustomer?.email}.`}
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
                        placeholder="e.g. Identity documentation could not be verified against municipal records."
                        rows={3}
                        className="w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] p-2.5 text-xs text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-none"
                    />
                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                        Minimum 5 characters. Must be courteous, professional,
                        and clear.
                    </p>
                </div>
            </ConfirmationModal>
        </div>
    );
};

export default CustomersPage;
