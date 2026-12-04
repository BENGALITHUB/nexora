import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useOutletContext, Link } from "react-router-dom";
import {
    Users,
    HardHat,
    ShieldAlert,
    ArrowRight,
    AlertCircle,
    RefreshCw,
    Info,
    Radar,
    Repeat,
    Briefcase,
    Inbox,
} from "lucide-react";
import { StatCard } from "../../components/admin/StatCard";
import { StatusBadge } from "../../components/admin/StatusBadge";
import { DataTable } from "../../components/admin/DataTable";
import {
    fetchRegistrationStats,
    type RegistrationStatsResponse,
} from "../../features/admin/adminRegistrationApi";
import {
    getAdminServiceRequests,
    getAdminOngoingEnquiryOverview,
    getAdminOngoingEngagements,
    getAdminServiceCategories,
    type AdminServiceRequestItem,
    type AdminServiceRequestsResponse,
    type AdminOngoingEngagementItem,
    type AdminServiceCategoryItem,
    type AdminServiceCatalogueSummary,
} from "../../features/admin/adminManagementApi";
import {
    getMatchingOverview,
    type MatchingEngineHealth,
} from "../../features/admin/matchingApi";

interface OngoingEnquiryOverviewStats {
    totalEnquiries: number;
    openEnquiries: number;
    receivingProposals: number;
    confirmedEngagements: number;
    expiredEnquiries: number;
    cancelledEnquiries: number;
    noEligibleProviders: number;
    totalProposalsReceived: number;
}

function personName(value: unknown): string {
    if (!value) return "—";
    if (typeof value === "string") return value;
    if (typeof value === "object" && "fullName" in value) {
        return String((value as { fullName?: string }).fullName || "—");
    }
    return "—";
}

