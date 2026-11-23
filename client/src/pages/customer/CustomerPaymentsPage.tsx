import React, { useState, useEffect } from "react";
import {
    ShieldCheck,
} from "lucide-react";
import {
    getCustomerPayments,
    type CustomerPaymentItem,
} from "../../features/customer/customerApi";
import { INITIAL_CUSTOMER_PAYMENTS } from "../../features/customer/mockCustomerData";

export const CustomerPaymentsPage: React.FC = () => {
    const [payments, setPayments] = useState<CustomerPaymentItem[]>(INITIAL_CUSTOMER_PAYMENTS);
    const [selectedInvoice, setSelectedInvoice] = useState<CustomerPaymentItem | null>(null);

    useEffect(() => {
        getCustomerPayments().then(setPayments);
    }, []);

    const totalPaid = payments
        .filter((p) => p.status === "COMPLETED")
        .reduce((sum, p) => sum + p.amount, 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    Payment History & Invoices
                </h2>
                <p className="text-xs text-[#83918D]">
                    All transactions are protected by NEXORA transparent billing with official service receipts
                </p>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-xs font-bold text-[#83918D] uppercase">Total Paid</span>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] mt-1">
                        ₹{totalPaid.toLocaleString("en-IN")}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">For all completed jobs</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-xs font-bold text-[#83918D] uppercase">Supported Methods</span>
                    <div className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1] mt-1">
                        Cash on Delivery & Instant UPI
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">Direct to verified provider</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-xs font-bold text-[#83918D] uppercase">Platform Guarantee</span>
                    <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                        <ShieldCheck className="w-4 h-4" /> 100% Transparent
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">Zero customer convenience fee</p>
                </div>
            </div>

            {/* Transactions Table */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm overflow-hidden">
                <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Transaction History
                    </h3>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D] uppercase font-bold text-[10px] tracking-wider border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <tr>
                                <th className="px-5 py-3.5">Booking / Date</th>
                                <th className="px-5 py-3.5">Service Name</th>
                                <th className="px-5 py-3.5">Payment Method</th>
                                <th className="px-5 py-3.5 text-right">Amount</th>
                                <th className="px-5 py-3.5 text-center">Status</th>
                                <th className="px-5 py-3.5 text-right">Receipt</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                            {payments.map((p) => (
                                <tr key={p.id} className="hover:bg-[#F8F6F1]/50 dark:hover:bg-[#182C43]/40 transition-colors">
                                    <td className="px-5 py-4">
                                        <span className="font-mono font-bold text-[#C6A56B] block">
                                            {p.bookingId}
                                        </span>
                                        <span className="text-[11px] text-[#83918D]">{p.date}</span>
                                    </td>
                                    <td className="px-5 py-4 font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {p.serviceName}
                                    </td>
                                    <td className="px-5 py-4 font-semibold text-[#83918D]">
                                        {p.method}
                                    </td>
                                    <td className="px-5 py-4 text-right font-black text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                        ₹{p.amount}
                                    </td>
                                    <td className="px-5 py-4 text-center">
                                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                                            {p.status}
                                        </span>
                                    </td>
                                    <td className="px-5 py-4 text-right">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedInvoice(p)}
                                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-[#C6A56B] hover:bg-[#C6A56B]/10 transition-colors"
                                        >
                                            View Invoice
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Invoice Modal */}
            {selectedInvoice && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <div>
                                <span className="text-[10px] uppercase font-bold text-[#83918D]">Official Invoice</span>
                                <h3 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                                    NEXORA #{selectedInvoice.bookingId}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedInvoice(null)}
                                className="text-[#83918D]"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] space-y-2 text-xs">
                            <div className="flex justify-between">
                                <span className="text-[#83918D]">Service:</span>
                                <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {selectedInvoice.serviceName}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-[#83918D]">Date of Execution:</span>
                                <span>{selectedInvoice.date}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-[#83918D]">Transaction Ref:</span>
                                <span className="font-mono">{selectedInvoice.transactionRef || "NEXORA-CASH-REC"}</span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F] font-black text-sm">
                                <span>Total Paid:</span>
                                <span className="text-emerald-600 dark:text-emerald-400">
                                    ₹{selectedInvoice.amount}
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setSelectedInvoice(null)}
                            className="w-full py-2.5 rounded-xl bg-[#C6A56B] text-[#0A1420] text-xs font-black shadow-md"
                        >
                            Close Receipt
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
