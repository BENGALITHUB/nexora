import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import {
    paymentSummaryCards,
    mockTransactions,
} from "../../data/mockAdminData";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";

export const PaymentsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [transactions] = useState(mockTransactions);
    const [selectedTxn, setSelectedTxn] = useState<Record<string, any> | null>(
        null
    );
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

    const columns = [
        { key: "id", label: "Txn ID", isMono: true },
        { key: "bookingId", label: "Booking Ref", isMono: true },
        { key: "customer", label: "Customer" },
        { key: "provider", label: "Provider" },
        { key: "method", label: "Payment Channel" },
        { key: "amount", label: "Total Paid" },
        { key: "commission", label: "Platform Fee (10%)" },
        { key: "providerNet", label: "Provider Payout" },
        { key: "status", label: "Settlement Status" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        setSelectedTxn(row);
        setIsDrawerOpen(true);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Payments &amp; Transactions Ledger
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Real-time transaction tracking, 10% platform take-rate
                        calculations, and UPI/Cash reconciliation
                    </p>
                </div>
            </AdminHeaderBanner>

            {/* 6 Summary Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {paymentSummaryCards.map((card) => (
                    <StatCard
                        key={card.title}
                        title={card.title}
                        value={card.value}
                        change={card.change}
                        isPositive={!card.title.includes("Refund")}
                        icon={card.icon}
                    />
                ))}
            </div>

            {/* 10% Commission Economics Banner */}
            <div className="p-4 rounded-2xl border border-[#EDE0C2] dark:border-[#D4AF37]/35 bg-[#FAF1DA]/70 dark:bg-[#131B29] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors">
                <div>
                    <h3 className="font-bold tracking-tight text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                        NEXORA Standard 10% Marketplace Commission Model
                    </h3>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Example: On a ₹500 job, ₹50 is retained as platform
                        commission, and ₹450 is automatically disbursed to the
                        provider's bank account.
                    </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold tabular-nums bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shrink-0 shadow-2xs">
                    10% Flat Model Locked
                </span>
            </div>

            {/* Data Table */}
            <DataTable
                title="Transaction Ledger"
                subtitle="Verified financial records with provider split and payment gateways"
                columns={columns}
                rows={transactions}
                filterKey="status"
                filterOptions={[
                    { value: "SETTLED", label: "Settled to Provider" },
                    {
                        value: "PENDING_RECON",
                        label: "Pending Cash Reconciliation",
                    },
                    { value: "HELD", label: "Escrow Reserve Held" },
                ]}
                onInspect={handleInspect}
                onExport={() =>
                    showToast("Exported payments ledger to CSV format.", "info")
                }
                actionLabel="Inspect Ledger"
            />

            {/* Detail Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Transaction Breakdown"
                subtitle={`Transaction Ref: ${selectedTxn?.id || ""}`}
                data={selectedTxn}
                type="payment"
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel="Download GST Tax Receipt"
                onPrimaryAction={() => {
                    showToast(
                        `GST invoice downloaded for ${selectedTxn?.id}.`,
                        "success"
                    );
                }}
                secondaryActionLabel="Reconcile Cash Receipt"
                onSecondaryAction={() => {
                    setIsDrawerOpen(false);
                    showToast(
                        `Cash payment verified & reconciled for ${selectedTxn?.bookingId}.`,
                        "info"
                    );
                }}
            />
        </div>
    );
};

export default PaymentsPage;
