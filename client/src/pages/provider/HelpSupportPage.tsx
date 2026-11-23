import React, { useState, useEffect } from "react";
import {
    Headphones,
    PhoneCall,
    Send,
    CheckCircle2,
} from "lucide-react";
import {
    getSupportTickets,
    createSupportTicket,
    type SupportTicketItem,
} from "../../features/provider/providerApi";
import { INITIAL_SUPPORT_TICKETS } from "../../features/provider/mockProviderData";

export const HelpSupportPage: React.FC = () => {
    const [tickets, setTickets] = useState<SupportTicketItem[]>(INITIAL_SUPPORT_TICKETS);
    const [category, setCategory] = useState<SupportTicketItem["category"]>("PAYMENT_DISPUTE");
    const [subject, setSubject] = useState("");
    const [description, setDescription] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [successMsg, setSuccessMsg] = useState("");

    useEffect(() => {
        getSupportTickets().then(setTickets);
    }, []);

    const handleCreateTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const newTicket = await createSupportTicket({
                category,
                subject,
                description,
            });
            setTickets([newTicket, ...tickets]);
            setSubject("");
            setDescription("");
            setSuccessMsg(`Ticket ${newTicket.ticketId} created. Operations desk will review within 2 hours.`);
            setTimeout(() => setSuccessMsg(""), 5000);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    Provider Grievance & Dedicated Support
                </h2>
                <p className="text-xs text-[#83918D]">
                    Direct resolution desk for Cooch Behar & Dinhata service professionals
                </p>
            </div>

            {/* Helpline Emergency Contact Card */}
            <div className="p-6 rounded-2xl bg-gradient-to-r from-[#101F30] to-[#182C43] border border-[#1E344F] text-[#F8F6F1] shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <PhoneCall className="w-5 h-5 text-[#C6A56B]" />
                        <h3 className="text-base font-bold text-[#F8F6F1]">
                            Cooch Behar Regional Operations Hotline
                        </h3>
                    </div>
                    <p className="text-xs text-[#83918D]">
                        Available Monday to Saturday: 07:00 AM - 10:00 PM for urgent on-site customer disputes
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <a
                        href="tel:+913582224890"
                        className="px-4 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md"
                    >
                        Call: +91 3582 224890
                    </a>
                </div>
            </div>

            {/* Create Grievance Ticket Form */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                    <Headphones className="w-5 h-5 text-[#C6A56B]" />
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Raise a New Support / Dispute Ticket
                    </h3>
                </div>

                {successMsg && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{successMsg}</span>
                    </div>
                )}

                <form onSubmit={handleCreateTicket} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Issue Category
                            </label>
                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value as any)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            >
                                <option value="PAYMENT_DISPUTE">Payment & Bank IMPS Disbursement</option>
                                <option value="CUSTOMER_ISSUE">Customer On-Site Conduct / Cancellation</option>
                                <option value="KYC_INQUIRY">KYC Document Approval Question</option>
                                <option value="APP_ISSUE">App Technical Error / OTP Issue</option>
                                <option value="SAFETY_REPORT">Safety & Emergency Incident</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Subject / Summary
                            </label>
                            <input
                                type="text"
                                required
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                placeholder="e.g. UTR credit missing for booking BK-8285"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Detailed Explanation
                            </label>
                            <textarea
                                rows={3}
                                required
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Describe the problem, customer address, booking ID, and what resolution you require…"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md"
                        >
                            <Send className="w-3.5 h-3.5" />
                            <span>{submitting ? "Submitting…" : "Submit Ticket"}</span>
                        </button>
                    </div>
                </form>
            </div>

            {/* Existing Tickets List */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm overflow-hidden">
                <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        My Support Tickets ({tickets.length})
                    </h3>
                </div>

                <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                    {tickets.map((t) => (
                        <div key={t.id} className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                        {t.ticketId}
                                    </span>
                                    <h4 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {t.subject}
                                    </h4>
                                </div>
                                <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                        t.status === "RESOLVED"
                                            ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                            : "bg-amber-500/20 text-amber-500"
                                    }`}
                                >
                                    {t.status}
                                </span>
                            </div>
                            <p className="text-xs text-[#576561] dark:text-[#83918D]">{t.description}</p>
                            {t.resolutionNote && (
                                <p className="text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 p-2.5 rounded-lg border border-emerald-500/20">
                                    <strong>Resolution:</strong> {t.resolutionNote}
                                </p>
                            )}
                            <div className="text-[10px] text-[#83918D] pt-1">
                                Created: {t.createdAt} • Category: {t.category.replace(/_/g, " ")}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
