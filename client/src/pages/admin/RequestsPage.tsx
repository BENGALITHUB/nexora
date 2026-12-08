import React, { useState, useEffect, useCallback } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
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
    adminConfirmBookingPayment,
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
} from "lucide-react";

const STATUS_FILTERS = [
    { value: "ALL", label: "All Statuses" },
    { value: "PENDING_REVIEW", label: "Pending Review" },
    { value: "APPROVED", label: "Approved (Ready for Match)" },
    { value: "MATCHING", label: "Matching" },
    { value: "OFFER_SENT", label: "Offer Sent" },
    { value: "PROVIDER_ACCEPTED", label: "Provider Accepted" },
    { value: "ASSIGNED", label: "Assigned" },
    { value: "NO_MATCH", label: "No Match" },
    { value: "NEEDS_CLARIFICATION", label: "Needs Clarification" },
    { value: "REJECTED", label: "Rejected" },
    { value: "CANCELLED", label: "Cancelled" },
    { value: "EXPIRED", label: "Expired" },
];

export const RequestsPage: React.FC = () => {
    const navigate = useNavigate();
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
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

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

    const openDetailsDrawer = async (row: Record<string, any>) => {
        const item =
            requests.find((r) => r.id === row.id) || (row as AdminServiceRequestItem);
        setSelectedRequest(item);
        setIsDrawerOpen(true);
        try {
            const full = await getAdminServiceRequestDetails(item.offerId);
            setDetails(full);
        } catch {
            setDetails(null);
        }
    };

    const refreshAll = async (offerId?: string) => {
        await loadRequests();
        if (offerId && isDrawerOpen) {
            const full = await getAdminServiceRequestDetails(offerId).catch(() => null);
            if (full) setDetails(full);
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

    const handleConfirmBookingPayment = async () => {
        const bookingId = details?.booking?.bookingId;
        if (!bookingId || !selectedRequest) return;
        setActionBusy(true);
        try {
            await adminConfirmBookingPayment(bookingId);
            showToast(
                `Payment verified for booking ${bookingId}. Provider can now finalize completion.`,
                "success"
            );
            await refreshAll(selectedRequest.offerId);
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Payment confirmation failed.",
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
    const canConfirmBookingPayment =
        Boolean(details?.booking?.bookingId) &&
        ["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED"].includes(
            String(details?.booking?.status || "").toUpperCase()
        ) &&
        !details?.booking?.adminPaymentVerified;

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Live Service Requests
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Review customer requests, run radius matching, dispatch offers, and link bookings
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => loadRequests()}
                    disabled={isLoading}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
                    <span>Refresh</span>
                </button>
            </AdminHeaderBanner>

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
                onClose={() => setIsDrawerOpen(false)}
                topActionLabel={
                    canConfirmBookingPayment
                        ? "Verify Payment"
                        : currentStatus === "PENDING_REVIEW" ||
                            currentStatus === "NEEDS_CLARIFICATION"
                          ? "Approve Request"
                          : !isTerminal
                            ? "Start / Retry Provider Matching"
                            : undefined
                }
                onTopAction={
                    canConfirmBookingPayment
                        ? () => void handleConfirmBookingPayment()
                        : currentStatus === "PENDING_REVIEW" ||
                            currentStatus === "NEEDS_CLARIFICATION"
                          ? handleApproveRequest
                          : !isTerminal
                            ? () => handleStartMatching()
                            : undefined
                }
                primaryActionLabel={!isTerminal ? "Assign Provider" : "View Bookings"}
                onPrimaryAction={
                    !isTerminal
                        ? () => {
                              setSelectedProviderId("");
                              setIsAssignModalOpen(true);
                          }
                        : () => {
                              setIsDrawerOpen(false);
                              navigate("/admin/bookings");
                          }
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
                <div className="fixed bottom-24 right-[28rem] z-[55] hidden xl:flex flex-col gap-2 bg-white dark:bg-[#131B29] p-3 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl text-xs w-64">
                    <div className="font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Workflow Controls ({selectedRequest.offerId})
                    </div>
                    <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setIsClarifyModalOpen(true)}
                        className="w-full py-1.5 px-3 rounded-xl border border-amber-500/40 text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1.5 hover:bg-amber-500/10"
                    >
                        <MessageSquareWarning className="w-3.5 h-3.5" />
                        <span>Request Clarification</span>
                    </button>
                    <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleStartMatching(2)}
                        className="w-full py-1.5 px-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] font-semibold flex items-center gap-1.5 hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]"
                    >
                        <Radar className="w-3.5 h-3.5 text-[#B69348]" />
                        <span>Retry Round 2 (5–10 km)</span>
                    </button>
                    <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleStartMatching(3)}
                        className="w-full py-1.5 px-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] font-semibold flex items-center gap-1.5 hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]"
                    >
                        <Radar className="w-3.5 h-3.5 text-[#B69348]" />
                        <span>Retry Round 3 (10–20 km)</span>
                    </button>
                    {details?.booking?.bookingId && (
                        <button
                            type="button"
                            onClick={() => {
                                setIsDrawerOpen(false);
                                navigate("/admin/bookings");
                            }}
                            className="w-full py-1.5 px-3 rounded-xl border border-[#C6A56B]/40 dark:border-[#D4AF37]/40 text-[#9E7F46] dark:text-[#E2B94B] hover:bg-[#FAF1DA] dark:hover:bg-[#C6A56B]/20 font-semibold flex items-center gap-1.5 transition-colors"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>View Booking ({details.booking.bookingId})</span>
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
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#1C1B18]/55 backdrop-blur-xs">
                    <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl max-w-lg w-full overflow-hidden">
                        <div className="p-5 space-y-3">
                            <h3 className="text-base font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                                Manual Provider Assignment — {selectedRequest?.offerId}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <div className="relative flex-1 min-w-[180px]">
                                    <Search className="w-3.5 h-3.5 text-[#8C877E] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={providerSearch}
                                        onChange={(e) => setProviderSearch(e.target.value)}
                                        placeholder="Search by name, skill, area..."
                                        className="w-full pl-8 pr-3 py-2 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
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
                                {eligibleList.length === 0 ? (
                                    <p className="text-xs text-[#8C877E] dark:text-[#94A3B8] py-6 text-center">
                                        No KYC-verified active providers match the current filter.
                                    </p>
                                ) : (
                                    eligibleList.map((prov) => (
                                        <label
                                            key={prov.id}
                                            className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                                                selectedProviderId === prov.id
                                                    ? "border-[#C6A56B] bg-[#FAF1DA] dark:bg-[#D4AF37]/20"
                                                    : "border-[#EAE6DC] dark:border-[#1E293B] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]"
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
                                                    <div className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                        {prov.name} {prov.categoryMatch ? "★" : ""}
                                                    </div>
                                                    <div className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                                        {prov.category} • {prov.area} • {prov.yearsExperience}y exp
                                                        {prov.distanceKm !== null ? ` • ${prov.distanceKm} km` : ""}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <span
                                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                                                        prov.isAvailable
                                                            ? "text-[#16A34A] bg-[#E6F4EC] dark:bg-[#16A34A]/20"
                                                            : "text-[#8C877E] bg-[#F2EFE9] dark:bg-[#192336]"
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
                                    <Send className="w-3.5 h-3.5 text-[#B69348]" />
                                    <span>Send Job Offer</span>
                                </label>
                            </div>

                            <div className="p-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EDE0C2] dark:border-[#D4AF37]/35 text-[11px] text-[#6B675E] dark:text-[#94A3B8] flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-[#B69348] shrink-0" />
                                <span>
                                    Only active, approved, KYC-verified providers are eligible.
                                </span>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsAssignModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#EAE6DC] dark:border-[#1E293B]"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmAssign}
                                disabled={!selectedProviderId || actionBusy}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] disabled:opacity-50 transition-colors"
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
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#1C1B18]/55 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 space-y-4 text-xs shadow-xl">
                        <div className="flex items-center gap-2 text-red-600 font-bold text-sm">
                            <XCircle className="w-4 h-4" />
                            <span>Reject Service Request</span>
                        </div>
                        <textarea
                            rows={3}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Enter mandatory rejection reason (min 5 characters)..."
                            className="w-full p-2.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setIsRejectModalOpen(false)}
                                className="px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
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
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#1C1B18]/55 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 space-y-4 text-xs shadow-xl">
                        <h3 className="font-bold text-sm">Request Customer Clarification</h3>
                        <textarea
                            rows={3}
                            value={clarifyNote}
                            onChange={(e) => setClarifyNote(e.target.value)}
                            placeholder="Specify what details the customer needs to clarify..."
                            className="w-full p-2.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setIsClarifyModalOpen(false)}
                                className="px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={actionBusy || clarifyNote.trim().length < 5}
                                onClick={handleClarifyRequest}
                                className="px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] font-semibold disabled:opacity-50 transition-colors"
                            >
                                Send Clarification
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RequestsPage;
