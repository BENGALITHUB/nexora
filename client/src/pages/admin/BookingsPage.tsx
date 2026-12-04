import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
    useOutletContext,
    useNavigate,
    useSearchParams,
    Link,
} from "react-router-dom";
import {
    BOOKING_STATUSES,
    getAdminServiceRequests,
    getAdminServiceRequestDetails,
    adminAssignBooking,
    type AdminServiceRequestItem,
    type AdminServiceRequestDetailsResponse,
    type AdminEligibleProviderItem,
} from "../../features/admin/adminManagementApi";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import {
    CalendarCheck,
    RefreshCw,
    ExternalLink,
    Info,
    Search,
    Loader2,
    UserCheck,
    AlertCircle,
} from "lucide-react";

const REQUEST_STATUS_FILTERS = [
    { value: "ALL", label: "All Request Statuses" },
    { value: "ASSIGNED", label: "Assigned" },
    { value: "PROVIDER_ACCEPTED", label: "Provider Accepted" },
    { value: "IN_PROGRESS", label: "In Progress" },
    { value: "COMPLETED", label: "Completed" },
    { value: "CUSTOMER_CONFIRMED", label: "Customer Confirmed" },
    { value: "CANCELLED", label: "Cancelled" },
];

const ACTIVE_BOOKING_STATUSES = new Set([
    "REQUESTED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ACCEPTED",
    "PROVIDER_EN_ROUTE",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
]);

const COMPLETED_BOOKING_STATUSES = new Set([
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
]);

const TERMINAL_REASSIGN_BLOCKED = new Set([
    "CANCELLED",
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
]);