export const OverviewPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [regStats, setRegStats] =
        useState<RegistrationStatsResponse | null>(null);
    const [requestStats, setRequestStats] = useState<
        AdminServiceRequestsResponse["stats"] | null
    >(null);
    const [recentRequests, setRecentRequests] = useState<
        AdminServiceRequestItem[]
    >([]);
    const [engineHealth, setEngineHealth] =
        useState<MatchingEngineHealth | null>(null);
    const [ongoingOverview, setOngoingOverview] =
        useState<OngoingEnquiryOverviewStats | null>(null);
    const [totalEngagements, setTotalEngagements] = useState<number | null>(
        null
    );
    const [recentEngagements, setRecentEngagements] = useState<
        AdminOngoingEngagementItem[]
    >([]);
    const [categories, setCategories] = useState<AdminServiceCategoryItem[]>(
        []
    );
    const [catalogueSummary, setCatalogueSummary] =
        useState<AdminServiceCatalogueSummary | null>(null);

    const [isLoading, setIsLoading] = useState(true);
    const [apiErrors, setApiErrors] = useState<string[]>([]);

    const loadLiveOverview = useCallback(async () => {
        setIsLoading(true);
        const errors: string[] = [];

        const results = await Promise.allSettled([
            fetchRegistrationStats(),
            getAdminServiceRequests({ page: 1, limit: 5 }),
            getMatchingOverview(),
            getAdminOngoingEnquiryOverview(),
            getAdminOngoingEngagements({ page: 1, limit: 5 }),
            getAdminServiceCategories(),
        ]);

        const [
            regRes,
            reqRes,
            matchRes,
            ongoingRes,
            engagementsRes,
            catRes,
        ] = results;

        if (regRes.status === "fulfilled") {
            setRegStats(regRes.value);
        } else {
            setRegStats(null);
            errors.push(
                `Registrations: ${regRes.reason instanceof Error ? regRes.reason.message : "Failed to load"}`
            );
        }

        if (reqRes.status === "fulfilled") {
            setRequestStats(reqRes.value.stats);
            setRecentRequests(reqRes.value.items);
        } else {
            setRequestStats(null);
            setRecentRequests([]);
            errors.push(
                `Service Requests: ${reqRes.reason instanceof Error ? reqRes.reason.message : "Failed to load"}`
            );
        }

        if (matchRes.status === "fulfilled") {
            setEngineHealth(matchRes.value.engineHealth);
        } else {
            setEngineHealth(null);
            errors.push(
                `Matching Engine: ${matchRes.reason instanceof Error ? matchRes.reason.message : "Failed to load"}`
            );
        }

        if (ongoingRes.status === "fulfilled") {
            setOngoingOverview(ongoingRes.value);
        } else {
            setOngoingOverview(null);
            errors.push(
                `Ongoing Enquiries: ${ongoingRes.reason instanceof Error ? ongoingRes.reason.message : "Failed to load"}`
            );
        }

        if (engagementsRes.status === "fulfilled") {
            setTotalEngagements(engagementsRes.value.pagination.total);
            setRecentEngagements(engagementsRes.value.items);
        } else {
            setTotalEngagements(null);
            setRecentEngagements([]);
            errors.push(
                `Ongoing Engagements: ${engagementsRes.reason instanceof Error ? engagementsRes.reason.message : "Failed to load"}`
            );
        }

        if (catRes.status === "fulfilled") {
            setCategories(catRes.value.items);
            setCatalogueSummary(catRes.value.summary);
        } else {
            setCategories([]);
            setCatalogueSummary(null);
            errors.push(
                `Service Catalogue: ${catRes.reason instanceof Error ? catRes.reason.message : "Failed to load"}`
            );
        }

        setApiErrors(errors);
        setIsLoading(false);
    }, []);

    useEffect(() => {
        void loadLiveOverview();
    }, [loadLiveOverview]);

    const pendingTotal = regStats
        ? regStats.customer.pending +
          regStats.provider.pending +
          regStats.provider.kycPending
        : 0;

    const totalCategoryBookings = useMemo(
        () =>
            categories.reduce(
                (sum, cat) => sum + (Number(cat.bookingsCount) || 0),
                0
            ),
        [categories]
    );

    const handleExportRecentRequests = () => {
        if (!recentRequests.length) {
            showToast("No recent service requests to export.", "info");
            return;
        }
        const headers = [
            "Request ID",
            "Customer",
            "Service",
            "Dispatch Status",
            "Booking ID",
            "Assigned Provider",
        ];
        const rows = recentRequests.map((r) => [
            `"${r.offerId}"`,
            `"${r.customer.replace(/"/g, '""')}"`,
            `"${r.service.replace(/"/g, '""')}"`,
            `"${r.matchingStatus}"`,
            `"${r.bookingId || ""}"`,
            `"${r.assignedProvider.replace(/"/g, '""')}"`,
        ]);
        const csv =
            "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((x) => x.join(","))].join("\n");
        const link = document.createElement("a");
        link.href = encodeURI(csv);
        link.download = `nexora_overview_recent_requests_${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(
            `Exported ${recentRequests.length} recent service request(s).`,
            "info"
        );
    };

    return (
        <div className="space-y-6">
            {/* Top Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        NEXORA Operational Command Centre
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Live operational metrics aggregated from existing Admin
                        backend APIs
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {engineHealth ? (
                        <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                                engineHealth.status === "HEALTHY"
                                    ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] border-[#BBF7D0] dark:border-[#16A34A]/30"
                                    : engineHealth.status === "DEGRADED"
                                      ? "bg-[#FEF3C7] dark:bg-amber-500/20 text-[#92400E] dark:text-amber-300 border-amber-300"
                                      : "bg-[#FEE2E2] dark:bg-red-500/20 text-[#991B1B] dark:text-red-300 border-red-300"
                            }`}
                        >
                            <span
                                className={`w-2 h-2 rounded-full ${
                                    engineHealth.status === "HEALTHY"
                                        ? "bg-[#16A34A] dark:bg-[#4ADE80] animate-pulse"
                                        : engineHealth.status === "DEGRADED"
                                          ? "bg-amber-500"
                                          : "bg-red-500"
                                }`}
                            />
                            <span>
                                Matching Engine: {engineHealth.status}
                            </span>
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F2EFE9] dark:bg-[#182C43] text-[#576561] dark:text-[#B3C1BD] border border-[#E9E5DD] dark:border-[#1E344F]">
                            Matching Engine: Unavailable
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={async () => {
                            await loadLiveOverview();
                            showToast(
                                "Refreshed live overview metrics.",
                                "info"
                            );
                        }}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43] shadow-2xs transition-colors disabled:opacity-50"
                    >
                        <RefreshCw
                            className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
                        />
                        <span>
                            {isLoading ? "Refreshing..." : "Refresh Data"}
                        </span>
                    </button>
                </div>
            </div>

            {/* API Error Banner */}
            {apiErrors.length > 0 && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-800 dark:text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                    <div className="flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <div className="font-bold">
                                Some overview metrics failed to load from the
                                backend:
                            </div>
                            <ul className="list-disc list-inside space-y-0.5">
                                {apiErrors.map((err) => (
                                    <li key={err}>{err}</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadLiveOverview()}
                        disabled={isLoading}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#182C43] border border-red-300 dark:border-red-500/40 font-semibold shrink-0 hover:bg-red-100/60 disabled:opacity-50"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Pending Approvals Action Banner */}
            {pendingTotal > 0 && (
                <div className="rounded-xl border border-[#C6A56B]/40 bg-[#FAF8F5] dark:bg-[#182C43]/40 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] shrink-0 mt-0.5">
                            <ShieldAlert className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                Action Required: {pendingTotal} Registrations
                                Awaiting Administrative Review
                            </h3>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                                New accounts and provider credentials must be
                                verified and approved before users can log in or
                                dispatch.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {regStats && regStats.customer.pending > 0 && (
                            <Link
                                to="/admin/customers"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#101F30] text-white hover:bg-[#182C43] dark:bg-[#C6A56B] dark:text-[#101F30] dark:hover:bg-[#D4B77F] transition-colors"
                            >
                                <Users className="w-3.5 h-3.5" />
                                <span>
                                    {regStats.customer.pending} Customers
                                </span>
                                <ArrowRight className="w-3 h-3" />
                            </Link>
                        )}
                        {regStats && regStats.provider.pending > 0 && (
                            <Link
                                to="/admin/providers"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#101F30] text-white hover:bg-[#182C43] dark:bg-[#C6A56B] dark:text-[#101F30] dark:hover:bg-[#D4B77F] transition-colors"
                            >
                                <HardHat className="w-3.5 h-3.5" />
                                <span>
                                    {regStats.provider.pending} Providers
                                </span>
                                <ArrowRight className="w-3 h-3" />
                            </Link>
                        )}
                        {regStats && regStats.provider.kycPending > 0 && (
                            <Link
                                to="/admin/kyc"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#C6A56B] text-[#9E7F46] dark:text-[#E0C797] hover:bg-[#C6A56B]/10 transition-colors"
                            >
                                <span>
                                    {regStats.provider.kycPending} KYC
                                    Applications
                                </span>
                                <ArrowRight className="w-3 h-3" />
                            </Link>
                        )}
                    </div>
                </div>
            )}

            {/* Primary Live Marketplace KPIs */}
            <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#83918D]">
                    Live Platform Accounts &amp; Service Volume
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                    <StatCard
                        title="Customers"
                        value={regStats ? String(regStats.customer.total) : "—"}
                        change={
                            regStats
                                ? `${regStats.customer.pending} pending`
                                : "Unavailable"
                        }
                        isPositive={regStats ? regStats.customer.pending === 0 : true}
                        icon="Users"
                        subtext={
                            regStats
                                ? `${regStats.customer.approved} approved accounts`
                                : "Registration API"
                        }
                    />
                    <StatCard
                        title="Service Providers"
                        value={regStats ? String(regStats.provider.total) : "—"}
                        change={
                            regStats
                                ? `${regStats.provider.kycVerified} KYC verified`
                                : "Unavailable"
                        }
                        isPositive={regStats ? regStats.provider.pending === 0 : true}
                        icon="HardHat"
                        subtext={
                            regStats
                                ? `${regStats.provider.approved} approved, ${regStats.provider.kycPending} KYC pending`
                                : "Registration API"
                        }
                    />
                    <StatCard
                        title="One-Time Requests"
                        value={
                            requestStats
                                ? String(requestStats.totalRequests)
                                : "—"
                        }
                        change={
                            requestStats
                                ? `${requestStats.pendingReview} pending review`
                                : "Unavailable"
                        }
                        isPositive={
                            requestStats
                                ? requestStats.pendingReview === 0
                                : true
                        }
                        icon="Inbox"
                        subtext={
                            requestStats
                                ? `${requestStats.assignedRequests + requestStats.providerAccepted} accepted/assigned`
                                : "Service Requests API"
                        }
                    />
                    <StatCard
                        title="Total Bookings"
                        value={
                            catalogueSummary
                                ? String(catalogueSummary.bookingsCount)
                                : "—"
                        }
                        change={
                            catalogueSummary
                                ? `${catalogueSummary.activeCategoriesCount} active categories`
                                : "Unavailable"
                        }
                        isPositive={true}
                        icon="CalendarCheck"
                        subtext={
                            catalogueSummary
                                ? `${catalogueSummary.totalServices} catalogued services`
                                : "Catalogue aggregate"
                        }
                    />
                    <StatCard
                        title="Ongoing Engagements"
                        value={
                            totalEngagements !== null
                                ? String(totalEngagements)
                                : "—"
                        }
                        change={
                            ongoingOverview
                                ? `${ongoingOverview.openEnquiries} open enquiries`
                                : "Unavailable"
                        }
                        isPositive={true}
                        icon="Repeat"
                        subtext={
                            ongoingOverview
                                ? `${ongoingOverview.totalProposalsReceived} total proposals`
                                : "Ongoing Enquiries API"
                        }
                    />
                </div>
            </section>

            {/* Request Statuses, Matching Engine & Ongoing Enquiries */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Service Request Status Breakdown */}
                <div className="bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <Inbox className="w-4 h-4 text-[#C6A56B]" />
                            <span>Service Request Statuses</span>
                        </h3>
                        <Link
                            to="/admin/requests"
                            className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797] hover:underline"
                        >
                            Manage
                        </Link>
                    </div>
                    {!requestStats ? (
                        <p className="text-xs text-[#83918D] py-4">
                            Service request statistics unavailable.
                        </p>
                    ) : (
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                            <div className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                <div className="text-[#83918D]">Pending Review</div>
                                <div className="font-bold text-base mt-0.5">
                                    {requestStats.pendingReview}
                                </div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                <div className="text-[#83918D]">Active Matching</div>
                                <div className="font-bold text-base mt-0.5">
                                    {requestStats.activeMatching}
                                </div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                <div className="text-[#83918D]">
                                    Accepted &amp; Assigned
                                </div>
                                <div className="font-bold text-base mt-0.5">
                                    {requestStats.providerAccepted +
                                        requestStats.assignedRequests}
                                </div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                <div className="text-[#83918D]">
                                    No Match / Cancelled
                                </div>
                                <div className="font-bold text-base mt-0.5">
                                    {requestStats.noMatch +
                                        requestStats.cancelledOrExpired}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Matching Engine & Ongoing Enquiries */}
                <div className="bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <Radar className="w-4 h-4 text-[#C6A56B]" />
                            <span>Matching &amp; Ongoing Enquiries</span>
                        </h3>
                        <Link
                            to="/admin/ongoing-enquiries"
                            className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797] hover:underline"
                        >
                            Inspect
                        </Link>
                    </div>
                    <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between py-1 border-b border-[#E9E5DD]/60 dark:border-[#1E344F]">
                            <span className="text-[#576561] dark:text-[#B3C1BD]">
                                Active Dispatches
                            </span>
                            <span className="font-bold">
                                {engineHealth
                                    ? engineHealth.activeDispatches
                                    : "Unavailable"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between py-1 border-b border-[#E9E5DD]/60 dark:border-[#1E344F]">
                            <span className="text-[#576561] dark:text-[#B3C1BD]">
                                Total Ongoing Enquiries
                            </span>
                            <span className="font-bold">
                                {ongoingOverview
                                    ? ongoingOverview.totalEnquiries
                                    : "Unavailable"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between py-1 border-b border-[#E9E5DD]/60 dark:border-[#1E344F]">
                            <span className="text-[#576561] dark:text-[#B3C1BD]">
                                Receiving Proposals
                            </span>
                            <span className="font-bold">
                                {ongoingOverview
                                    ? ongoingOverview.receivingProposals
                                    : "Unavailable"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                            <span className="text-[#576561] dark:text-[#B3C1BD]">
                                Confirmed Engagements
                            </span>
                            <span className="font-bold">
                                {ongoingOverview
                                    ? ongoingOverview.confirmedEngagements
                                    : "Unavailable"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Authoritative Category Booking Breakdown */}
                <div className="bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                            Category Breakdown
                        </h3>
                        <Link
                            to="/admin/categories"
                            className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797] hover:underline"
                        >
                            Catalogue
                        </Link>
                    </div>
                    {categories.length === 0 ? (
                        <p className="text-xs text-[#83918D] py-4">
                            No service categories found in the database.
                        </p>
                    ) : totalCategoryBookings === 0 ? (
                        <div className="space-y-2 text-xs">
                            <p className="text-[#83918D]">
                                No bookings recorded across categories yet.
                                Showing active services per category:
                            </p>
                            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                {categories.slice(0, 6).map((cat) => (
                                    <div
                                        key={cat.id}
                                        className="flex items-center justify-between"
                                    >
                                        <span className="font-medium truncate">
                                            {cat.name}
                                        </span>
                                        <span className="text-[#576561] dark:text-[#B3C1BD] font-semibold shrink-0">
                                            {cat.servicesCount} services
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-44 overflow-y-auto pr-1">
                            {categories.map((cat) => {
                                const count = Number(cat.bookingsCount) || 0;
                                const pct = Math.round(
                                    (count / totalCategoryBookings) * 100
                                );
                                return (
                                    <div key={cat.id} className="space-y-1">
                                        <div className="flex justify-between text-xs font-medium">
                                            <span className="truncate">
                                                {cat.name}
                                            </span>
                                            <span className="text-[#576561] dark:text-[#B3C1BD] font-semibold shrink-0">
                                                {count} bookings ({pct}%)
                                            </span>
                                        </div>
                                        <div className="w-full h-2 rounded-full bg-[#F2EFE9] dark:bg-[#0A1420] overflow-hidden">
                                            <div
                                                style={{ width: `${pct}%` }}
                                                className="h-full rounded-full bg-[#C6A56B]"
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Unsupported Metrics Disclosure */}
            <div className="p-3.5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#101F30] text-xs text-[#576561] dark:text-[#B3C1BD] flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#C6A56B] shrink-0 mt-0.5" />
                <span>
                    <strong>Unavailable Telemetry:</strong> 7-day booking/revenue
                    trend series, platform-wide revenue/payout totals, and
                    location-wise provider capacity percentages are not exposed
                    by existing Admin APIs and are omitted rather than mocked.
                </span>
            </div>

            {/* Recent Service Requests & Recent Ongoing Engagements */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2">
                    <DataTable
                        title="Recent One-Time Service Requests"
                        subtitle="Latest 5 records from getAdminServiceRequests"
                        columns={[
                            { key: "offerId", label: "Request ID", isMono: true },
                            { key: "customer", label: "Customer" },
                            { key: "service", label: "Service" },
                            { key: "assignedProvider", label: "Provider" },
                            { key: "matchingStatus", label: "Status" },
                        ]}
                        rows={recentRequests}
                        getRowId={(row) => String(row.offerId)}
                        loading={isLoading}
                        emptyTitle="No service requests recorded"
                        emptyMessage="New one-time customer service requests will appear here."
                        onExport={handleExportRecentRequests}
                    />
                </div>

                <div className="bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <Briefcase className="w-4 h-4 text-[#C6A56B]" />
                            <span>Recent Ongoing Engagements</span>
                        </h3>
                        <Link
                            to="/admin/ongoing-engagements"
                            className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797] hover:underline"
                        >
                            View All
                        </Link>
                    </div>
                    {isLoading ? (
                        <p className="text-xs text-[#83918D] py-4">
                            Loading recent engagements...
                        </p>
                    ) : recentEngagements.length === 0 ? (
                        <p className="text-xs text-[#83918D] py-4">
                            No ongoing engagements recorded yet.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                            {recentEngagements.map((eng) => (
                                <div
                                    key={eng._id}
                                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                                >
                                    <div className="min-w-0">
                                        <div className="font-mono font-bold text-[#9E7F46] dark:text-[#E0C797] truncate">
                                            {eng.engagementId}
                                        </div>
                                        <div className="text-[11px] text-[#576561] dark:text-[#B3C1BD] truncate">
                                            {personName(eng.customerId)} →{" "}
                                            {personName(eng.providerId)}
                                        </div>
                                    </div>
                                    <StatusBadge status={eng.status} />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default OverviewPage;
