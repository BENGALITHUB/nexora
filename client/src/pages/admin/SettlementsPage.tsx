import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { StatCard } from "../../components/admin/StatCard";
import { DataTable } from "../../components/admin/DataTable";
import { ConfirmationModal } from "../../components/admin/ConfirmationModal";
import { Send, CheckCircle2, Landmark } from "lucide-react";

interface SettlementItem {
    id: string;
    provider: string;
    phone: string;
    bank: string;
    accountNo: string;
    ifsc: string;
    jobsCount: number;
    grossAmount: string;
    commission: string;
    netPayout: string;
    status: "READY" | "PROCESSED" | "FAILED";
}

const mockSettlements: SettlementItem[] = [
    {
        id: "SET-901",
        provider: "Rajesh Karmakar",
        phone: "+91 98321 00412",
        bank: "State Bank of India (Dinhata Main)",
        accountNo: "XXXXXX4812",
        ifsc: "SBIN0000068",
        jobsCount: 14,
        grossAmount: "₹6,800",
        commission: "₹680 (10%)",
        netPayout: "₹6,120",
        status: "READY",
    },
    {
        id: "SET-902",
        provider: "Pradip Barman",
        phone: "+91 97334 11890",
        bank: "Punjab National Bank (Cooch Behar)",
        accountNo: "XXXXXX9014",
        ifsc: "PUNB0014200",
        jobsCount: 11,
        grossAmount: "₹5,400",
        commission: "₹540 (10%)",
        netPayout: "₹4,860",
        status: "READY",
    },
    {
        id: "SET-903",
        provider: "Subrata Debnath",
        phone: "+91 94348 77201",
        bank: "Bangiya Gramin Vikash Bank (Bamanhat)",
        accountNo: "XXXXXX3310",
        ifsc: "BGVB0001042",
        jobsCount: 8,
        grossAmount: "₹4,200",
        commission: "₹420 (10%)",
        netPayout: "₹3,780",
        status: "READY",
    },
    {
        id: "SET-904",
        provider: "Anup Paul",
        phone: "+91 89004 55102",
        bank: "Bank of Baroda (Dinhata College Para)",
        accountNo: "XXXXXX5520",
        ifsc: "BARB0DINHAT",
        jobsCount: 9,
        grossAmount: "₹4,950",
        commission: "₹495 (10%)",
        netPayout: "₹4,455",
        status: "READY",
    },
];