export const BookingsPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [requests, setRequests] = useState<AdminServiceRequestItem[]>([]);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(25);
    const [totalRequests, setTotalRequests] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [selectedRow, setSelectedRow] =
        useState<AdminServiceRequestItem | null>(null);
    const [details, setDetails] =
        useState<AdminServiceRequestDetailsResponse | null>(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState<string | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

    // Provider reassignment modal (via POST /admin/bookings/:bookingId/assign)
    const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
    const [providerSearch, setProviderSearch] = useState("");
    const [selectedProviderId, setSelectedProviderId] = useState("");
    const [reassignReason, setReassignReason] = useState("");
    const [reassignBusy, setReassignBusy] = useState(false);

    useEffect(() => {
        const timer = window.setTimeout(
            () => setDebouncedSearch(searchQuery.trim()),
            300
        );
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    const loadLinkedBookings = useCallback(async () => {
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
            setTotalRequests(data.pagination.totalCount);
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Failed to load linked bookings from server.";
            setLoadError(msg);
            showToast(msg, "error");
        } finally {
            setIsLoading(false);
        }
    }, [page, pageSize, debouncedSearch, statusFilter, showToast]);

    useEffect(() => {
        void loadLinkedBookings();
    }, [loadLinkedBookings]);

    const loadBookingDetails = useCallback(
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
                        : "Failed to load linked booking details.";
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

    // Support deep-linking from ?offerId=...
    useEffect(() => {
        const deepOfferId = searchParams.get("offerId");
        if (!deepOfferId) return;
        setIsDrawerOpen(true);
        void loadBookingDetails(deepOfferId).then((full) => {
            if (full?.request) {
                setSelectedRow((prev) =>
                    prev && prev.offerId === deepOfferId
                        ? prev
                        : {
                              id: full.request.offerId,
                              offerId: full.request.offerId,
                              customer:
                                  full.booking?.customerName ||
                                  full.request.customerName ||
                                  "Customer",
                              customerPhone:
                                  full.booking?.customerPhone ||
                                  full.request.customerPhone ||
                                  "",
                              category:
                                  full.booking?.category ||
                                  full.request.category ||
                                  "",
                              service:
                                  full.booking?.serviceName ||
                                  full.request.serviceName ||
                                  "",
                              description: full.request.description || "",
                              urgency: full.request.urgency || "TODAY",
                              location:
                                  full.booking?.address ||
                                  full.request.address ||
                                  "",
                              date: full.booking
                                  ? `${full.booking.scheduledDate} ${full.booking.scheduledTime}`.trim()
                                  : `${full.request.requestedDate || ""} ${full.request.preferredTime || ""}`.trim(),
                              budget: full.booking?.amount
                                  ? `₹${full.booking.amount}`
                                  : "Not specified",
                              reviewStatus:
                                  full.request.reviewStatus || "APPROVED",
                              matchingStatus:
                                  full.request.dispatchStatus || "ASSIGNED",
                              assignedProvider:
                                  full.request.providerId?.fullName ||
                                  "Unassigned",
                              bookingId: full.booking?.bookingId || "",
                              bookingStatus: full.booking?.status || "",
                              radiusTierKm:
                                  full.request.matchingMeta?.radiusTierKm ?? 10,
                              createdAt: full.request.createdAt || "",
                          }
                );
            }
        });
    }, [searchParams, loadBookingDetails]);

    const linkedBookings = useMemo(
        () => requests.filter((r) => Boolean(r.bookingId)),
        [requests]
    );

    const kpiCounts = useMemo(() => {
        let active = 0;
        let completed = 0;
        let cancelled = 0;
        for (const item of linkedBookings) {
            const st = String(item.bookingStatus || "").toUpperCase();
            if (ACTIVE_BOOKING_STATUSES.has(st)) active += 1;
            else if (COMPLETED_BOOKING_STATUSES.has(st)) completed += 1;
            else if (st === "CANCELLED") cancelled += 1;
        }
        return {
            totalInView: linkedBookings.length,
            active,
            completed,
            cancelled,
        };
    }, [linkedBookings]);

    const columns = [
        { key: "bookingId", label: "Booking ID", isMono: true },
        { key: "offerId", label: "Request ID", isMono: true },
        { key: "customer", label: "Customer" },
        { key: "assignedProvider", label: "Technician" },
        { key: "service", label: "Service Item" },
        { key: "date", label: "Scheduled Window" },
        { key: "budget", label: "Budget / Amount" },
        { key: "bookingStatus", label: "Booking Stage" },
    ];

    const handleInspect = async (row: Record<string, any>) => {
        const item =
            linkedBookings.find((r) => r.offerId === row.offerId) ||
            (row as AdminServiceRequestItem);
        setSelectedRow(item);
        setDetails(null);
        setDetailsError(null);
        setIsDrawerOpen(true);
        await loadBookingDetails(item.offerId);
    };

    const handleExportCsv = () => {
        if (!linkedBookings.length) {
            showToast("No linked bookings to export.", "info");
            return;
        }
        const headers = [
            "Booking ID",
            "Request ID",
            "Customer",
            "Customer Phone",
            "Technician",
            "Category",
            "Service",
            "Schedule",
            "Location",
            "Booking Status",
            "Request Status",
        ];
        const rows = linkedBookings.map((b) => [
            `"${b.bookingId || ""}"`,
            `"${b.offerId}"`,
            `"${b.customer.replace(/"/g, '""')}"`,
            `"${b.customerPhone}"`,
            `"${b.assignedProvider.replace(/"/g, '""')}"`,
            `"${b.category}"`,
            `"${b.service.replace(/"/g, '""')}"`,
            `"${b.date}"`,
            `"${b.location.replace(/"/g, '""')}"`,
            `"${b.bookingStatus || "UNKNOWN"}"`,
            `"${b.matchingStatus}"`,
        ]);
        const csv =
            "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((x) => x.join(","))].join("\n");
        const link = document.createElement("a");
        link.href = encodeURI(csv);
        link.download = `nexora_linked_bookings_${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(
            `Exported ${linkedBookings.length} linked booking(s) to CSV.`,
            "info"
        );
    };

    const handleConfirmReassign = async () => {
        const bookingId =
            details?.booking?.bookingId || selectedRow?.bookingId || "";
        if (!bookingId || !selectedProviderId) return;
        setReassignBusy(true);
        try {
            await adminAssignBooking(bookingId, {
                providerId: selectedProviderId,
                reason: reassignReason.trim() || undefined,
            });
            showToast(
                `Provider assigned to booking ${bookingId}.`,
                "success"
            );
            setIsReassignModalOpen(false);
            setReassignReason("");
            await loadLinkedBookings();
            if (selectedRow) {
                await loadBookingDetails(selectedRow.offerId);
            }
        } catch (err) {
            showToast(
                err instanceof Error
                    ? err.message
                    : "Booking provider assignment failed.",
                "error"
            );
        } finally {
            setReassignBusy(false);
        }
    };

    const eligibleList: AdminEligibleProviderItem[] = (
        details?.eligibleProviders || []
    ).filter((p) => {
        if (!providerSearch.trim()) return true;
        const q = providerSearch.toLowerCase();
        return (
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.area.toLowerCase().includes(q) ||
            p.skills.some((s) => s.toLowerCase().includes(q))
        );
    });

    const liveBooking = details?.booking || null;
    const currentBookingStatus = String(
        liveBooking?.status || selectedRow?.bookingStatus || ""
    );
    const canReassignBooking =
        Boolean(liveBooking?.bookingId || selectedRow?.bookingId) &&
        !TERMINAL_REASSIGN_BLOCKED.has(currentBookingStatus.toUpperCase());

    const drawerData =
        selectedRow || liveBooking
            ? {
                  ...(selectedRow || {}),
                  ...(liveBooking
                      ? {
                            bookingId: liveBooking.bookingId,
                            bookingStatus: liveBooking.status,
                            scheduledDate: liveBooking.scheduledDate,
                            scheduledTime: liveBooking.scheduledTime,
                            amount:
                                liveBooking.amount !== undefined
                                    ? `₹${liveBooking.amount}`
                                    : undefined,
                            commission:
                                liveBooking.commission !== undefined
                                    ? `₹${liveBooking.commission}`
                                    : undefined,
                            providerNet:
                                liveBooking.providerNet !== undefined
                                    ? `₹${liveBooking.providerNet}`
                                    : undefined,
                            paymentMethod: liveBooking.paymentMethod,
                            paymentStatus: liveBooking.paymentStatus,
                            settlementStatus: liveBooking.settlementStatus,
                            serviceOtp: liveBooking.serviceOtp,
                            transactionRef: liveBooking.transactionRef,
                            address: liveBooking.address,
                        }
                      : {}),
              }
            : null;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Bookings &amp; Job Lifecycle
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Live linked bookings retrieved from MongoDB Service Requests
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        to="/admin/requests"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]"
                    >
                        <ExternalLink className="w-3.5 h-3.5 text-[#C6A56B]" />
                        <span>Service Requests</span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => void loadLinkedBookings()}
                        disabled={isLoading}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]"
                    >
                        <RefreshCw
                            className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
                        />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {/* Scope Notice */}
            <div className="p-3 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#101F30] text-xs text-[#576561] dark:text-[#B3C1BD] flex items-start gap-2">
                <Info className="w-4 h-4 text-[#C6A56B] shrink-0 mt-0.5" />
                <span>
                    Displaying bookings linked to Service Requests returned by{" "}
                    <code className="font-mono text-[11px]">
                        getAdminServiceRequests
                    </code>
                    . Standalone bookings without a linked service request,
                    SMS reminder dispatch, and GST tax invoice generation are
                    not available on current admin backend endpoints.
                </span>
            </div>

            {/* Live KPI Stats derived strictly from retrieved records */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Linked Bookings (Page)"
                    value={String(kpiCounts.totalInView)}
                    change={`${totalRequests} total service requests`}
                    isPositive={true}
                    icon="CalendarCheck"
                    subtext="Retrieved from Service Requests"
                />
                <StatCard
                    title="Active Execution"
                    value={String(kpiCounts.active)}
                    change="Assigned through Started"
                    isPositive={true}
                    icon="Clock"
                    subtext="In current page view"
                />
                <StatCard
                    title="Completed & Confirmed"
                    value={String(kpiCounts.completed)}
                    change="Completed / Paid / Rated"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="In current page view"
                />
                <StatCard
                    title="Cancelled"
                    value={String(kpiCounts.cancelled)}
                    change="Booking status CANCELLED"
                    isPositive={kpiCounts.cancelled === 0}
                    icon="XCircle"
                    subtext="In current page view"
                />
            </div>

            {/* 11-Stage Lifecycle Visual Pipeline (synced with backend BOOKING_STATUSES) */}
            <div className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-3 transition-colors">
                <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-2">
                    <h3 className="font-headline font-bold text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wide flex items-center gap-2">
                        <CalendarCheck className="w-4 h-4 text-[#C6A56B]" />
                        NEXORA 11-Stage Booking Execution Architecture
                    </h3>
                    <span className="text-[11px] text-[#83918D] font-medium hidden sm:inline">
                        Synced with backend BOOKING_STATUSES
                    </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-11 gap-1.5 text-center pt-2">
                    {BOOKING_STATUSES.map((status, index) => (
                        <div
                            key={status}
                            className={`p-2 rounded-lg border text-[11px] flex flex-col justify-between ${
                                status === "CANCELLED"
                                    ? "border-[#FEE2E2] dark:border-[#DC2626]/30 bg-[#FFF5F5] dark:bg-[#DC2626]/10 text-[#DC2626] dark:text-[#F87171]"
                                    : "border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1]"
                            }`}
                        >
                            <span className="font-bold text-[10px] text-[#83918D]">
                                {status === "CANCELLED"
                                    ? "ALT"
                                    : String(index + 1).padStart(2, "0")}
                            </span>
                            <span
                                className="font-semibold truncate mt-1 text-[10px]"
                                title={status}
                            >
                                {status.replace(/_/g, " ")}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Live Linked Bookings Table */}
            <DataTable
                title="Linked Bookings Ledger"
                subtitle="Bookings linked to Service Requests in MongoDB"
                columns={columns}
                rows={linkedBookings}
                getRowId={(row) => String(row.bookingId || row.offerId)}
                loading={isLoading}
                error={loadError}
                onRetry={loadLinkedBookings}
                filterOptions={REQUEST_STATUS_FILTERS}
                serverPagination={{
                    page,
                    pageSize,
                    totalRecords: totalRequests,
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
                onInspect={handleInspect}
                onExport={handleExportCsv}
                actionLabel="Inspect Job"
            />

            {/* Detail Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Booking Dossier & Lifecycle"
                subtitle={`Booking Ref: ${liveBooking?.bookingId || selectedRow?.bookingId || ""}`}
                data={drawerData}
                type="booking"
                loading={detailsLoading}
                error={detailsError}
                onRetry={() => {
                    const id =
                        selectedRow?.offerId || searchParams.get("offerId");
                    if (id) void loadBookingDetails(id);
                }}
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel={
                    canReassignBooking
                        ? "Reassign Provider"
                        : "Open Service Requests"
                }
                onPrimaryAction={
                    canReassignBooking
                        ? () => {
                              setSelectedProviderId("");
                              setReassignReason("");
                              setIsReassignModalOpen(true);
                          }
                        : () => {
                              setIsDrawerOpen(false);
                              navigate("/admin/requests");
                          }
                }
                secondaryActionLabel={
                    canReassignBooking ? "Open Service Requests" : undefined
                }
                onSecondaryAction={
                    canReassignBooking
                        ? () => {
                              setIsDrawerOpen(false);
                              navigate("/admin/requests");
                          }
                        : undefined
                }
            />

            {/* Booking Provider Reassignment Modal */}
            {isReassignModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A1420]/65 backdrop-blur-xs">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-lg w-full overflow-hidden">
                        <div className="p-5 space-y-3">
                            <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Assign Provider to Booking —{" "}
                                {liveBooking?.bookingId ||
                                    selectedRow?.bookingId}
                            </h3>
                            <div className="relative text-xs">
                                <Search className="w-3.5 h-3.5 text-[#83918D] absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    value={providerSearch}
                                    onChange={(e) =>
                                        setProviderSearch(e.target.value)
                                    }
                                    placeholder="Search eligible providers by name, skill, area..."
                                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43]"
                                />
                            </div>

                            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                {detailsLoading ? (
                                    <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#83918D]">
                                        <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                                        <span>
                                            Loading eligible providers...
                                        </span>
                                    </div>
                                ) : eligibleList.length === 0 ? (
                                    <p className="text-xs text-[#83918D] py-6 text-center">
                                        No KYC-verified active providers match
                                        the current filter.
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
                                                    name="bookingProviderSelect"
                                                    value={prov.id}
                                                    checked={
                                                        selectedProviderId ===
                                                        prov.id
                                                    }
                                                    onChange={() =>
                                                        setSelectedProviderId(
                                                            prov.id
                                                        )
                                                    }
                                                    className="accent-[#C6A56B]"
                                                />
                                                <div>
                                                    <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                        {prov.name}
                                                    </div>
                                                    <div className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                                        {prov.category} •{" "}
                                                        {prov.area}
                                                        {prov.distanceKm !==
                                                        null
                                                            ? ` • ${prov.distanceKm} km`
                                                            : ""}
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
                                                    {prov.isAvailable
                                                        ? "AVAILABLE"
                                                        : "OFFLINE"}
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

                            <input
                                type="text"
                                value={reassignReason}
                                onChange={(e) =>
                                    setReassignReason(e.target.value)
                                }
                                placeholder="Optional assignment reason for audit log..."
                                className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43] text-xs"
                            />

                            <div className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-[11px] text-[#576561] dark:text-[#B3C1BD] flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-[#C6A56B] shrink-0" />
                                <span>
                                    Enforces ProviderScheduleGuard conflict
                                    checks on the backend.
                                </span>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setIsReassignModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleConfirmReassign()}
                                disabled={!selectedProviderId || reassignBusy}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] disabled:opacity-50 inline-flex items-center gap-1.5"
                            >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>
                                    {reassignBusy
                                        ? "Assigning..."
                                        : "Confirm Assignment"}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BookingsPage;
