import React, { useEffect, useState, useCallback } from "react";
import { useOutletContext, Link } from "react-router-dom";
import { MapPin, ShieldAlert, ArrowRight } from "lucide-react";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import { StatCard } from "../../components/admin/StatCard";
import { DataTable } from "../../components/admin/DataTable";
import {
    getAdminOverviewTelemetry,
    type AdminOverviewTelemetryResponse,
} from "../../features/admin/adminManagementApi";

export const OverviewPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [telemetry, setTelemetry] =
        useState<AdminOverviewTelemetryResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const loadLiveStats = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const data = await getAdminOverviewTelemetry();
            setTelemetry(data);
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Failed to load live platform telemetry.";
            setLoadError(message);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadLiveStats();
    }, [loadLiveStats]);

    const cust = telemetry?.customer ?? { total: 0, pending: 0, approved: 0 };
    const prov = telemetry?.provider ?? {
        total: 0,
        pending: 0,
        approved: 0,
        kycVerified: 0,
        kycPending: 0,
        kycUnderReview: 0,
        onlineActive: 0,
    };
    const bks = telemetry?.bookings ?? {
        total: 0,
        completed: 0,
        completionRate: 0,
        grossRevenue: 0,
        platformCommission: 0,
        standardCommissionPercent: 10,
    };
    const sup = telemetry?.support ?? {
        openComplaints: 0,
        underReviewComplaints: 0,
    };

    const onlineRate =
        prov.total > 0 ? Math.round((prov.onlineActive / prov.total) * 100) : 0;
    const pendingKycTotal = prov.kycPending + prov.kycUnderReview;

    const primaryStats = [
        {
            id: "cust",
            title: "Total Customers",
            value: cust.total.toLocaleString("en-IN"),
            change: `${cust.pending} pending approval`,
            isPositive: cust.pending === 0,
            icon: "Users",
            subtext: `${cust.approved} approved accounts`,
        },
        {
            id: "prv",
            title: "Total Service Providers",
            value: prov.total.toLocaleString("en-IN"),
            change: `${prov.pending} pending approval`,
            isPositive: prov.pending === 0,
            icon: "HardHat",
            subtext: `${prov.approved} approved (${prov.kycVerified} KYC verified)`,
        },
        {
            id: "act",
            title: "Active Providers Online",
            value: prov.onlineActive.toLocaleString("en-IN"),
            change: `${onlineRate}% availability`,
            isPositive: prov.onlineActive > 0,
            icon: "Radio",
            subtext: `${prov.kycVerified} KYC-verified organizations`,
        },
        {
            id: "kyc",
            title: "Pending KYC Applications",
            value: pendingKycTotal.toLocaleString("en-IN"),
            change: `${prov.kycUnderReview} under review`,
            isPositive: pendingKycTotal === 0,
            icon: "ShieldAlert",
            subtext: "Awaiting verification",
        },
        {
            id: "bk",
            title: "Total Bookings",
            value: bks.total.toLocaleString("en-IN"),
            change: `${bks.completed} completed`,
            isPositive: true,
            icon: "CalendarCheck",
            subtext: "All-time MongoDB records",
        },
    ];

    const secondaryStats = [
        {
            id: "comp_bk",
            title: "Completed Bookings",
            value: bks.completed.toLocaleString("en-IN"),
            change: `${bks.completionRate}% completion rate`,
            isPositive: true,
            icon: "CheckCircle2",
            subtext: "Verified job closures",
        },
        {
            id: "rev",
            title: "Gross Revenue (GMV)",
            value: `₹${bks.grossRevenue.toLocaleString("en-IN")}`,
            change: `${bks.completed} paid/completed jobs`,
            isPositive: true,
            icon: "IndianRupee",
            subtext: "Completed booking volume",
        },
        {
            id: "comm",
            title: "Platform Commission",
            value: `₹${bks.platformCommission.toLocaleString("en-IN")}`,
            change: `${bks.standardCommissionPercent}% standard rate`,
            isPositive: true,
            icon: "TrendingUp",
            subtext: "Net platform margin",
        },
        {
            id: "comp",
            title: "Open Support Complaints",
            value: sup.openComplaints.toLocaleString("en-IN"),
            change: `${sup.underReviewComplaints} under review`,
            isPositive: sup.openComplaints === 0,
            icon: "LifeBuoy",
            subtext: "Active support tickets",
        },
    ];

    const pendingTotal = cust.pending + prov.pending + prov.kycPending;
    const weeklyTrends = telemetry?.weeklyTrends ?? [];
    const maxTrendBookings = Math.max(
        1,
        ...weeklyTrends.map((t) => t.bookings)
    );
    const sevenDayTotalRevenue = weeklyTrends.reduce(
        (sum, t) => sum + t.revenue,
        0
    );
    const peakTrend = weeklyTrends.reduce(
        (best, cur) => (cur.bookings > best.bookings ? cur : best),
        { day: "—", bookings: 0 }
    );
    const categoryDistribution = telemetry?.categoryDistribution ?? [];
    const locationAvailability = telemetry?.locationAvailability ?? [];
    const recentBookings = telemetry?.recentBookings ?? [];

    return (
        <div className="space-y-6">
            {/* Top Banner / Welcome */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        NEXORA Operational Command Centre
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Real-time MongoDB telemetry across all registered organizations, bookings, and support tickets
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] border border-[#CBEAD7] dark:border-[#16A34A]/30">
                        <span className="w-2 h-2 rounded-full bg-[#16A34A] dark:bg-[#4ADE80] animate-pulse"></span>
                        <span>Dispatch System Live</span>
                    </span>
                    <button
                        onClick={async () => {
                            await loadLiveStats();
                            showToast(
                                "Refreshed live telemetry metrics.",
                                "info"
                            );
                        }}
                        disabled={isLoading}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] shadow-2xs transition-colors"
                    >
                        {isLoading ? "Refreshing..." : "Refresh Data"}
                    </button>
                </div>
            </AdminHeaderBanner>

            {loadError && (
                <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
                >
                    <span>{loadError}</span>
                    <button
                        type="button"
                        onClick={loadLiveStats}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#131B29] border border-rose-300 dark:border-rose-800 font-semibold"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Pending Approvals Action Banner */}
            {pendingTotal > 0 && (
                <div className="rounded-2xl border border-[#EDE0C2] dark:border-[#D4AF37]/35 bg-[#FAF1DA]/70 dark:bg-[#131B29] p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="p-2 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/35 shrink-0 mt-0.5">
                            <ShieldAlert className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold tracking-tight text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                Action Required: {pendingTotal} Registrations
                                Awaiting Administrative Review
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                                {cust.pending} pending customers,{" "}
                                {prov.pending} pending providers, and{" "}
                                {prov.kycPending} provider KYC document sets
                                require verification before account activation.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            to="/admin/providers"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs font-semibold transition-colors shadow-xs"
                        >
                            <span>Review Providers</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                            to="/admin/kyc"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#1C273A] text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#243044] text-xs font-semibold transition-colors"
                        >
                            <span>KYC Ledger</span>
                        </Link>
                    </div>
                </div>
            )}

            {/* Primary KPI Cards Grid */}
            <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#8C877E] dark:text-[#94A3B8]">
                    Core Marketplace Volume &amp; Capacity
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                    {primaryStats.map((stat) => (
                        <StatCard
                            key={stat.id}
                            title={stat.title}
                            value={stat.value}
                            change={stat.change}
                            isPositive={stat.isPositive}
                            icon={stat.icon}
                            subtext={stat.subtext}
                        />
                    ))}
                </div>
            </section>

            {/* Secondary Operational Metrics Grid */}
            <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#8C877E] dark:text-[#94A3B8]">
                    Fulfillment, Revenue &amp; Support Telemetry
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {secondaryStats.map((stat) => (
                        <StatCard
                            key={stat.id}
                            title={stat.title}
                            value={stat.value}
                            change={stat.change}
                            isPositive={stat.isPositive}
                            icon={stat.icon}
                            subtext={stat.subtext}
                        />
                    ))}
                </div>
            </section>

            {/* Analytics Charts & Location Split */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Weekly Booking & Revenue Trends */}
                <div className="lg:col-span-2 bg-white dark:bg-[#131B29] rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-2xs space-y-4 transition-colors">
                    <div className="flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <div>
                            <h3 className="font-bold tracking-tight text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                Weekly Demand &amp; Gross Booking Trends
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                7-day rolling volume across active bookings
                            </p>
                        </div>
                        <span className="text-xs font-bold font-mono tabular-nums text-[#9E7F46] dark:text-[#E2B94B] bg-[#FAF1DA] dark:bg-[#D4AF37]/20 px-2.5 py-0.5 rounded-full border border-[#EDE0C2] dark:border-[#D4AF37]/35">
                            7-Day Total: ₹{sevenDayTotalRevenue.toLocaleString("en-IN")}
                        </span>
                    </div>

                    <div className="pt-2">
                        <div className="grid grid-cols-7 gap-2 items-end h-44 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-2">
                            {weeklyTrends.map((item) => {
                                const heightPercent =
                                    item.bookings > 0
                                        ? Math.max(
                                              8,
                                              Math.round(
                                                  (item.bookings / maxTrendBookings) *
                                                      100
                                              )
                                          )
                                        : 4;
                                return (
                                    <div
                                        key={item.key}
                                        className="flex flex-col items-center gap-2 h-full justify-end group"
                                    >
                                        <span className="text-[10px] font-semibold tabular-nums text-[#6B675E] dark:text-[#94A3B8] opacity-0 group-hover:opacity-100 transition-opacity">
                                            {item.bookings} jobs
                                        </span>
                                        <div
                                            style={{
                                                height: `${heightPercent}%`,
                                            }}
                                            className={`w-full max-w-[38px] rounded-t-md transition-all shadow-xs ${
                                                item.bookings > 0
                                                    ? "bg-[#1C1B18] dark:bg-gradient-to-b dark:from-[#E2B94B] dark:to-[#9B7A2C] hover:bg-[#C6A56B]"
                                                    : "bg-[#EAE6DC] dark:bg-[#1E293B]"
                                            }`}
                                            title={`${item.day} (${item.key}): ${item.bookings} bookings (₹${item.revenue.toLocaleString("en-IN")})`}
                                        />
                                        <span className="text-xs font-medium text-[#1C1B18] dark:text-[#94A3B8]">
                                            {item.day}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#6B675E] dark:text-[#94A3B8] pt-2">
                            <span className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-sm bg-[#1C1B18] dark:bg-[#D4AF37]"></span>
                                <span>Daily Bookings</span>
                            </span>
                            <span>
                                {peakTrend.bookings > 0
                                    ? `Peak Day: ${peakTrend.day} (${peakTrend.bookings} bookings)`
                                    : "No bookings recorded in the last 7 days"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Category Breakdown & Demand Share */}
                <div className="bg-white dark:bg-[#131B29] rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-2xs space-y-4 flex flex-col justify-between transition-colors">
                    <div>
                        <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3 flex items-center justify-between">
                            <h3 className="font-bold tracking-tight text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                Category Share
                            </h3>
                            <span className="text-xs font-semibold text-[#9E7F46] dark:text-[#E2B94B]">
                                Live Mix
                            </span>
                        </div>

                        {categoryDistribution.length === 0 ? (
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] py-8 text-center">
                                No booking category data available yet.
                            </p>
                        ) : (
                            <div className="space-y-3 mt-4">
                                {categoryDistribution.map((cat) => (
                                    <div key={cat.name} className="space-y-1">
                                        <div className="flex justify-between text-xs font-medium">
                                            <span className="text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {cat.name}
                                            </span>
                                            <span className="text-[#6B675E] dark:text-[#94A3B8] font-semibold">
                                                {cat.count} jobs ({cat.percent}%)
                                            </span>
                                        </div>
                                        <div className="w-full h-2 rounded-full bg-[#F2EFE9] dark:bg-[#0B111A] overflow-hidden">
                                            <div
                                                style={{
                                                    width: `${cat.percent}%`,
                                                    backgroundColor: cat.color,
                                                }}
                                                className="h-full rounded-full transition-all duration-500"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="p-3 rounded-lg bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#6B675E] dark:text-[#94A3B8] flex items-center justify-between">
                        <span>
                            {categoryDistribution[0]
                                ? `${categoryDistribution[0].name} leads (${categoryDistribution[0].percent}%)`
                                : "Awaiting bookings"}
                        </span>
                        <span className="text-[#9E7F46] dark:text-[#E2B94B] font-semibold">
                            Live MongoDB
                        </span>
                    </div>
                </div>
            </div>

            {/* Location Availability & Recent Activity Stream */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Location Availability Overview */}
                <div className="bg-white dark:bg-[#131B29] rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-2xs space-y-4 transition-colors">
                    <div className="flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <h3 className="font-bold tracking-tight text-sm text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-[#B69348]" />
                            <span>Location-wise Capacity</span>
                        </h3>
                        <span className="text-xs font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                            Live
                        </span>
                    </div>

                    {locationAvailability.length === 0 ? (
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] py-8 text-center">
                            No registered providers yet.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#EAE6DC] dark:divide-[#1E293B]">
                            {locationAvailability.map((loc) => (
                                <div
                                    key={loc.area}
                                    className="py-2.5 flex items-center justify-between text-xs"
                                >
                                    <div>
                                        <div className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {loc.area}
                                        </div>
                                        <div className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                            {loc.providers} Registered Providers
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/35">
                                            {loc.activeRate} Online
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Live Recent Bookings Feed */}
                <div className="lg:col-span-2">
                    <DataTable
                        title="Recent Service Bookings & Telemetry"
                        subtitle="Live bookings from MongoDB"
                        columns={[
                            { key: "id", label: "Booking ID", isMono: true },
                            { key: "customer", label: "Customer" },
                            { key: "service", label: "Service" },
                            { key: "amount", label: "Amount" },
                            { key: "bookingStatus", label: "Status" },
                        ]}
                        rows={recentBookings}
                        loading={isLoading}
                        onExport={() => {
                            const csv = [
                                ["Booking ID", "Customer", "Service", "Amount", "Status"].join(","),
                                ...recentBookings.map((b) =>
                                    [
                                        b.id,
                                        `"${b.customer}"`,
                                        `"${b.service}"`,
                                        `"${b.amount}"`,
                                        b.bookingStatus,
                                    ].join(",")
                                ),
                            ].join("\n");
                            const blob = new Blob([csv], {
                                type: "text/csv;charset=utf-8;",
                            });
                            const link = document.createElement("a");
                            link.href = URL.createObjectURL(blob);
                            link.setAttribute("download", "nexora_recent_bookings.csv");
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            showToast(
                                "Exported recent bookings CSV.",
                                "info"
                            );
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

export default OverviewPage;
