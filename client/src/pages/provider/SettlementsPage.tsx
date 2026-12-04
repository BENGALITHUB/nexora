import React, { useState, useEffect } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import {
    Building2,
    CheckCircle2,
    Clock,
    ShieldCheck,
} from "lucide-react";
import {
    getProviderSettlements,
    type SettlementLedgerItem,
} from "../../features/provider/providerApi";
import { INITIAL_SETTLEMENTS } from "../../features/provider/mockProviderData";

export const SettlementsPage: React.FC = () => {
    const [settlements, setSettlements] = useState<SettlementLedgerItem[]>(INITIAL_SETTLEMENTS);

    useEffect(() => {
        getProviderSettlements().then(setSettlements);
    }, []);

    return (
        <div className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Bank Settlements & IMPS Disbursements
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Automated twice-weekly payouts credited directly to your registered bank account in Dinhata
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Bank Card & Disbursement Policy */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Registered Account Card */}
                <div className="p-6 rounded-2xl bg-gradient-to-br from-white via-[#FAF8F4] to-[#F2EFE9] dark:from-[#162032] dark:via-[#192336] dark:to-[#0F1622] border border-[#E5E0D3] dark:border-[#243044] text-[#1C1B18] dark:text-[#F8FAFC] shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Building2 className="w-5 h-5 text-[#9E7F46] dark:text-[#E2B94B]" />
                            <span className="text-xs font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E2B94B]">
                                Primary IMPS Account
                            </span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4EC] dark:bg-emerald-500/15 text-[#16A34A] dark:text-emerald-400 border border-[#CBEAD7] dark:border-emerald-500/30">
                            Active
                        </span>
                    </div>

                    <div className="space-y-1">
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">State Bank of India (Dinhata Main Branch)</p>
                        <p className="font-mono text-xl font-bold tracking-widest text-[#1C1B18] dark:text-[#F8FAFC]">
                            •••• •••• •••• 4812
                        </p>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Beneficiary: <strong className="text-[#1C1B18] dark:text-[#F8FAFC]">Subrata Karmakar</strong> • IFSC: <strong className="text-[#1C1B18] dark:text-[#F8FAFC]">SBIN0000068</strong>
                        </p>
                    </div>

                    <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        <span>Verified by Cooch Behar Operations</span>
                        <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
                    </div>
                </div>

                {/* Settlement Frequency Policy Card */}
                <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <Clock className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Disbursement Cycle & Rules
                        </h3>
                    </div>

                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        All completed job payouts are batched and credited through automated Bank IMPS:
                    </p>

                    <ul className="space-y-1.5 text-xs text-[#6B675E] dark:text-[#CBD5E1]">
                        <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                            <strong>Cycle 1 (Tuesday 17:00 IST):</strong> Covers jobs completed Friday to Monday.
                        </li>
                        <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                            <strong>Cycle 2 (Friday 17:00 IST):</strong> Covers jobs completed Tuesday to Thursday.
                        </li>
                        <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                            <span>Zero transfer charge on IMPS disbursements to providers.</span>
                        </li>
                    </ul>
                </div>
            </div>

            {/* Historical Batches Table */}
            <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] overflow-hidden">
                <div className="p-5 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                    <h3 className="text-[15px] font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Settlement Batches & Bank Reference (UTR)
                    </h3>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF8F4] dark:bg-[#0B111A] text-[#8C877E] dark:text-[#94A3B8] uppercase font-bold text-[10px] tracking-wider border-b border-[#EAE6DC] dark:border-[#1E293B]">
                            <tr>
                                <th className="px-5 py-3.5">Batch / Period</th>
                                <th className="px-5 py-3.5">UTR Reference</th>
                                <th className="px-5 py-3.5">Destination Bank</th>
                                <th className="px-5 py-3.5 text-right">Net Amount</th>
                                <th className="px-5 py-3.5 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E7E5DE] dark:divide-[#1E293B] tabular-nums">
                            {settlements.map((batch) => (
                                <tr key={batch.id} className="hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]/40 transition-colors">
                                    <td className="px-5 py-4">
                                        <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC] block">
                                            {batch.batchId}
                                        </span>
                                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">{batch.period}</span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className="font-mono text-xs text-[#9E7F46] block">
                                            {batch.utrNumber}
                                        </span>
                                        <span className="text-[10px] text-[#6B675E] dark:text-[#94A3B8]">Date: {batch.date}</span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC] block">
                                            {batch.bankName}
                                        </span>
                                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">{batch.accountMasked}</span>
                                    </td>
                                    <td className="px-5 py-4 text-right font-bold text-sm text-emerald-600 dark:text-emerald-400">
                                        ₹{batch.amount.toLocaleString("en-IN")}
                                    </td>
                                    <td className="px-5 py-4 text-center">
                                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4EC] dark:bg-emerald-500/20 text-[#177A4D] dark:text-emerald-400 border border-[#CBE7D6] dark:border-emerald-500/30">
                                            {batch.status}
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
