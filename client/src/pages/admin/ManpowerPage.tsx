import React, { useState, useEffect, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import AdminManpowerWorkSiteMap from "../../components/admin/AdminManpowerWorkSiteMap";
import {
    fetchAdminManpowerStats,
    fetchAdminManpowerDirectory,
    fetchAdminManpowerDossier,
    reviewAdminManpowerRequirement,
    fetchEligibleWorkersForRequirement,
    sendManpowerOffers,
    confirmManpowerCrew,
    assignManpowerSupervisor,
    dispatchManpowerCrew,
    adminBulkManpowerAction,
    downloadManpowerPdf,
    type AdminManpowerStats,
    type ManpowerRequirementRecord,
    type ManpowerDossierResponse,
    type EligibleWorkerItem,
    type EligibleSupervisorItem,
} from "../../features/manpower/manpowerApi";
import {
    Users,
    Calendar,
    MapPin,
    BadgeIndianRupee,
    X,
    CheckCircle2,
    XCircle,
    MessageSquareWarning,
    Send,
    Truck,
    ShieldCheck,
    FileDown,
    Loader2,
    RefreshCw,
} from "lucide-react";

const STATUS_FILTER_OPTIONS = [
    { label: "All Statuses", value: "ALL" },
    { label: "Pending Review", value: "PENDING_REVIEW" },
    { label: "Approved", value: "APPROVED" },
    { label: "Sourcing Workers", value: "SOURCING" },
    { label: "Partially Assigned", value: "PARTIALLY_ASSIGNED" },
    { label: "Assigned", value: "ASSIGNED" },
    { label: "In Progress", value: "IN_PROGRESS" },
    { label: "Completed", value: "COMPLETED" },
    { label: "Needs Clarification", value: "NEEDS_CLARIFICATION" },
    { label: "Rejected", value: "REJECTED" },
    { label: "Cancelled", value: "CANCELLED" },
];

export const ManpowerPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [stats, setStats] = useState<AdminManpowerStats | null>(null);
    const [items, setItems] = useState<ManpowerRequirementRecord[]>([]);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    // Dossier Drawer state
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [dossierLoading, setDossierLoading] = useState(false);
    const [dossier, setDossier] = useState<ManpowerDossierResponse | null>(null);

    // Review modals
    const [rejectReason, setRejectReason] = useState("");
    const [isRejectOpen, setIsRejectOpen] = useState(false);
    const [clarifyNote, setClarifyNote] = useState("");
    const [isClarifyOpen, setIsClarifyOpen] = useState(false);
    const [actionBusy, setActionBusy] = useState(false);

    // Worker Dispatch / Sourcing modal
    const [isCrewModalOpen, setIsCrewModalOpen] = useState(false);
    const [eligibleWorkers, setEligibleWorkers] = useState<EligibleWorkerItem[]>([]);
    const [eligibleSupervisors, setEligibleSupervisors] = useState<EligibleSupervisorItem[]>([]);
    const [selectedWorkerIds, setSelectedWorkerIds] = useState<string[]>([]);
    const [crewRoundFilter, setCrewRoundFilter] = useState<1 | 2 | 3 | undefined>(undefined);
    const [loadingWorkers, setLoadingWorkers] = useState(false);

    // Supervisor modal
    const [isSupervisorModalOpen, setIsSupervisorModalOpen] = useState(false);
    const [supervisorId, setSupervisorId] = useState("");
    const [supervisorResp, setSupervisorResp] = useState(
        "On-site crew coordination, attendance verification, and safety compliance"
    );
    const [shareContact, setShareContact] = useState(true);

    useEffect(() => {
        const timer = window.setTimeout(
            () => setDebouncedSearch(searchQuery.trim()),
            300
        );
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    const loadAll = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const [statsRes, dirRes] = await Promise.all([
                fetchAdminManpowerStats(),
                fetchAdminManpowerDirectory({
                    page,
                    limit: pageSize,
                    search: debouncedSearch || undefined,
                    status: statusFilter,
                }),
            ]);
            setStats(statsRes);
            setItems(dirRes.items);
            setTotalRecords(dirRes.pagination.totalCount);
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Failed to load manpower requirements.";
            setLoadError(msg);
            showToast(msg, "error");
        } finally {
            setIsLoading(false);
        }
    }, [page, pageSize, debouncedSearch, statusFilter, showToast]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const openDossier = async (requirementId: string) => {
        setIsDrawerOpen(true);
        setDossierLoading(true);
        try {
            const data = await fetchAdminManpowerDossier(requirementId);
            setDossier(data);
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to load dossier.",
                "error"
            );
            setIsDrawerOpen(false);
        } finally {
            setDossierLoading(false);
        }
    };

    const refreshActiveDossier = async (requirementId: string) => {
        const data = await fetchAdminManpowerDossier(requirementId);
        setDossier(data);
        await loadAll();
    };

    const handleApprove = async () => {
        if (!dossier) return;
        setActionBusy(true);
        try {
            await reviewAdminManpowerRequirement(dossier.requirement.requirementId, {
                decision: "APPROVED",
                remarks: "Approved by Admin Operations for worker sourcing.",
            });
            showToast(
                `Requirement ${dossier.requirement.requirementId} approved!`,
                "success"
            );
            await refreshActiveDossier(dossier.requirement.requirementId);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Approval failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleReject = async () => {
        if (!dossier || rejectReason.trim().length < 5) {
            showToast("Enter a rejection reason (minimum 5 characters).", "error");
            return;
        }
        setActionBusy(true);
        try {
            await reviewAdminManpowerRequirement(dossier.requirement.requirementId, {
                decision: "REJECTED",
                reason: rejectReason.trim(),
            });
            setIsRejectOpen(false);
            setRejectReason("");
            showToast(
                `Requirement ${dossier.requirement.requirementId} rejected.`,
                "info"
            );
            await refreshActiveDossier(dossier.requirement.requirementId);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Rejection failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleClarify = async () => {
        if (!dossier || clarifyNote.trim().length < 5) {
            showToast("Enter clarification details (minimum 5 characters).", "error");
            return;
        }
        setActionBusy(true);
        try {
            await reviewAdminManpowerRequirement(dossier.requirement.requirementId, {
                decision: "NEEDS_CLARIFICATION",
                reason: clarifyNote.trim(),
            });
            setIsClarifyOpen(false);
            setClarifyNote("");
            showToast("Clarification request sent to customer.", "info");
            await refreshActiveDossier(dossier.requirement.requirementId);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Action failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const openCrewSourcingModal = async (
        requirementId: string,
        roundOverride?: 1 | 2 | 3 | undefined
    ) => {
        setIsCrewModalOpen(true);
        setLoadingWorkers(true);
        setSelectedWorkerIds([]);
        if (roundOverride === undefined) {
            setCrewRoundFilter(undefined);
        }
        try {
            const res = await fetchEligibleWorkersForRequirement(requirementId, {
                round: roundOverride,
            });
            setEligibleWorkers(res.eligibleWorkers);
            setEligibleSupervisors(res.eligibleSupervisors);
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to fetch eligible workers.",
                "error"
            );
            setIsCrewModalOpen(false);
        } finally {
            setLoadingWorkers(false);
        }
    };

    const openSupervisorModal = async (requirementId: string) => {
        setIsSupervisorModalOpen(true);
        try {
            const res = await fetchEligibleWorkersForRequirement(requirementId);
            setEligibleSupervisors(res.eligibleSupervisors);
            if (res.eligibleSupervisors.length > 0 && !supervisorId) {
                setSupervisorId(res.eligibleSupervisors[0].id);
            }
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to load supervisors.",
                "error"
            );
            setIsSupervisorModalOpen(false);
        }
    };

    const handleSendOffers = async () => {
        if (!dossier || selectedWorkerIds.length === 0) return;
        setActionBusy(true);
        try {
            await sendManpowerOffers(
                dossier.requirement.requirementId,
                selectedWorkerIds,
                dossier.requirement.dailyWagePerWorker
            );
            showToast(`Sent offers to ${selectedWorkerIds.length} worker(s).`, "success");
            await refreshActiveDossier(dossier.requirement.requirementId);
            await openCrewSourcingModal(dossier.requirement.requirementId);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to send offers.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleConfirmCrew = async () => {
        if (!dossier || selectedWorkerIds.length === 0) return;
        setActionBusy(true);
        try {
            await confirmManpowerCrew(
                dossier.requirement.requirementId,
                selectedWorkerIds
            );
            showToast("Selected crew confirmed and assigned!", "success");
            setIsCrewModalOpen(false);
            await refreshActiveDossier(dossier.requirement.requirementId);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to confirm crew.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleDispatch = async () => {
        if (!dossier) return;
        setActionBusy(true);
        try {
            await dispatchManpowerCrew(dossier.requirement.requirementId);
            showToast(
                `Verified crew dispatched for ${dossier.requirement.requirementId}!`,
                "success"
            );
            await refreshActiveDossier(dossier.requirement.requirementId);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Dispatch failed.", "error");
        } finally {
            setActionBusy(false);
        }
    };

    const handleAssignSupervisor = async () => {
        if (!dossier || !supervisorId) return;
        setActionBusy(true);
        try {
            await assignManpowerSupervisor(dossier.requirement.requirementId, {
                supervisorId,
                responsibilities: supervisorResp,
                shareContactWithCustomer: shareContact,
            });
            setIsSupervisorModalOpen(false);
            showToast("Field supervisor assigned.", "success");
            await refreshActiveDossier(dossier.requirement.requirementId);
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to assign supervisor.",
                "error"
            );
        } finally {
            setActionBusy(false);
        }
    };

    const handleExportCsv = () => {
        if (!items.length) {
            showToast("No manpower records to export.", "info");
            return;
        }
        const headers = [
            "Requirement ID",
            "Client",
            "Work Title",
            "Category",
            "Workers",
            "Assigned",
            "Location",
            "Start Date",
            "Duration Days",
            "Budget",
            "Status",
        ];
        const rows = items.map((r) => [
            `"${r.requirementId}"`,
            `"${r.customerName.replace(/"/g, '""')}"`,
            `"${(r.workTitle || r.workType).replace(/"/g, '""')}"`,
            `"${(r.category || "").replace(/"/g, '""')}"`,
            `"${r.numWorkers}"`,
            `"${r.assignedWorkersCount ?? 0}"`,
            `"${r.address.replace(/"/g, '""')}"`,
            `"${r.requiredDate}"`,
            `"${r.durationDays}"`,
            `"${r.budgetEstimated}"`,
            `"${r.status}"`,
        ]);
        const csv =
            "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((x) => x.join(","))].join("\n");
        const link = document.createElement("a");
        link.href = encodeURI(csv);
        link.download = `nexora_manpower_directory_${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`Exported ${items.length} manpower records.`, "info");
    };

    const columns = [
        { key: "id", label: "Requirement ID", isMono: true },
        { key: "customer", label: "Commercial Client" },
        { key: "workType", label: "Nature of Manpower" },
        { key: "workersNeeded", label: "Workers (Assigned)" },
        { key: "location", label: "Work Site" },
        { key: "duration", label: "Contract Duration" },
        { key: "budget", label: "Client Budget (₹)" },
        { key: "status", label: "Fulfillment" },
    ];

    const tableRows = items.map((r) => ({
        id: r.requirementId,
        customer: r.customerName,
        workType: r.workTitle || r.workType,
        workersNeeded: `${r.numWorkers} (${r.assignedWorkersCount ?? 0} assigned)`,
        location: `${r.address}, ${r.city}`,
        duration: `${r.requiredDate} • ${r.durationDays}d`,
        budget: `₹${(r.budgetEstimated || 0).toLocaleString("en-IN")}`,
        status: r.status,
        _raw: r,
    }));

    const activeReq = dossier?.requirement;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Bulk Manpower &amp; Labour Desk
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Review customer requisitions, source verified workers, assign supervisors, and dispatch crews
                    </p>
                </div>

                <button
                    type="button"
                    onClick={loadAll}
                    disabled={isLoading}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]"
                >
                    <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
                    <span>Refresh</span>
                </button>
            </div>

            {/* Live KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Active Contracts"
                    value={String(stats?.activeContracts ?? 0)}
                    change={`${stats?.pendingRequirements ?? 0} pending • ${stats?.partiallyAssigned ?? 0} partial`}
                    isPositive={(stats?.pendingRequirements ?? 0) === 0}
                    icon="Briefcase"
                    subtext={`${stats?.totalWorkersRequested ?? 0} total workers requested`}
                />
                <StatCard
                    title="Total Deployed Today"
                    value={`${stats?.totalDeployedToday ?? 0} Labourers`}
                    change="Active on-site assignments"
                    isPositive={(stats?.totalDeployedToday ?? 0) > 0}
                    icon="Users"
                    subtext="Verified & dispatched today"
                />
                <StatCard
                    title="Average Daily Wage"
                    value={`₹${(stats?.averageDailyWage ?? 0).toLocaleString("en-IN")} / Day`}
                    change="Across active requisitions"
                    isPositive={true}
                    icon="BadgeIndianRupee"
                    subtext="Per-worker daily rate"
                />
                <StatCard
                    title="Manpower GMV"
                    value={`₹${(stats?.manpowerGmvEstimated ?? 0).toLocaleString("en-IN")}`}
                    change={`₹${(stats?.manpowerGmvCompleted ?? 0).toLocaleString("en-IN")} completed`}
                    isPositive={(stats?.manpowerGmvCompleted ?? 0) > 0}
                    icon="TrendingUp"
                    subtext="Estimated vs completed value"
                />
            </div>

            {/* Work-Site Map & Geographic Analytics */}
            <AdminManpowerWorkSiteMap
                requirements={items}
                onOpenDossier={(reqId) => void refreshActiveDossier(reqId)}
                onOpenCrewModal={async (reqId) => {
                    await refreshActiveDossier(reqId);
                    await openCrewSourcingModal(reqId);
                }}
            />

            {/* Recent Requirement Cards Preview */}
            {items.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {items.slice(0, 4).map((req) => (
                        <div
                            key={req.requirementId}
                            className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-3 hover:border-[#C6A56B]/40 transition-colors"
                        >
                            <div className="flex items-center justify-between">
                                <span className="font-mono text-xs font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                    {req.requirementId}
                                </span>
                                <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]">
                                    {req.status}
                                </span>
                            </div>

                            <div>
                                <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                    {req.workTitle || req.workType}
                                </h3>
                                <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                                    Client: <strong className="text-[#101F30] dark:text-[#F8F6F1]">{req.customerName}</strong>
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E9E5DD]/60 dark:border-[#1E344F]/60 text-xs">
                                <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#B3C1BD]">
                                    <Users className="w-3.5 h-3.5 text-[#C6A56B]" />
                                    <span>
                                        {req.assignedWorkersCount ?? 0}/{req.numWorkers} Workers
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#B3C1BD]">
                                    <Calendar className="w-3.5 h-3.5 text-[#C6A56B]" />
                                    <span>{req.requiredDate} ({req.durationDays}d)</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#B3C1BD] truncate">
                                    <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                    <span className="truncate">{req.address}</span>
                                </div>
                                <div className="flex items-center gap-1.5 font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                    <BadgeIndianRupee className="w-3.5 h-3.5" />
                                    <span>₹{(req.budgetEstimated || 0).toLocaleString("en-IN")}</span>
                                </div>
                            </div>

                            <div className="pt-2 flex justify-end">
                                <button
                                    onClick={() => openDossier(req.requirementId)}
                                    className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797] hover:underline"
                                >
                                    Inspect &amp; Manage →
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Commercial Contracts Directory */}
            <DataTable
                title="Commercial Contracts Directory"
                subtitle="Live MongoDB manpower requisitions, crew sourcing, and fulfillment status"
                columns={columns}
                rows={tableRows}
                getRowId={(row) => String(row.id)}
                loading={isLoading}
                error={loadError}
                onRetry={loadAll}
                filterOptions={STATUS_FILTER_OPTIONS}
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
                bulkActions={[
                    {
                        label: "Bulk Approve",
                        onClick: async (_rows, ids) => {
                            await adminBulkManpowerAction(ids, "APPROVED");
                            showToast(`Bulk approved ${ids.length} requirement(s).`, "success");
                            await loadAll();
                        },
                    },
                ]}
                onInspect={(row) => openDossier(String(row.id))}
                onExport={handleExportCsv}
                actionLabel="View Dossier"
            />

            {/* CLIENT DOSSIER DRAWER */}
            {isDrawerOpen && (
                <div className="fixed inset-0 z-50 overflow-hidden">
                    <div
                        onClick={() => setIsDrawerOpen(false)}
                        className="absolute inset-0 bg-[#0A1420]/65 backdrop-blur-xs"
                    />
                    <div className="fixed inset-y-0 right-0 max-w-full flex pl-8">
                        <div className="w-screen max-w-xl bg-white dark:bg-[#101F30] border-l border-[#E9E5DD] dark:border-[#1E344F] shadow-xl flex flex-col">
                            {/* Drawer Header */}
                            <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between bg-[#FAF8F5] dark:bg-[#0A1420]">
                                <div>
                                    <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                        Client Dossier &amp; Manpower Dispatch
                                    </h3>
                                    <p className="text-xs text-[#83918D]">
                                        {activeReq?.requirementId || "Loading..."}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setIsDrawerOpen(false)}
                                    className="p-1.5 rounded-lg text-[#83918D] hover:text-[#101F30] dark:hover:text-white"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Drawer Body */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                                {dossierLoading || !activeReq ? (
                                    <div className="flex items-center justify-center py-20 gap-2 text-[#83918D]">
                                        <Loader2 className="w-5 h-5 animate-spin text-[#C6A56B]" />
                                        <span>Loading complete dossier…</span>
                                    </div>
                                ) : (
                                    <>
                                        {/* Summary Header */}
                                        <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                                    {activeReq.requirementId}
                                                </span>
                                                <span className="px-2.5 py-0.5 rounded-full font-bold bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797]">
                                                    {activeReq.status}
                                                </span>
                                            </div>
                                            <div className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                {activeReq.workTitle || activeReq.workType}
                                            </div>
                                            <div className="text-[#576561] dark:text-[#B3C1BD]">
                                                {activeReq.description}
                                            </div>
                                        </div>

                                        {/* Review Actions */}
                                        {["PENDING_REVIEW", "SUBMITTED", "UNDER_REVIEW", "NEEDS_CLARIFICATION"].includes(
                                            activeReq.status
                                        ) && (
                                            <div className="p-4 rounded-xl border border-[#C6A56B]/40 bg-[#C6A56B]/5 space-y-3">
                                                <div className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                    Administrative Review Decision
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={actionBusy}
                                                        onClick={handleApprove}
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                                    >
                                                        <CheckCircle2 className="w-4 h-4" />
                                                        <span>Approve for Sourcing</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={actionBusy}
                                                        onClick={() => setIsClarifyOpen(true)}
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-400 font-bold hover:bg-amber-500/10"
                                                    >
                                                        <MessageSquareWarning className="w-4 h-4" />
                                                        <span>Request Clarification</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={actionBusy}
                                                        onClick={() => setIsRejectOpen(true)}
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-500/40 text-red-600 font-bold hover:bg-red-500/10"
                                                    >
                                                        <XCircle className="w-4 h-4" />
                                                        <span>Reject</span>
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Customer & Site Info */}
                                        <div className="grid grid-cols-2 gap-3 p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                                            <div>
                                                <span className="text-[#83918D] block">Client Name</span>
                                                <span className="font-bold">{activeReq.customerName}</span>
                                            </div>
                                            <div>
                                                <span className="text-[#83918D] block">Client Phone</span>
                                                <span className="font-mono font-bold">{activeReq.customerPhone}</span>
                                            </div>
                                            <div className="col-span-2">
                                                <span className="text-[#83918D] block">Work Site</span>
                                                <span className="font-semibold">
                                                    {activeReq.address}, {activeReq.city} - {activeReq.pinCode}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[#83918D] block">Schedule</span>
                                                <span className="font-semibold">
                                                    {activeReq.requiredDate} ({activeReq.durationDays}d) • {activeReq.workingHours}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[#83918D] block">Wage / Budget</span>
                                                <span className="font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                                    ₹{activeReq.dailyWagePerWorker}/day • ₹{activeReq.budgetEstimated?.toLocaleString("en-IN")}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Field Supervisor Section */}
                                        <div className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                                            <div className="flex items-center justify-between">
                                                <div className="font-bold flex items-center gap-1.5">
                                                    <ShieldCheck className="w-4 h-4 text-[#C6A56B]" />
                                                    <span>Assigned Field Supervisor</span>
                                                </div>
                                                {!["REJECTED", "CANCELLED", "COMPLETED"].includes(activeReq.status) && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openSupervisorModal(activeReq.requirementId)}
                                                        className="text-xs font-bold text-[#9E7F46] dark:text-[#E0C797] hover:underline"
                                                    >
                                                        {activeReq.supervisor?.name ? "Reassign" : "+ Assign Supervisor"}
                                                    </button>
                                                )}
                                            </div>
                                            {activeReq.supervisor?.name ? (
                                                <div className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                                    <strong className="text-[#101F30] dark:text-[#F8F6F1]">
                                                        {activeReq.supervisor.name}
                                                    </strong>{" "}
                                                    ({activeReq.supervisor.phone}) — {activeReq.supervisor.responsibilities}
                                                </div>
                                            ) : (
                                                <div className="text-[11px] text-[#83918D]">
                                                    No field supervisor assigned yet.
                                                </div>
                                            )}
                                        </div>

                                        {/* Worker Assignments */}
                                        <div className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="font-bold">
                                                    Worker Assignments ({dossier.assignments.filter((a) => a.status !== "REPLACED").length}/{activeReq.numWorkers})
                                                </span>
                                                <span className="text-[11px] text-[#83918D]">
                                                    Offers sent: {dossier.offers.length}
                                                </span>
                                            </div>
                                            {dossier.assignments.length === 0 ? (
                                                <p className="text-[11px] text-[#83918D]">
                                                    No workers confirmed yet. Use "Dispatch Verified Labour Crew" to source and confirm workers.
                                                </p>
                                            ) : (
                                                <div className="space-y-2">
                                                    {dossier.assignments.map((a) => (
                                                        <div
                                                            key={a.assignmentId}
                                                            className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-between"
                                                        >
                                                            <div>
                                                                <div className="font-bold">{a.providerName}</div>
                                                                <div className="text-[11px] text-[#83918D]">
                                                                    {a.assignmentId} • ₹{a.dailyWage}/day
                                                                </div>
                                                            </div>
                                                            <span className="px-2 py-0.5 rounded bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797] font-bold text-[10px]">
                                                                {a.status}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Status History */}
                                        <div className="space-y-2">
                                            <h4 className="font-bold uppercase tracking-wider text-[11px] text-[#83918D]">
                                                Audit &amp; Status History
                                            </h4>
                                            {dossier.history.map((h, i) => (
                                                <div
                                                    key={`${h.timestamp}-${i}`}
                                                    className="p-2.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] text-[11px]"
                                                >
                                                    <div className="flex justify-between font-bold">
                                                        <span>
                                                            {h.previousState} → {h.nextState}
                                                        </span>
                                                        <span className="text-[#83918D]">
                                                            {h.actorName} ({h.actorRole})
                                                        </span>
                                                    </div>
                                                    {h.reason && (
                                                        <div className="text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                                                            {h.reason}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Drawer Footer Actions */}
                            {activeReq && (
                                <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                downloadManpowerPdf(
                                                    activeReq.requirementId,
                                                    "agreement"
                                                ).catch((e) => showToast(e.message, "error"))
                                            }
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold hover:border-[#C6A56B]"
                                        >
                                            <FileDown className="w-3.5 h-3.5 text-[#C6A56B]" />
                                            <span>Agreement</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                downloadManpowerPdf(
                                                    activeReq.requirementId,
                                                    "wage-slip"
                                                ).catch((e) => showToast(e.message, "error"))
                                            }
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold hover:border-[#C6A56B]"
                                        >
                                            <FileDown className="w-3.5 h-3.5 text-[#C6A56B]" />
                                            <span>Wage Slip</span>
                                        </button>
                                    </div>

                                    <div className="flex flex-wrap gap-2">
                                        {["APPROVED", "SOURCING", "PARTIALLY_ASSIGNED", "ASSIGNED"].includes(
                                            activeReq.status
                                        ) && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openCrewSourcingModal(activeReq.requirementId)
                                                }
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] text-xs font-bold"
                                            >
                                                <Users className="w-3.5 h-3.5" />
                                                <span>Dispatch Verified Labour Crew</span>
                                            </button>
                                        )}
                                        {["PARTIALLY_ASSIGNED", "ASSIGNED"].includes(activeReq.status) &&
                                            !activeReq.dispatchedAt && (
                                                <button
                                                    type="button"
                                                    disabled={actionBusy}
                                                    onClick={handleDispatch}
                                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                                                >
                                                    <Truck className="w-3.5 h-3.5" />
                                                    <span>Confirm Dispatch</span>
                                                </button>
                                            )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* WORKER SELECTION / CREW SOURCING MODAL */}
            {isCrewModalOpen && activeReq && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-xs">
                    <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl overflow-hidden max-h-[85vh] flex flex-col">
                        <div className="p-4 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    Source &amp; Confirm Verified Labour Crew — {activeReq.requirementId}
                                </h3>
                                <p className="text-xs text-[#83918D]">
                                    Select eligible KYC-verified workers ({selectedWorkerIds.length} selected; needed: {activeReq.numWorkers})
                                </p>
                            </div>
                            <button onClick={() => setIsCrewModalOpen(false)}>
                                <X className="w-4 h-4 text-[#83918D]" />
                            </button>
                        </div>

                        <div className="px-4 py-2.5 border-b border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-[11px] font-semibold text-[#576561] dark:text-[#B3C1BD]">
                                Geographic Search Band ({activeReq.formattedAddress || activeReq.address}):
                            </span>
                            <div className="flex flex-wrap items-center gap-1">
                                {([
                                    { label: "All Bands", round: undefined },
                                    { label: "0–5 km", round: 1 as const },
                                    { label: "5–10 km", round: 2 as const },
                                    { label: "10–20 km", round: 3 as const },
                                ] as const).map((b) => (
                                    <button
                                        key={b.label}
                                        type="button"
                                        onClick={() => {
                                            setCrewRoundFilter(b.round);
                                            void openCrewSourcingModal(activeReq.requirementId, b.round);
                                        }}
                                        className={`px-2.5 py-1 rounded text-[10px] font-bold border transition-colors ${
                                            crewRoundFilter === b.round
                                                ? "bg-[#C6A56B] text-[#101F30] border-[#C6A56B]"
                                                : "bg-white dark:bg-[#101F30] text-[#576561] dark:text-[#B3C1BD] border-[#E9E5DD] dark:border-[#1E344F]"
                                        }`}
                                    >
                                        {b.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="p-4 overflow-y-auto flex-1 space-y-2 text-xs">
                            {loadingWorkers ? (
                                <div className="flex items-center justify-center py-12 gap-2 text-[#83918D]">
                                    <Loader2 className="w-5 h-5 animate-spin text-[#C6A56B]" />
                                    <span>Matching eligible verified workers…</span>
                                </div>
                            ) : eligibleWorkers.length === 0 ? (
                                <p className="text-center py-10 text-[#83918D]">
                                    No available KYC-verified workers found without overlapping schedules for {activeReq.requiredDate}.
                                </p>
                            ) : (
                                eligibleWorkers.map((w) => {
                                    const checked = selectedWorkerIds.includes(w.id);
                                    return (
                                        <label
                                            key={w.id}
                                            className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer ${
                                                checked
                                                    ? "border-[#C6A56B] bg-[#C6A56B]/10"
                                                    : "border-[#E9E5DD] dark:border-[#1E344F]"
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() =>
                                                        setSelectedWorkerIds((prev) =>
                                                            checked
                                                                ? prev.filter((id) => id !== w.id)
                                                                : [...prev, w.id]
                                                        )
                                                    }
                                                />
                                                <div>
                                                    <div className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                        {w.fullName}
                                                    </div>
                                                    <div className="text-[11px] text-[#83918D]">
                                                        {w.mainCategory} • {w.city} • {w.yearsExperience}y exp
                                                        {w.distanceKm !== null ? ` • ${w.distanceKm} km away` : ""}
                                                        {typeof w.travelRadiusKm === "number" ? ` (Radius ${w.travelRadiusKm} km)` : ""}
                                                        {w.roundBand ? ` • R${w.roundBand}` : ""}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                {w.offerStatus && (
                                                    <span className="px-2 py-0.5 rounded bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] text-[10px] font-bold">
                                                        Offer: {w.offerStatus}
                                                    </span>
                                                )}
                                            </div>
                                        </label>
                                    );
                                })
                            )}
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] flex justify-end gap-2 bg-[#FAF8F5] dark:bg-[#0A1420]">
                            <button
                                type="button"
                                disabled={actionBusy || selectedWorkerIds.length === 0}
                                onClick={handleSendOffers}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#C6A56B] text-[#9E7F46] dark:text-[#E0C797] text-xs font-bold disabled:opacity-50"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>Send Assignment Offers</span>
                            </button>
                            <button
                                type="button"
                                disabled={actionBusy || selectedWorkerIds.length === 0}
                                onClick={handleConfirmCrew}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] text-xs font-bold disabled:opacity-50"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Confirm Crew Selection</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ASSIGN SUPERVISOR MODAL */}
            {isSupervisorModalOpen && activeReq && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 space-y-4 text-xs">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold">Assign Field Supervisor</h3>
                            <button onClick={() => setIsSupervisorModalOpen(false)}>
                                <X className="w-4 h-4 text-[#83918D]" />
                            </button>
                        </div>
                        <div>
                            <label className="block font-semibold mb-1">Select Eligible Supervisor</label>
                            <select
                                value={supervisorId}
                                onChange={(e) => setSupervisorId(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43]"
                            >
                                {eligibleSupervisors.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.fullName} ({s.roleLabel})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block font-semibold mb-1">Responsibilities</label>
                            <textarea
                                rows={3}
                                value={supervisorResp}
                                onChange={(e) => setSupervisorResp(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43]"
                            />
                        </div>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={shareContact}
                                onChange={(e) => setShareContact(e.target.checked)}
                            />
                            <span>Share supervisor contact phone with customer</span>
                        </label>
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setIsSupervisorModalOpen(false)}
                                className="px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={actionBusy || !supervisorId}
                                onClick={handleAssignSupervisor}
                                className="px-4 py-2 rounded-lg bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] font-bold"
                            >
                                Save Supervisor
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* REJECT MODAL */}
            {isRejectOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 space-y-4 text-xs">
                        <h3 className="text-sm font-bold text-red-600">Reject Manpower Requirement</h3>
                        <textarea
                            rows={3}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Provide mandatory rejection reason..."
                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43]"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setIsRejectOpen(false)}
                                className="px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={actionBusy || rejectReason.trim().length < 5}
                                onClick={handleReject}
                                className="px-4 py-2 rounded-lg bg-red-600 text-white font-bold disabled:opacity-50"
                            >
                                Confirm Rejection
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CLARIFICATION MODAL */}
            {isClarifyOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 space-y-4 text-xs">
                        <h3 className="text-sm font-bold">Request Clarification from Customer</h3>
                        <textarea
                            rows={3}
                            value={clarifyNote}
                            onChange={(e) => setClarifyNote(e.target.value)}
                            placeholder="Specify what details the customer needs to clarify..."
                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43]"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setIsClarifyOpen(false)}
                                className="px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={actionBusy || clarifyNote.trim().length < 5}
                                onClick={handleClarify}
                                className="px-4 py-2 rounded-lg bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] font-bold disabled:opacity-50"
                            >
                                Send Request
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManpowerPage;
