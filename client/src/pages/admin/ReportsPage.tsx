import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import {
    bookingTrendsData,
    categoryDistributionData,
} from "../../data/mockAdminData";
import { StatCard } from "../../components/admin/StatCard";
import { Download, Calendar } from "lucide-react";

export const ReportsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [dateRange, setDateRange] = useState("Last 30 Days");

    const maxRevenue = Math.max(...bookingTrendsData.map((d) => d.revenue));

    const handleDownloadReport = (reportType: string) => {
        showToast(
            `Compiled & downloaded ${reportType} (${dateRange}) in CSV format.`,
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Reports &amp; Business Intelligence
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Macro demand analytics, commission revenue trends, and
                        operational performance metrics
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                        <Calendar className="w-3.5 h-3.5 text-[#8C877E] dark:text-[#94A3B8]" />
                        <select
                            value={dateRange}
                            onChange={(e) => setDateRange(e.target.value)}
                            className="bg-transparent focus:outline-hidden font-semibold text-xs cursor-pointer text-[#1C1B18] dark:text-[#F8FAFC]"
                        >
                            <option
                                className="bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC]"
                                value="Last 7 Days"
                            >
                                Last 7 Days
                            </option>
                            <option
                                className="bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC]"
                                value="Last 30 Days"
                            >
                                Last 30 Days
                            </option>
                            <option
                                className="bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC]"
                                value="This Quarter"
                            >
                                This Quarter
                            </option>
                            <option
                                className="bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC]"
                                value="Current Fiscal Year"
                            >
                                Current Fiscal Year
                            </option>
                        </select>
                    </div>
                </div>
            </AdminHeaderBanner>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Gross GMV Volume"
                    value="₹24,80,500"
                    change="+14.2% MoM"
                    isPositive={true}
                    icon="BadgeIndianRupee"
                    subtext="Across Dinhata & Cooch Behar"
                />
                <StatCard
                    title="Retained Commission"
                    value="₹2,48,050"
                    change="10% Net margin"
                    isPositive={true}
                    icon="TrendingUp"
                    subtext="Direct platform profit"
                />
                <StatCard
                    title="Total Completed Jobs"
                    value="4,680"
                    change="95.1% fulfillment"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Successfully executed"
                />
                <StatCard
                    title="Avg Customer Ticket"
                    value="₹520"
                    change="+₹40 vs last quarter"
                    isPositive={true}
                    icon="BarChart3"
                    subtext="Per completed booking"
                />
            </div>

            {/* Visual Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Weekly Volume & Revenue Chart */}
                <div className="lg:col-span-2 p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                    <div className="flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <div>
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Daily Revenue &amp; Dispatch Volume
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                                Daily transaction volume in Indian Rupees (₹)
                            </p>
                        </div>
                        <span className="text-xs font-mono font-bold tabular-nums text-[#9E7F46] dark:text-[#E2B94B]">
                            Peak: Sat (₹58,000)
                        </span>
                    </div>

                    <div className="h-56 flex items-end justify-between gap-3 pt-6 px-2">
                        {bookingTrendsData.map((d) => {
                            const heightPercent =
                                (d.revenue / maxRevenue) * 100;

                            return (
                                <div
                                    key={d.day}
                                    className="flex-1 flex flex-col items-center gap-2 group h-full justify-end"
                                >
                                    <span className="text-[10px] font-mono font-bold tabular-nums text-[#9E7F46] dark:text-[#E2B94B] opacity-0 group-hover:opacity-100 transition-opacity">
                                        ₹{(d.revenue / 1000).toFixed(0)}k
                                    </span>
                                    <div
                                        className="w-full max-w-[42px] bg-[#1C1B18] dark:bg-[#D4AF37] group-hover:bg-[#C6A56B] dark:group-hover:bg-[#E0C797] rounded-t-md transition-all duration-300 relative"
                                        style={{ height: `${heightPercent}%` }}
                                    >
                                        <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                    <span className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                                        {d.day}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Category Share */}
                <div className="p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                    <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                            Trade Demand Share
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                            Breakdown of total bookings by category
                        </p>
                    </div>

                    <div className="space-y-3 pt-2">
                        {categoryDistributionData.map((cat) => (
                            <div key={cat.name} className="space-y-1">
                                <div className="flex justify-between items-center text-xs">
                                    <span className="font-medium text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {cat.name}
                                    </span>
                                    <span className="font-mono font-bold tabular-nums text-[#9E7F46] dark:text-[#E2B94B]">
                                        {cat.percent}% ({cat.count})
                                    </span>
                                </div>
                                <div className="w-full bg-[#F2EFE9] dark:bg-[#0B111A] h-2 rounded-full overflow-hidden">
                                    <div
                                        className="h-full rounded-full transition-all duration-500"
                                        style={{
                                            width: `${cat.percent}%`,
                                            backgroundColor: cat.color,
                                        }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Exportable Reports Suite */}
            <div className="p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                    <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                        <Download className="w-5 h-5 text-[#B69348]" />
                        Official Financial &amp; Operational Reports Export
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Download certified audit trails and management
                        statements for statutory compliance
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                    <div className="p-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex flex-col justify-between space-y-3">
                        <div>
                            <h4 className="font-bold tracking-tight text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                GST &amp; Financial Ledger
                            </h4>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                Complete transaction breakdown with 10% platform
                                commission and GST invoice numbers
                            </p>
                        </div>
                        <button
                            onClick={() =>
                                handleDownloadReport("GST & Financial Ledger")
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs font-semibold transition-colors"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Download CSV
                        </button>
                    </div>

                    <div className="p-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex flex-col justify-between space-y-3">
                        <div>
                            <h4 className="font-bold tracking-tight text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                Technician Performance
                            </h4>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                Field completion rates, customer star ratings,
                                and response SLA statistics
                            </p>
                        </div>
                        <button
                            onClick={() =>
                                handleDownloadReport(
                                    "Technician Performance Matrix"
                                )
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs font-semibold transition-colors"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Download CSV
                        </button>
                    </div>

                    <div className="p-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex flex-col justify-between space-y-3">
                        <div>
                            <h4 className="font-bold tracking-tight text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                Customer Retention
                            </h4>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                Repeat booking ratios, average order value, and
                                geographical heat distribution
                            </p>
                        </div>
                        <button
                            onClick={() =>
                                handleDownloadReport(
                                    "Customer Retention Report"
                                )
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs font-semibold transition-colors"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Download CSV
                        </button>
                    </div>

                    <div className="p-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex flex-col justify-between space-y-3">
                        <div>
                            <h4 className="font-bold tracking-tight text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                Dispute &amp; Refund Audit
                            </h4>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                Comprehensive log of customer claims,
                                cancellations, and reversed UPI payouts
                            </p>
                        </div>
                        <button
                            onClick={() =>
                                handleDownloadReport("Dispute & Refund Audit")
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs font-semibold transition-colors"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Download CSV
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReportsPage;
