import React, { useState, useEffect } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import {
    Download,
} from "lucide-react";
import {
    getProviderEarnings,
    type EarningsSummary,
} from "../../features/provider/providerApi";
import { INITIAL_EARNINGS } from "../../features/provider/mockProviderData";

export const EarningsPage: React.FC = () => {
    const [earnings, setEarnings] = useState<EarningsSummary>(INITIAL_EARNINGS);
    const [downloading, setDownloading] = useState(false);

    useEffect(() => {
        getProviderEarnings().then(setEarnings);
    }, []);

    const handleExportCSV = () => {
        setDownloading(true);
        setTimeout(() => {
            const csvRows = [
                ["Transaction ID", "Booking ID", "Date", "Customer", "Service", "Gross", "Platform Fee (10%)", "Net Payout", "Status"],
                ...earnings.recentTransactions.map((t: any) => [
                    t.id,
                    t.bookingId,
                    t.date,
                    t.customerName,
                    `"${t.service}"`,
                    t.grossAmount,
                    t.commissionFee,
                    t.netPayout,
                    t.status,
                ]),
            ];
            const csvContent = "data:text/csv;charset=utf-8," + csvRows.map((e) => e.join(",")).join("\n");
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", `nexora_earnings_${Date.now()}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setDownloading(false);
        }, 600);
    };

    return (
        <div className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Earnings & Financial Statements
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Transparent fee breakdown, job payouts, and automated weekly bank ledger
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleExportCSV}
                    disabled={downloading}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#B89A56] transition-colors shadow-[0_1px_2px_rgba(17,49,34,0.03)]"
                >
                    <Download className="w-4 h-4 text-[#9E7F46]" />
                    <span>{downloading ? "Generating CSV…" : "Export Statement (.CSV)"}</span>
                </button>
            </PortalHeaderBanner>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)]">
                    <span className="text-[11px] font-bold text-[#8C877E] dark:text-[#94A3B8] uppercase tracking-wider">Total Net Earned</span>
                    <div className="text-2xl font-bold tracking-tight tabular-nums text-[#1C1B18] dark:text-[#F8FAFC] mt-1">
                        {earnings.totalEarnings}
                    </div>
                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1">100% Realized Revenue</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)]">
                    <span className="text-[11px] font-bold text-[#8C877E] dark:text-[#94A3B8] uppercase tracking-wider">This Month</span>
                    <div className="text-2xl font-bold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                        {earnings.monthEarnings}
                    </div>
                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1">November 2026</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)]">
                    <span className="text-[11px] font-bold text-[#8C877E] dark:text-[#94A3B8] uppercase tracking-wider">This Week</span>
                    <div className="text-2xl font-bold tracking-tight tabular-nums text-[#1C1B18] dark:text-[#F8FAFC] mt-1">
                        {earnings.weekEarnings}
                    </div>
                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1">Current Active Week</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)]">
                    <span className="text-[11px] font-bold text-[#8C877E] dark:text-[#94A3B8] uppercase tracking-wider">Pending Settlement</span>
                    <div className="text-2xl font-bold tracking-tight tabular-nums text-[#9E7F46] dark:text-[#E2B94B] mt-1">
                        {earnings.pendingSettlements}
                    </div>
                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1">IMPS Payout on Tuesday</p>
                </div>
            </div>

            {/* Transparent 10% Platform Commission Banner */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-white via-[#FAF8F4] to-[#F2EFE9] dark:from-[#162032] dark:via-[#192336] dark:to-[#0F1622] border border-[#E5E0D3] dark:border-[#243044] text-[#1C1B18] dark:text-[#F8FAFC] shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/35">
                            Platform Transparency
                        </span>
                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Flat 10% Platform Commission Model
                        </h3>
                    </div>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] max-w-xl leading-relaxed">
                        NEXORA charges zero upfront lead fees and zero monthly subscription costs. We retain only a flat
                        10% fee when a booking is completed. You keep 90% of every rupee.
                    </p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-1.5 text-xs shrink-0 w-full md:w-64 tabular-nums shadow-2xs">
                    <div className="flex justify-between">
                        <span className="text-[#6B675E] dark:text-[#94A3B8]">Gross Volume:</span>
                        <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">{earnings.grossVolume}</span>
                    </div>
                    <div className="flex justify-between text-rose-600 dark:text-rose-400">
                        <span>Platform Fee (10%):</span>
                        <span className="font-semibold">- {earnings.platformCommission}</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-[#EAE6DC] dark:border-[#1E293B] text-[#9E7F46] dark:text-[#E2B94B] font-bold text-sm">
                        <span>Your Take-Home:</span>
                        <span>{earnings.totalEarnings}</span>
                    </div>
                </div>
            </div>

            {/* Transactions Ledger Table */}
            <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] overflow-hidden">
                <div className="p-5 border-b border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between">
                    <div>
                        <h3 className="text-[15px] font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                            Recent Job Transaction Ledger
                        </h3>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">Audited itemized earnings per booking</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF8F4] dark:bg-[#0B111A] text-[#8C877E] dark:text-[#94A3B8] uppercase font-bold text-[10px] tracking-wider border-b border-[#EAE6DC] dark:border-[#1E293B]">
                            <tr>
                                <th className="px-5 py-3.5">Booking / Date</th>
                                <th className="px-5 py-3.5">Customer & Service</th>
                                <th className="px-5 py-3.5 text-right">Gross Total</th>
                                <th className="px-5 py-3.5 text-right">10% Fee</th>
                                <th className="px-5 py-3.5 text-right">Net Payout</th>
                                <th className="px-5 py-3.5 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAE6DC] dark:divide-[#1E293B] tabular-nums">
                            {earnings.recentTransactions.map((tx: any) => (
                                <tr key={tx.id} className="hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]/40 transition-colors">
                                    <td className="px-5 py-4">
                                        <span className="font-bold font-mono text-[#9E7F46] dark:text-[#E2B94B] block">
                                            {tx.bookingId}
                                        </span>
                                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">{tx.date}</span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC] block">
                                            {tx.service}
                                        </span>
                                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">Customer: {tx.customerName}</span>
                                    </td>
                                    <td className="px-5 py-4 text-right font-medium text-[#1C1B18] dark:text-[#F8FAFC]">
                                        ₹{tx.grossAmount}
                                    </td>
                                    <td className="px-5 py-4 text-right text-rose-600 dark:text-rose-400 font-medium">
                                        - ₹{tx.commissionFee}
                                    </td>
                                    <td className="px-5 py-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                        ₹{tx.netPayout}
                                    </td>
                                    <td className="px-5 py-4 text-center">
                                        <span
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                tx.status === "SETTLED"
                                                    ? "bg-[#E6F4EC] dark:bg-emerald-500/15 text-[#16A34A] dark:text-emerald-400 border border-[#CBEAD7] dark:border-emerald-500/30"
                                                    : "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/30"
                                            }`}
                                        >
                                            <span
                                                className={`w-1.5 h-1.5 rounded-full ${
                                                    tx.status === "SETTLED"
                                                        ? "bg-[#16A34A] dark:bg-emerald-400"
                                                        : "bg-[#D97706] dark:bg-[#E2B94B]"
                                                }`}
                                            />
                                            {tx.status.replace(/_/g, " ")}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
