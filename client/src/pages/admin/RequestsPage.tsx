import React, { useState, useEffect, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import {
    getAdminServiceRequests,
    getAdminServiceRequestDetails,
    reviewAdminServiceRequest,
    matchAdminServiceRequest,
    assignAdminServiceRequestProvider,
    cancelAdminServiceRequest,
    type AdminServiceRequestItem,
    type AdminServiceRequestsResponse,
    type AdminServiceRequestDetailsResponse,
    type AdminEligibleProviderItem,
} from "../../features/admin/adminManagementApi";
import {
    AlertCircle,
    RefreshCw,
    XCircle,
    Radar,
    MessageSquareWarning,
    ExternalLink,
    Search,
    Send,
    UserCheck,
    Loader2,
    CalendarCheck,
    X,
} from "lucide-react";

const STATUS_FILTERS = [
    { value: "ALL", label: "All Statuses" },
    { value: "PENDING_REVIEW", label: "Pending Review" },
    { value: "APPROVED", label: "Approved (Ready for Match)" },
    { value: "MATCHING", label: "Matching" },
    { value: "OFFER_SENT", label: "Offer Sent" },
    { value: "PROVIDER_ACCEPTED", label: "Provider Accepted" },
    { value: "ASSIGNED", label: "Assigned" },
    { value: "IN_PROGRESS", label: "In Progress" },
    { value: "COMPLETED", label: "Completed" },
    { value: "CUSTOMER_CONFIRMED", label: "Customer Confirmed" },
    { value: "NO_MATCH", label: "No Match" },
    { value: "NEEDS_CLARIFICATION", label: "Needs Clarification" },
    { value: "REJECTED", label: "Rejected" },
    { value: "CANCELLED", label: "Cancelled" },
    { value: "EXPIRED", label: "Expired" },
];

export const RequestsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [requests, setRequests] = useState<AdminServiceRequestItem[]>([]);
    const [stats, setStats] = useState<AdminServiceRequestsResponse["stats"] | null>(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [selectedRequest, setSelectedRequest] =
        useState<AdminServiceRequestItem | null>(null);
    const [details, setDetails] =
        useState<AdminServiceRequestDetailsResponse | null>(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState<string | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

    // Action Modals
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [providerSearch, setProviderSearch] = useState("");
    const [availableOnly, setAvailableOnly] = useState(false);
    const [selectedProviderId, setSelectedProviderId] = useState("");
    const [assignMode, setAssignMode] = useState<"ASSIGN" | "OFFER">("ASSIGN");

    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [rejectReason, setRejectReason] = useState("");
    const [isClarifyModalOpen, setIsClarifyModalOpen] = useState(false);
    const [clarifyNote, setClarifyNote] = useState("");
    const [actionBusy, setActionBusy] = useState(false);

    useEffect(() => {
        const timer = window.setTimeout(
            () => setDebouncedSearch(searchQuery.trim()),
            300
        );
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    const loadRequests = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const data = await getAdminServiceRequests({
                page,
                limit: pageSize,
                search: debouncedSearch || undefined,
                status: statusFilter,
            });
            setRequests(data.items);
            setTotalRecords(data.pagination.totalCount);
            setStats(data.stats);
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Failed to load service requests from server.";
            setLoadError(msg);
            showToast(msg, "error");
        } finally {
            setIsLoading(false);
        }
    }, [page, pageSize, debouncedSearch, statusFilter, showToast]);

    useEffect(() => {
        loadRequests();
    }, [loadRequests]);

    const columns = [
        { key: "id", label: "Request ID", isMono: true },
        { key: "customer", label: "Customer" },
        { key: "category", label: "Category" },
        { key: "service", label: "Requested Service" },
        { key: "urgency", label: "Urgency" },
        { key: "location", label: "Location" },
        { key: "date", label: "Requested Time" },
        { key: "reviewStatus", label: "Review Status" },
        { key: "matchingStatus", label: "Dispatch Status" },
        { key: "assignedProvider", label: "Assigned Provider" },
    ];

    const loadRequestDetails = useCallback(
        async (offerId: string) => {
            setDetailsLoading(true);
            setDetailsError(null);
            try {
                const full = await getAdminServiceRequestDetails(offerId);
                setDetails(full);
                return full;
            } catch (err) {
                const msg =
                    err instanceof Error
                        ? err.message
                        : "Failed to load service request details.";
                setDetails(null);
                setDetailsError(msg);
                showToast(msg, "error");
                return null;
            } finally {
                setDetailsLoading(false);
            }
        },
        [showToast]
    );

    const openDetailsDrawer = async (row: Record<string, any>) => {
        const item =
            requests.find((r) => r.id === row.id) || (row as AdminServiceRequestItem);
        setSelectedRequest(item);
        setDetails(null);
        setDetailsError(null);
        setIsDrawerOpen(true);
        await loadRequestDetails(item.offerId);
    };

    const refreshAll = async (offerId?: string) => {
        await loadRequests();
        if (offerId && isDrawerOpen) {
            await loadRequestDetails(offerId);
        }
    };

    const handleApproveRequest = async () => {
        if (!selectedRequest) return;
        setActionBusy(true);
        try {
            await reviewAdminServiceRequest(selectedRequest.offerId, {
                decision: "APPROVED",
                remarks: "Approved by Admin Operations for Provider Matching.",
            });
            showToast(`Request ${selectedRequest.offerId} approved.`, "success");
            setIsDrawerOpen(false);
            await refreshAll();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Approval failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleRejectRequest = async () => {
        if (!selectedRequest || rejectReason.trim().length < 5) {
            showToast("Provide a rejection reason (min 5 characters).", "error");
            return;
        }
        setActionBusy(true);
        try {
            await reviewAdminServiceRequest(selectedRequest.offerId, {
                decision: "REJECTED",
                reason: rejectReason.trim(),
            });
            setIsRejectModalOpen(false);
            setIsDrawerOpen(false);
            setRejectReason("");
            showToast(`Request ${selectedRequest.offerId} rejected.`, "info");
            await refreshAll();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Rejection failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleClarifyRequest = async () => {
        if (!selectedRequest || clarifyNote.trim().length < 5) {
            showToast("Enter clarification note (min 5 characters).", "error");
            return;
        }
        setActionBusy(true);
        try {
            await reviewAdminServiceRequest(selectedRequest.offerId, {
                decision: "NEEDS_CLARIFICATION",
                reason: clarifyNote.trim(),
            });
            setIsClarifyModalOpen(false);
            setIsDrawerOpen(false);
            setClarifyNote("");
            showToast("Clarification requested from customer.", "info");
            await refreshAll();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Action failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleStartMatching = async (round?: number) => {
        if (!selectedRequest) return;
        setActionBusy(true);
        try {
            await matchAdminServiceRequest(selectedRequest.offerId, round);
            showToast(
                `Provider matching ${round ? `(Round ${round}) ` : ""}executed for ${selectedRequest.offerId}.`,
                "success"
            );
            await refreshAll(selectedRequest.offerId);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Matching failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleCancelRequest = async () => {
        if (!selectedRequest) return;
        setActionBusy(true);
        try {
            await cancelAdminServiceRequest(
                selectedRequest.offerId,
                "Cancelled by Admin Operations."
            );
            setIsDrawerOpen(false);
            showToast(`Request ${selectedRequest.offerId} cancelled.`, "info");
            await refreshAll();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Cancel failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleConfirmAssign = async () => {
        if (!selectedRequest || !selectedProviderId) return;
        setActionBusy(true);
        try {
            await assignAdminServiceRequestProvider(selectedRequest.offerId, {
                providerId: selectedProviderId,
                mode: assignMode,
            });
            setIsAssignModalOpen(false);
            setIsDrawerOpen(false);
            showToast(
                assignMode === "OFFER"
                    ? `Direct job offer sent for ${selectedRequest.offerId}.`
                    : `Provider assigned and booking linked for ${selectedRequest.offerId}.`,
                "success"
            );
            await refreshAll();
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Assignment failed.",
                "error"
            );
        } finally {
            setActionBusy(false);
        }
    };

    const handleExportCsv = () => {
        if (!requests.length) {
            showToast("No service requests to export.", "info");
            return;
        }
        const headers = [
            "Request ID",
            "Customer",
            "Phone",
            "Category",
            "Service",
            "Urgency",
            "Location",
            "Requested Time",
            "Review Status",
            "Dispatch Status",
            "Assigned Provider",
        ];
        const rows = requests.map((r) => [
            `"${r.id}"`,
            `"${r.customer.replace(/"/g, '""')}"`,
            `"${r.customerPhone}"`,
            `"${r.category}"`,
            `"${r.service.replace(/"/g, '""')}"`,
            `"${r.urgency}"`,
            `"${r.location.replace(/"/g, '""')}"`,
            `"${r.date}"`,
            `"${r.reviewStatus}"`,
            `"${r.matchingStatus}"`,
            `"${r.assignedProvider}"`,
        ]);
        const csv =
            "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((x) => x.join(","))].join("\n");
        const link = document.createElement("a");
        link.href = encodeURI(csv);
        link.download = `nexora_service_requests_${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`Exported ${requests.length} service requests to CSV.`, "info");
    };

    const eligibleList: AdminEligibleProviderItem[] = (
        details?.eligibleProviders || []
    ).filter((p) => {
        if (availableOnly && !p.isAvailable) return false;
        if (providerSearch.trim()) {
            const q = providerSearch.toLowerCase();
            return (
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                p.area.toLowerCase().includes(q) ||
                p.skills.some((s) => s.toLowerCase().includes(q))
            );
        }
        return true;
    });

    const drawerMergedData = selectedRequest
        ? {
              ...selectedRequest,
              ...(details?.request?.subcategory
                  ? { subcategory: details.request.subcategory }
                  : {}),
              ...(details?.booking?.bookingId
                  ? { bookingId: details.booking.bookingId, bookingStatus: details.booking.status }
                  : {}),
          }
        : null;

    const currentStatus =
        details?.request?.dispatchStatus || selectedRequest?.matchingStatus || "";
    const isTerminal = ["REJECTED", "CANCELLED", "COMPLETED", "CUSTOMER_CONFIRMED"].includes(
        currentStatus
    );
    const linkedBooking = details?.booking || null;
    const linkedBookingId =
        linkedBooking?.bookingId || selectedRequest?.bookingId || "";

    const handleOpenLinkedBooking = async () => {
        if (!selectedRequest) return;
        setIsBookingModalOpen(true);
        if (!details?.booking && !detailsLoading) {
            await loadRequestDetails(selectedRequest.offerId);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Live Service Requests
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Review customer requests, run radius matching, dispatch offers, and link bookings
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => loadRequests()}
                    disabled={isLoading}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
                    <span>Refresh</span>
                </button>
            </div>

            {/* Real MongoDB KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Pending Review"
                    value={String(stats?.pendingReview ?? 0)}
                    change={`${stats?.totalRequests ?? 0} total requests`}
                    isPositive={(stats?.pendingReview ?? 0) === 0}
                    icon="Inbox"
                    subtext="Awaiting admin approval"
                />
                <StatCard
                    title="Active Matching"
                    value={String(stats?.activeMatching ?? 0)}
                    change={`${stats?.emergencyCount ?? 0} urgent inbound`}
                    isPositive={true}
                    icon="Radar"
                    subtext="Approved / offers sent"
                />
                <StatCard
                    title="Accepted & Assigned"
                    value={String(
                        (stats?.providerAccepted ?? 0) + (stats?.assignedRequests ?? 0)
                    )}
                    change={`${stats?.autoMatchRatio ?? 0}% match rate`}
                    isPositive={true}
                    icon="Clock"
                    subtext="Linked to bookings"
                />
                <StatCard
                    title="No Match / Cancelled"
                    value={String(
                        (stats?.noMatch ?? 0) + (stats?.cancelledOrExpired ?? 0)
                    )}
                    change={`${stats?.noMatch ?? 0} no-match requiring dispatch`}
                    isPositive={(stats?.noMatch ?? 0) === 0}
                    icon="AlertTriangle"
                    subtext="Manual intervention needed"
                />
            </div>

            {/* Live Requests Feed */}
            <DataTable
                title="Live Requests Feed"
                subtitle="Real-time stream of incoming customer requests from MongoDB"
                columns={columns}
                rows={requests}
                getRowId={(row) => String(row.id)}
                loading={isLoading}
                error={loadError}
                onRetry={loadRequests}
                filterOptions={STATUS_FILTERS}
                serverPagination={{
                    page,
                    pageSize,
                    totalRecords,
                    searchQuery,
                    selectedFilter: statusFilter,
                    onPageChange: setPage,
                    onPageSizeChange: (size) => {
                        setPageSize(size);
                        setPage(1);
                    },
                    onSearchChange: (q) => {
                        setSearchQuery(q);
                        setPage(1);
                    },
                    onFilterChange: (f) => {
                        setStatusFilter(f);
                        setPage(1);
                    },
                }}
                onInspect={openDetailsDrawer}
                onExport={handleExportCsv}
                actionLabel="Inspect & Verify"
            />

            {/* Request Inspection & Verification Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Service Request Verification & Dispatch"
                subtitle="Customer location, urgency level, matching history, and provider allocation"
                data={drawerMergedData}
                type="request"
                loading={detailsLoading}
                error={detailsError}
                onRetry={() => {
                    if (selectedRequest) {
                        void loadRequestDetails(selectedRequest.offerId);
                    }
                }}
                onClose={() => setIsDrawerOpen(false)}
                topActionLabel={
                    currentStatus === "PENDING_REVIEW" ||
                    currentStatus === "NEEDS_CLARIFICATION"
                        ? "Approve Request"
                        : !isTerminal
                          ? "Start / Retry Provider Matching"
                          : undefined
                }
                onTopAction={
                    currentStatus === "PENDING_REVIEW" ||
                    currentStatus === "NEEDS_CLARIFICATION"
                        ? handleApproveRequest
                        : !isTerminal
                          ? () => handleStartMatching()
                          : undefined
                }
                primaryActionLabel={
                    !isTerminal
                        ? "Assign Provider"
                        : linkedBookingId
                          ? "View Linked Booking"
                          : undefined
                }
                onPrimaryAction={
                    !isTerminal
                        ? () => {
                              setSelectedProviderId("");
                              setIsAssignModalOpen(true);
                          }
                        : linkedBookingId
                          ? () => {
                                void handleOpenLinkedBooking();
                            }
                          : undefined
                }
                secondaryActionLabel={!isTerminal ? "Reject Request" : undefined}
                onSecondaryAction={
                    !isTerminal
                        ? () => {
                              setRejectReason("");
                              setIsRejectModalOpen(true);
                          }
                        : undefined
                }
            />

            {/* Quick Contextual Controls Bar when Drawer is Open */}
            {isDrawerOpen && selectedRequest && !isTerminal && (
                <div className="fixed bottom-24 right-[28rem] z-[55] hidden xl:flex flex-col gap-2 bg-white dark:bg-[#101F30] p-3 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl text-xs w-64">
                    <div className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Workflow Controls ({selectedRequest.offerId})
                    </div>
                    <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setIsClarifyModalOpen(true)}
                        className="w-full py-1.5 px-3 rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1.5 hover:bg-amber-500/10"
                    >
                        <MessageSquareWarning className="w-3.5 h-3.5" />
                        <span>Request Clarification</span>
                    </button>
                    <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleStartMatching(2)}
                        className="w-full py-1.5 px-3 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] font-semibold flex items-center gap-1.5 hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]"
                    >
                        <Radar className="w-3.5 h-3.5 text-[#C6A56B]" />
                        <span>Retry Round 2 (5–10 km)</span>
                    </button>
                    <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleStartMatching(3)}
                        className="w-full py-1.5 px-3 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] font-semibold flex items-center gap-1.5 hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]"
                    >
                        <Radar className="w-3.5 h-3.5 text-[#C6A56B]" />
                        <span>Retry Round 3 (10–20 km)</span>
                    </button>
                    {linkedBookingId && (
                        <button
                            type="button"
                            onClick={() => void handleOpenLinkedBooking()}
                            className="w-full py-1.5 px-3 rounded-lg border border-[#C6A56B]/50 text-[#9E7F46] dark:text-[#E0C797] font-semibold flex items-center gap-1.5 hover:bg-[#C6A56B]/10"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>View Booking ({linkedBookingId})</span>
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleCancelRequest}
                        className="w-full py-1.5 px-3 rounded-lg text-red-600 font-semibold hover:bg-red-500/10 text-left"
                    >
                        Cancel Request
                    </button>
                </div>
            )}

            {/* Manual Provider Assignment Modal */}
            {isAssignModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A1420]/65 backdrop-blur-xs">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-lg w-full overflow-hidden">
                        <div className="p-5 space-y-3">
                            <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Manual Provider Assignment — {selectedRequest?.offerId}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <div className="relative flex-1 min-w-[180px]">
                                    <Search className="w-3.5 h-3.5 text-[#83918D] absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={providerSearch}
                                        onChange={(e) => setProviderSearch(e.target.value)}
                                        placeholder="Search by name, skill, area..."
                                        className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43]"
                                    />
                                </div>
                                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={availableOnly}
                                        onChange={(e) => setAvailableOnly(e.target.checked)}
                                    />
                                    <span>Available only</span>
                                </label>
                            </div>

                            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                {detailsLoading ? (
                                    <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#83918D]">
                                        <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                                        <span>Loading eligible providers...</span>
                                    </div>
                                ) : detailsError ? (
                                    <div className="p-3 rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
                                        <span>{detailsError}</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                selectedRequest &&
                                                void loadRequestDetails(selectedRequest.offerId)
                                            }
                                            className="px-2 py-1 rounded border border-red-300 font-semibold shrink-0"
                                        >
                                            Retry
                                        </button>
                                    </div>
                                ) : eligibleList.length === 0 ? (
                                    <p className="text-xs text-[#83918D] py-6 text-center">
                                        No KYC-verified active providers match the current filter.
                                    </p>
                                ) : (
                                    eligibleList.map((prov) => (
                                        <label
                                            key={prov.id}
                                            className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                                                selectedProviderId === prov.id
                                                    ? "border-[#C6A56B] bg-[#C6A56B]/10"
                                                    : "border-[#E9E5DD] dark:border-[#1E344F] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]"
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <input
                                                    type="radio"
                                                    name="providerSelect"
                                                    value={prov.id}
                                                    checked={selectedProviderId === prov.id}
                                                    onChange={() => setSelectedProviderId(prov.id)}
                                                    className="accent-[#C6A56B]"
                                                />
                                                <div>
                                                    <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                        {prov.name} {prov.categoryMatch ? "★" : ""}
                                                    </div>
                                                    <div className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                                        {prov.category} • {prov.area} • {prov.yearsExperience}y exp
                                                        {prov.distanceKm !== null ? ` • ${prov.distanceKm} km` : ""}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <span
                                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                                                        prov.isAvailable
                                                            ? "text-[#16A34A] bg-[#DCFCE7] dark:bg-[#16A34A]/20"
                                                            : "text-[#83918D] bg-[#F2EFE9] dark:bg-[#182C43]"
                                                    }`}
                                                >
                                                    {prov.isAvailable ? "AVAILABLE" : "OFFLINE"}
                                                </span>
                                                {prov.hasConflict && (
                                                    <span className="text-[10px] font-semibold text-amber-600">
                                                        Time Conflict
                                                    </span>
                                                )}
                                            </div>
                                        </label>
                                    ))
                                )}
                            </div>

                            <div className="flex items-center gap-3 text-xs pt-1">
                                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                                    <input
                                        type="radio"
                                        checked={assignMode === "ASSIGN"}
                                        onChange={() => setAssignMode("ASSIGN")}
                                    />
                                    <UserCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                                    <span>Assign &amp; Link Booking</span>
                                </label>
                                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                                    <input
                                        type="radio"
                                        checked={assignMode === "OFFER"}
                                        onChange={() => setAssignMode("OFFER")}
                                    />
                                    <Send className="w-3.5 h-3.5 text-[#C6A56B]" />
                                    <span>Send Job Offer</span>
                                </label>
                            </div>

                            <div className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-[11px] text-[#576561] dark:text-[#B3C1BD] flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-[#C6A56B] shrink-0" />
                                <span>
                                    Only active, approved, KYC-verified providers are eligible.
                                </span>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsAssignModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmAssign}
                                disabled={!selectedProviderId || actionBusy}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] disabled:opacity-50"
                            >
                                {actionBusy
                                    ? "Processing..."
                                    : assignMode === "OFFER"
                                      ? "Send Offer"
                                      : "Confirm Assignment"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reject Modal */}
            {isRejectModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 space-y-4 text-xs">
                        <div className="flex items-center gap-2 text-red-600 font-bold text-sm">
                            <XCircle className="w-4 h-4" />
                            <span>Reject Service Request</span>
                        </div>
                        <textarea
                            rows={3}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Enter mandatory rejection reason (min 5 characters)..."
                            className="w-full p-2.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43]"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setIsRejectModalOpen(false)}
                                className="px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={actionBusy || rejectReason.trim().length < 5}
                                onClick={handleRejectRequest}
                                className="px-4 py-2 rounded-lg bg-red-600 text-white font-bold disabled:opacity-50"
                            >
                                Confirm Reject
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Clarification Modal */}
            {isClarifyModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 space-y-4 text-xs">
                        <h3 className="font-bold text-sm">Request Customer Clarification</h3>
                        <textarea
                            rows={3}
                            value={clarifyNote}
                            onChange={(e) => setClarifyNote(e.target.value)}
                            placeholder="Specify what details the customer needs to clarify..."
                            className="w-full p-2.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43]"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setIsClarifyModalOpen(false)}
                                className="px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={actionBusy || clarifyNote.trim().length < 5}
                                onClick={handleClarifyRequest}
                                className="px-4 py-2 rounded-lg bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] font-bold disabled:opacity-50"
                            >
                                Send Clarification
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Linked Booking Details Modal (from real getAdminServiceRequestDetails.booking) */}
            {isBookingModalOpen && (
                <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-xs">
                    <div className="w-full max-w-xl rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-2xl overflow-hidden text-xs">
                        <div className="px-5 py-4 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <CalendarCheck className="w-4 h-4 text-[#C6A56B]" />
                                <div>
                                    <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                        Linked Booking {linkedBookingId ? `— ${linkedBookingId}` : ""}
                                    </h3>
                                    <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                        Request {selectedRequest?.offerId}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close linked booking details"
                                onClick={() => setIsBookingModalOpen(false)}
                                className="p-1.5 rounded-lg text-[#576561] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43]"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 max-h-[70vh] overflow-y-auto space-y-4">
                            {detailsLoading ? (
                                <div className="py-8 flex items-center justify-center gap-2 text-[#83918D]">
                                    <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                                    <span>Loading linked booking details...</span>
                                </div>
                            ) : detailsError ? (
                                <div
                                    role="alert"
                                    className="p-3 rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 flex items-center justify-between gap-2"
                                >
                                    <span>{detailsError}</span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            selectedRequest &&
                                            void loadRequestDetails(selectedRequest.offerId)
                                        }
                                        className="px-2.5 py-1 rounded border border-red-300 font-semibold shrink-0"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : !linkedBooking ? (
                                <p className="py-6 text-center text-[#83918D]">
                                    No booking record is linked to this service request yet.
                                </p>
                            ) : (
                                <>
                                    <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <div>
                                            <span className="text-[#83918D]">Booking Status</span>
                                            <div className="font-bold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                {String(linkedBooking.status || "—").replaceAll("_", " ")}
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-[#83918D]">Schedule</span>
                                            <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                {linkedBooking.scheduledDate} {linkedBooking.scheduledTime}
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-[#83918D]">Service</span>
                                            <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                {linkedBooking.serviceName} ({linkedBooking.category})
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-[#83918D]">Assigned Provider</span>
                                            <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                {details?.request?.providerId?.fullName ||
                                                    selectedRequest?.assignedProvider ||
                                                    "Unassigned"}
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-[#83918D]">Customer</span>
                                            <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                {linkedBooking.customerName} ({linkedBooking.customerPhone})
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-[#83918D]">Service OTP</span>
                                            <div className="font-mono font-bold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                {linkedBooking.serviceOtp || "—"}
                                            </div>
                                        </div>
                                        <div className="col-span-2">
                                            <span className="text-[#83918D]">Address</span>
                                            <div className="font-medium text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                {linkedBooking.address}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <div>
                                            <span className="text-[#83918D]">Total Amount</span>
                                            <div className="font-bold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                ₹{linkedBooking.amount ?? 0}
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-[#83918D]">Commission / Net</span>
                                            <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                ₹{linkedBooking.commission ?? 0} / ₹{linkedBooking.providerNet ?? 0}
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-[#83918D]">Payment</span>
                                            <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                                {linkedBooking.paymentMethod || "—"} · {linkedBooking.paymentStatus || "—"}
                                            </div>
                                        </div>
                                    </div>

                                    {linkedBooking.cancellation?.reason && (
                                        <div className="p-3 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300">
                                            <strong>Cancellation:</strong> {linkedBooking.cancellation.reason}
                                            {linkedBooking.cancellation.cancelledBy
                                                ? ` (by ${linkedBooking.cancellation.cancelledBy})`
                                                : ""}
                                        </div>
                                    )}

                                    {Array.isArray(linkedBooking.timeline) &&
                                        linkedBooking.timeline.length > 0 && (
                                            <div className="space-y-2">
                                                <div className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                    Booking Timeline ({linkedBooking.timeline.length})
                                                </div>
                                                <ol className="space-y-2 max-h-44 overflow-y-auto pr-1">
                                                    {linkedBooking.timeline.map(
                                                        (entry: any, idx: number) => (
                                                            <li
                                                                key={`${entry.status}-${idx}`}
                                                                className="border-l-2 border-[#C6A56B] pl-3 py-0.5"
                                                            >
                                                                <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                                                    {String(entry.status || "").replaceAll("_", " ")}
                                                                </div>
                                                                {entry.note && (
                                                                    <div className="text-[#576561] dark:text-[#B3C1BD]">
                                                                        {entry.note}
                                                                    </div>
                                                                )}
                                                            </li>
                                                        )
                                                    )}
                                                </ol>
                                            </div>
                                        )}
                                </>
                            )}
                        </div>

                        <div className="px-5 py-3 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex justify-end">
                            <button
                                type="button"
                                onClick={() => setIsBookingModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RequestsPage;
