import React, { useState, useEffect } from "react";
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
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Earnings & Financial Statements
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Transparent fee breakdown, job payouts, and automated weekly bank ledger
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleExportCSV}
                    disabled={downloading}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B] transition-colors shadow-sm"
                >
                    <Download className="w-4 h-4 text-[#C6A56B]" />
                    <span>{downloading ? "Generating CSV…" : "Export Statement (.CSV)"}</span>
                </button>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-xs font-bold text-[#83918D] uppercase tracking-wider">Total Net Earned</span>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] mt-1">
                        {earnings.totalEarnings}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">100% Realized Revenue</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-xs font-bold text-[#83918D] uppercase tracking-wider">This Month</span>
                    <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                        {earnings.monthEarnings}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">November 2026</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-xs font-bold text-[#83918D] uppercase tracking-wider">This Week</span>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] mt-1">
                        {earnings.weekEarnings}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">Current Active Week</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-xs font-bold text-[#83918D] uppercase tracking-wider">Pending Settlement</span>
                    <div className="text-2xl font-black text-amber-500 mt-1">
                        {earnings.pendingSettlements}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">IMPS Payout on Tuesday</p>
                </div>
            </div>

            {/* Transparent 10% Platform Commission Banner */}
            <div className="p-6 rounded-2xl bg-[#101F30] border border-[#C6A56B]/40 text-[#F8F6F1] shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#C6A56B] text-[#0A1420]">
                            Platform Transparency
                        </span>
                        <h3 className="text-sm font-bold text-[#F8F6F1]">
                            Flat 10% Platform Commission Model
                        </h3>
                    </div>
                    <p className="text-xs text-[#83918D] max-w-xl">
                        NEXORA charges zero upfront lead fees and zero monthly subscription costs. We retain only a flat
                        10% fee when a booking is completed. You keep 90% of every rupee.
                    </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0A1420]/80 border border-[#1E344F] space-y-1.5 text-xs shrink-0 w-full md:w-64">
                    <div className="flex justify-between">
                        <span className="text-[#83918D]">Gross Volume:</span>
                        <span className="font-bold">{earnings.grossVolume}</span>
                    </div>
                    <div className="flex justify-between text-rose-400">
                        <span>Platform Fee (10%):</span>
                        <span className="font-bold">- {earnings.platformCommission}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#1E344F] text-[#C6A56B] font-black text-sm">
                        <span>Your Take-Home:</span>
                        <span>{earnings.totalEarnings}</span>
                    </div>
                </div>
            </div>

            {/* Transactions Ledger Table */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm overflow-hidden">
                <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Recent Job Transaction Ledger
                        </h3>
                        <p className="text-xs text-[#83918D]">Audited itemized earnings per booking</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D] uppercase font-bold text-[10px] tracking-wider border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <tr>
                                <th className="px-5 py-3.5">Booking / Date</th>
                                <th className="px-5 py-3.5">Customer & Service</th>
                                <th className="px-5 py-3.5 text-right">Gross Total</th>
                                <th className="px-5 py-3.5 text-right">10% Fee</th>
                                <th className="px-5 py-3.5 text-right">Net Payout</th>
                                <th className="px-5 py-3.5 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                            {earnings.recentTransactions.map((tx: any) => (
                                <tr key={tx.id} className="hover:bg-[#F8F6F1]/50 dark:hover:bg-[#182C43]/40 transition-colors">
                                    <td className="px-5 py-4">
                                        <span className="font-mono font-bold text-[#C6A56B] block">
                                            {tx.bookingId}
                                        </span>
                                        <span className="text-[11px] text-[#83918D]">{tx.date}</span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className="font-bold text-[#101F30] dark:text-[#F8F6F1] block">
                                            {tx.service}
                                        </span>
                                        <span className="text-[11px] text-[#83918D]">Customer: {tx.customerName}</span>
                                    </td>
                                    <td className="px-5 py-4 text-right font-medium text-[#101F30] dark:text-[#F8F6F1]">
                                        ₹{tx.grossAmount}
                                    </td>
                                    <td className="px-5 py-4 text-right text-rose-600 dark:text-rose-400 font-medium">
                                        - ₹{tx.commissionFee}
                                    </td>
                                    <td className="px-5 py-4 text-right font-black text-emerald-600 dark:text-emerald-400">
                                        ₹{tx.netPayout}
                                    </td>
                                    <td className="px-5 py-4 text-center">
                                        <span
                                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                                tx.status === "SETTLED"
                                                    ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                                    : "bg-amber-500/20 text-amber-500"
                                            }`}
                                        >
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
