import React, { useEffect, useState, useCallback } from "react";
import { useOutletContext, Link } from "react-router-dom";
import { MapPin, Users, HardHat, ShieldAlert, ArrowRight } from "lucide-react";
import {
    overviewStats as defaultOverviewStats,
    bookingTrendsData,
    categoryDistributionData,
    locationAvailabilityData,
    mockBookings,
} from "../../data/mockAdminData";
import { StatCard } from "../../components/admin/StatCard";
import { StatusBadge } from "../../components/admin/StatusBadge";
import { DataTable } from "../../components/admin/DataTable";
import {
    fetchRegistrationStats,
    type RegistrationStatsResponse,
} from "../../features/admin/adminRegistrationApi";

export const OverviewPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [regStats, setRegStats] = useState<RegistrationStatsResponse | null>(
        null
    );
    const [isLoading, setIsLoading] = useState(false);

    const loadLiveStats = useCallback(async () => {
        setIsLoading(true);
        try {
            const data = await fetchRegistrationStats();
            setRegStats(data);
        } catch {
            // Silently fall back to static/mock telemetry if API error occurs
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadLiveStats();
    }, [loadLiveStats]);

    // Merge live MongoDB statistics into primary stat cards
    const primaryStats = defaultOverviewStats.slice(0, 5).map((stat) => {
        if (stat.id === "cust" && regStats) {
            return {
                ...stat,
                value: String(regStats.customer.total),
                change: `${regStats.customer.pending} pending approval`,
                isPositive: regStats.customer.pending === 0,
                subtext: `${regStats.customer.approved} approved accounts`,
            };
        }
        if (stat.id === "prv" && regStats) {
            return {
                ...stat,
                value: String(regStats.provider.total),
                change: `${regStats.provider.pending} pending approval`,
                isPositive: regStats.provider.pending === 0,
                subtext: `${regStats.provider.approved} approved (${regStats.provider.kycVerified} KYC verified)`,
            };
        }
        return stat;
    });

    const pendingTotal = regStats
        ? regStats.customer.pending +
          regStats.provider.pending +
          regStats.provider.kycPending
        : 0;

    return (
        <div className="space-y-6">
            {/* Top Banner / Welcome */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        NEXORA Operational Command Centre
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Real-time telemetry for on-demand home services &amp;
                        manpower across Cooch Behar Sadar &amp; Dinhata
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] border border-[#BBF7D0] dark:border-[#16A34A]/30">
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
                        className="px-3 py-1 text-xs font-semibold rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43] shadow-2xs transition-colors"
                    >
                        {isLoading ? "Refreshing..." : "Refresh Data"}
                    </button>
                </div>
            </div>

            {/* Pending Approvals Action Banner (Only visible if approvals/KYC pending) */}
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

            {/* Primary KPI Metrics Grid */}
            <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#83918D]">
                    Core Marketplace Volume &amp; Capacity
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                    {primaryStats.map((stat) => (
                        <StatCard key={stat.id} {...stat} />
                    ))}
                </div>
            </section>

            {/* Secondary Operational Metrics Grid */}
            <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#83918D]">
                    Fulfillment, Revenue &amp; Support Telemetry
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                    {defaultOverviewStats.slice(5).map((stat) => (
                        <StatCard key={stat.id} {...stat} />
                    ))}
                </div>
            </section>

            {/* Analytics Charts & Location Split */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Weekly Booking & Revenue Trends */}
                <div className="lg:col-span-2 bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs space-y-4 transition-colors">
                    <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <div>
                            <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                Weekly Demand &amp; Gross Booking Trends
                            </h3>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                7-day rolling volume across local service
                                categories
                            </p>
                        </div>
                        <span className="text-xs font-bold font-mono text-[#9E7F46] dark:text-[#E0C797] bg-[#C6A56B]/15 dark:bg-[#C6A56B]/20 px-2 py-0.5 rounded border border-[#C6A56B]/30">
                            7-Day Total: ₹2,52,500
                        </span>
                    </div>

                    {/* Visual Bar Chart using Tailwind CSS */}
                    <div className="pt-2">
                        <div className="grid grid-cols-7 gap-2 items-end h-44 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-2">
                            {bookingTrendsData.map((item) => {
                                const heightPercent = Math.round(
                                    (item.bookings / 100) * 100
                                );
                                return (
                                    <div
                                        key={item.day}
                                        className="flex flex-col items-center gap-2 h-full justify-end group"
                                    >
                                        <span className="text-[10px] font-semibold text-[#576561] dark:text-[#B3C1BD] opacity-0 group-hover:opacity-100 transition-opacity">
                                            {item.bookings} jobs
                                        </span>
                                        <div
                                            style={{
                                                height: `${heightPercent}%`,
                                            }}
                                            className="w-full max-w-[38px] bg-[#101F30] dark:bg-[#C6A56B] hover:bg-[#C6A56B] dark:hover:bg-[#E0C797] rounded-t-md transition-all shadow-xs"
                                            title={`${item.day}: ${item.bookings} bookings (₹${item.revenue})`}
                                        />
                                        <span className="text-xs font-medium text-[#101F30] dark:text-[#F8F6F1]">
                                            {item.day}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#576561] dark:text-[#B3C1BD] pt-2">
                            <span className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-sm bg-[#101F30] dark:bg-[#C6A56B]"></span>
                                <span>Daily Completed Bookings</span>
                            </span>
                            <span>
                                Peak Day: Saturday (92 completed dispatches)
                            </span>
                        </div>
                    </div>
                </div>

                {/* Category Breakdown & Demand Share */}
                <div className="bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs space-y-4 flex flex-col justify-between transition-colors">
                    <div>
                        <div className="border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3 flex items-center justify-between">
                            <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                Category Share
                            </h3>
                            <span className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797]">
                                Active Mix
                            </span>
                        </div>

                        <div className="space-y-3 mt-4">
                            {categoryDistributionData.map((cat) => (
                                <div key={cat.name} className="space-y-1">
                                    <div className="flex justify-between text-xs font-medium">
                                        <span className="text-[#101F30] dark:text-[#F8F6F1]">
                                            {cat.name}
                                        </span>
                                        <span className="text-[#576561] dark:text-[#B3C1BD] font-semibold">
                                            {cat.count} jobs ({cat.percent}%)
                                        </span>
                                    </div>
                                    <div className="w-full h-2 rounded-full bg-[#F2EFE9] dark:bg-[#0A1420] overflow-hidden">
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
                    </div>

                    <div className="p-3 rounded-lg bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#576561] dark:text-[#B3C1BD] flex items-center justify-between">
                        <span>Electrician &amp; Plumber lead 54% of jobs</span>
                        <span className="text-[#9E7F46] dark:text-[#E0C797] font-semibold">
                            Stable Supply
                        </span>
                    </div>
                </div>
            </div>

            {/* Location Availability & Recent Activity Stream */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Location Availability Overview */}
                <div className="bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs space-y-4 transition-colors">
                    <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-[#C6A56B]" />
                            <span>Location-wise Capacity</span>
                        </h3>
                        <span className="text-xs font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                            All Active
                        </span>
                    </div>

                    <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                        {locationAvailabilityData.map((loc) => (
                            <div
                                key={loc.area}
                                className="py-2.5 flex items-center justify-between text-xs"
                            >
                                <div>
                                    <div className="font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                        {loc.area}
                                    </div>
                                    <div className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                        {loc.providers} Registered Providers
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-[#C6A56B]/15 dark:bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] border border-[#C6A56B]/30">
                                        {loc.activeRate} Online
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Live Recent Bookings Feed */}
                <div className="lg:col-span-2">
                    <DataTable
                        title="Recent Service Bookings & Telemetry"
                        subtitle="Live dispatch updates from field technicians"
                        columns={[
                            { key: "id", label: "Booking ID", isMono: true },
                            { key: "customer", label: "Customer" },
                            { key: "service", label: "Service" },
                            { key: "amount", label: "Amount" },
                            { key: "bookingStatus", label: "Status" },
                        ]}
                        rows={mockBookings}
                        onExport={() =>
                            showToast(
                                "Exported the recent bookings feed.",
                                "info"
                            )
                        }
                    />
                </div>

                <div className="hidden lg:col-span-2 bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs space-y-4 transition-colors">
                    <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <div>
                            <h3 className="font-headline font-bold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                Recent Service Bookings &amp; Telemetry
                            </h3>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                Live dispatch updates from field technicians
                            </p>
                        </div>
                        <span className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797]">
                            Latest 5 Records
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-[#FAF8F5] dark:bg-[#0A1420] border-b border-[#E9E5DD] dark:border-[#1E344F] text-[#83918D] font-semibold font-headline">
                                    <th className="py-2.5 px-3">Booking ID</th>
                                    <th className="py-2.5 px-3">Customer</th>
                                    <th className="py-2.5 px-3">Service</th>
                                    <th className="py-2.5 px-3">Amount</th>
                                    <th className="py-2.5 px-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                                {mockBookings.slice(0, 5).map((bk) => (
                                    <tr
                                        key={bk.id}
                                        className="hover:bg-[#FAF8F5]/50 dark:hover:bg-[#182C43]/40"
                                    >
                                        <td className="py-2.5 px-3 font-mono font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                            {bk.id}
                                        </td>
                                        <td className="py-2.5 px-3 font-medium text-[#101F30] dark:text-[#F8F6F1]">
                                            {bk.customer}
                                        </td>
                                        <td className="py-2.5 px-3 text-[#576561] dark:text-[#B3C1BD]">
                                            {bk.service}
                                        </td>
                                        <td className="py-2.5 px-3 font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                            {bk.amount}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <StatusBadge
                                                status={bk.bookingStatus}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OverviewPage;
