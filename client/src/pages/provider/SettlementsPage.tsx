import React, { useState, useEffect } from "react";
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
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    Bank Settlements & IMPS Disbursements
                </h2>
                <p className="text-xs text-[#83918D]">
                    Automated twice-weekly payouts credited directly to your registered bank account in Dinhata
                </p>
            </div>

            {/* Bank Card & Disbursement Policy */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Registered Account Card */}
                <div className="p-6 rounded-2xl bg-gradient-to-br from-[#101F30] to-[#182C43] border border-[#1E344F] text-[#F8F6F1] shadow-lg space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Building2 className="w-5 h-5 text-[#C6A56B]" />
                            <span className="text-xs font-bold uppercase tracking-wider text-[#C6A56B]">
                                Primary IMPS Account
                            </span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            Active
                        </span>
                    </div>

                    <div className="space-y-1">
                        <p className="text-xs text-[#83918D]">State Bank of India (Dinhata Main Branch)</p>
                        <p className="font-mono text-xl font-black tracking-widest text-[#F8F6F1]">
                            •••• •••• •••• 4812
                        </p>
                        <p className="text-xs text-[#83918D]">
                            Beneficiary: <strong>Subrata Karmakar</strong> • IFSC: <strong>SBIN0000068</strong>
                        </p>
                    </div>

                    <div className="pt-2 border-t border-[#1E344F] flex items-center justify-between text-xs text-[#83918D]">
                        <span>Verified by Cooch Behar Operations</span>
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    </div>
                </div>

                {/* Settlement Frequency Policy Card */}
                <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-3">
                    <div className="flex items-center gap-2">
                        <Clock className="w-5 h-5 text-[#C6A56B]" />
                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Disbursement Cycle & Rules
                        </h3>
                    </div>

                    <p className="text-xs text-[#576561] dark:text-[#83918D]">
                        All completed job payouts are batched and credited through automated Bank IMPS:
                    </p>

                    <ul className="space-y-1.5 text-xs text-[#576561] dark:text-[#B3C1BD]">
                        <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                            <strong>Cycle 1 (Tuesday 17:00 IST):</strong> Covers jobs completed Friday to Monday.
                        </li>
                        <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                            <strong>Cycle 2 (Friday 17:00 IST):</strong> Covers jobs completed Tuesday to Thursday.
                        </li>
                        <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                            <span>Zero transfer charge on IMPS disbursements to providers.</span>
                        </li>
                    </ul>
                </div>
            </div>

            {/* Historical Batches Table */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm overflow-hidden">
                <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Settlement Batches & Bank Reference (UTR)
                    </h3>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D] uppercase font-bold text-[10px] tracking-wider border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <tr>
                                <th className="px-5 py-3.5">Batch / Period</th>
                                <th className="px-5 py-3.5">UTR Reference</th>
                                <th className="px-5 py-3.5">Destination Bank</th>
                                <th className="px-5 py-3.5 text-right">Net Amount</th>
                                <th className="px-5 py-3.5 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                            {settlements.map((batch) => (
                                <tr key={batch.id} className="hover:bg-[#F8F6F1]/50 dark:hover:bg-[#182C43]/40 transition-colors">
                                    <td className="px-5 py-4">
                                        <span className="font-mono font-bold text-[#101F30] dark:text-[#F8F6F1] block">
                                            {batch.batchId}
                                        </span>
                                        <span className="text-[11px] text-[#83918D]">{batch.period}</span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className="font-mono text-xs text-[#C6A56B] block">
                                            {batch.utrNumber}
                                        </span>
                                        <span className="text-[10px] text-[#83918D]">Date: {batch.date}</span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className="font-semibold text-[#101F30] dark:text-[#F8F6F1] block">
                                            {batch.bankName}
                                        </span>
                                        <span className="text-[11px] text-[#83918D]">{batch.accountMasked}</span>
                                    </td>
                                    <td className="px-5 py-4 text-right font-black text-sm text-emerald-600 dark:text-emerald-400">
                                        ₹{batch.amount.toLocaleString("en-IN")}
                                    </td>
                                    <td className="px-5 py-4 text-center">
                                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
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