export const SettlementsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [settlements, setSettlements] = useState(mockSettlements);
    const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleDisburseAll = () => {
        setIsBatchModalOpen(false);
        setIsProcessing(true);
        setTimeout(() => {
            setSettlements((prev) =>
                prev.map((s) => ({ ...s, status: "PROCESSED" }))
            );
            setIsProcessing(false);
            showToast(
                "Disbursed ₹19,215 via Bank IMPS. Payment confirmation SMS sent to all technicians.",
                "success"
            );
        }, 1200);
    };

    const handleDisburseSingle = (item: SettlementItem) => {
        setSettlements((prev) =>
            prev.map((s) =>
                s.id === item.id ? { ...s, status: "PROCESSED" } : s
            )
        );
        showToast(
            `IMPS Transfer initiated: ${item.netPayout} sent to ${item.provider} (${item.bank}).`,
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Commission &amp; Provider Settlements
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Manage provider earnings, 10% platform commission
                        retention, and automated bank IMPS transfers
                    </p>
                </div>

                <button
                    onClick={() => setIsBatchModalOpen(true)}
                    disabled={
                        isProcessing ||
                        settlements.every((s) => s.status === "PROCESSED")
                    }
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] disabled:opacity-50 text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                >
                    <Send className="w-4 h-4" />
                    <span>
                        {isProcessing
                            ? "Processing IMPS..."
                            : "Release Batch IMPS Payouts"}
                    </span>
                </button>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Ready for Settlement"
                    value="₹19,215"
                    change="4 technicians"
                    isPositive={true}
                    icon="Clock"
                    subtext="Cycle ending tonight"
                />
                <StatCard
                    title="Retained Commission"
                    value="₹2,135"
                    change="10% platform revenue"
                    isPositive={true}
                    icon="TrendingUp"
                    subtext="Current batch total"
                />
                <StatCard
                    title="Disbursed This Month"
                    value="₹21,80,200"
                    change="380 technicians paid"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Direct to bank accounts"
                />
                <StatCard
                    title="Settlement Failure Rate"
                    value="0.02%"
                    change="Zero invalid IFSCs"
                    isPositive={true}
                    icon="Landmark"
                    subtext="All bank accounts verified"
                />
            </div>

            {/* Payout Queue Table */}
            <DataTable
                title="Technician Payout Queue (Direct Bank IMPS)"
                subtitle="Net earnings after deducting 10% platform commission on completed customer jobs"
                columns={[
                    { key: "id", label: "Queue ID", isMono: true },
                    { key: "provider", label: "Technician" },
                    { key: "phone", label: "Mobile" },
                    { key: "bank", label: "Bank" },
                    { key: "accountNo", label: "Account", isMono: true },
                    { key: "ifsc", label: "IFSC", isMono: true },
                    { key: "jobsCount", label: "Completed Jobs" },
                    { key: "grossAmount", label: "Gross Volume" },
                    { key: "commission", label: "Fee (10%)" },
                    { key: "netPayout", label: "Net Payout" },
                    { key: "status", label: "Status" },
                ]}
                rows={settlements}
                onExport={() =>
                    showToast("Exported the settlement queue.", "info")
                }
                renderActions={(row) => {
                    const item = row as unknown as SettlementItem;
                    return item.status === "READY" ? (
                        <button
                            type="button"
                            onClick={() => handleDisburseSingle(item)}
                            className="rounded bg-[#101F30] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#182C43] dark:bg-[#C6A56B] dark:text-[#101F30] dark:hover:bg-[#E0C797]"
                        >
                            Release IMPS
                        </button>
                    ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                            <CheckCircle2 className="size-3.5" /> Settled
                        </span>
                    );
                }}
            />

            <div className="hidden p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4 transition-colors">
                <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                    <div>
                        <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <Landmark className="w-5 h-5 text-[#C6A56B]" />
                            Technician Payout Queue (Direct Bank IMPS)
                        </h2>
                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                            Net earnings after deducting 10% platform commission
                            on completed customer jobs
                        </p>
                    </div>
                    <span className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797] bg-[#C6A56B]/15 px-2.5 py-1 rounded-md">
                        Cycle: Weekly
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5]/80 dark:bg-[#0A1420]/80 text-[#576561] dark:text-[#B3C1BD]">
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Queue ID
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Technician
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Bank &amp; Account
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Completed Jobs
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Gross Volume
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Fee (10%)
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Net Payout
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Status
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px] text-right">
                                    Action
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                            {settlements.map((item) => (
                                <tr
                                    key={item.id}
                                    className="hover:bg-[#FAF8F5]/60 dark:hover:bg-[#182C43]/40 transition-colors"
                                >
                                    <td className="py-3 px-3 font-mono font-bold text-[#83918D] dark:text-[#697B76]">
                                        {item.id}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span className="font-bold text-[#101F30] dark:text-[#F8F6F1] block">
                                            {item.provider}
                                        </span>
                                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                            {item.phone}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3">
                                        <span className="font-medium text-[#101F30] dark:text-[#F8F6F1] block">
                                            {item.bank}
                                        </span>
                                        <span className="font-mono text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                            A/C: {item.accountNo} • IFSC:{" "}
                                            {item.ifsc}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3 font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                        {item.jobsCount} Jobs
                                    </td>
                                    <td className="py-3 px-3 font-mono font-medium text-[#576561] dark:text-[#B3C1BD]">
                                        {item.grossAmount}
                                    </td>
                                    <td className="py-3 px-3 font-mono font-medium text-[#9E7F46] dark:text-[#E0C797]">
                                        {item.commission}
                                    </td>
                                    <td className="py-3 px-3 font-mono font-bold text-[#16A34A] dark:text-[#4ADE80] text-sm">
                                        {item.netPayout}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                item.status === "PROCESSED"
                                                    ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                                    : "bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24]"
                                            }`}
                                        >
                                            {item.status}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3 text-right">
                                        {item.status === "READY" ? (
                                            <button
                                                onClick={() =>
                                                    handleDisburseSingle(item)
                                                }
                                                className="px-2.5 py-1 rounded bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] font-medium text-[11px] transition-colors"
                                            >
                                                Release IMPS
                                            </button>
                                        ) : (
                                            <span className="text-[#16A34A] dark:text-[#4ADE80] font-semibold text-[11px] flex items-center justify-end gap-1">
                                                <CheckCircle2 className="w-3.5 h-3.5" />{" "}
                                                Settled
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Confirmation Modal */}
            <ConfirmationModal
                isOpen={isBatchModalOpen}
                title="Execute Batch IMPS Payout Release"
                message="Are you sure you want to release ₹19,215 across all ready technician accounts? Funds will be transmitted directly via banking partner gateway."
                confirmText="Execute Payouts"
                confirmType="primary"
                onConfirm={handleDisburseAll}
                onClose={() => setIsBatchModalOpen(false)}
            />
        </div>
    );
};

export default SettlementsPage;
