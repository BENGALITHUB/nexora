import React, { useState, useEffect } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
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
    const [tickets, setTickets] = useState<SupportTicketItem[]>(() =>
        INITIAL_SUPPORT_TICKETS.map((t) => ({
            ...t,
            updatedAt: t.updatedAt ?? t.createdAt,
        }))
    );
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
        <div className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Provider Grievance & Dedicated Support
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Direct resolution desk for Cooch Behar & Dinhata service professionals
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Helpline Emergency Contact Card */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-white via-[#FAF8F4] to-[#F2EFE9] dark:from-[#162032] dark:via-[#192336] dark:to-[#0F1622] border border-[#E5E0D3] dark:border-[#243044] text-[#1C1B18] dark:text-[#F8FAFC] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <PhoneCall className="w-5 h-5 text-[#9E7F46] dark:text-[#E2B94B]" />
                        <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Cooch Behar Regional Operations Hotline
                        </h3>
                    </div>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Available Monday to Saturday: 07:00 AM - 10:00 PM for urgent on-site customer disputes
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <a
                        href="tel:+913582224890"
                        className="px-5 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-xs"
                    >
                        Call: +91 3582 224890
                    </a>
                </div>
            </div>

            {/* Create Grievance Ticket Form */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                        <Headphones className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Raise a New Support / Dispute Ticket
                    </h3>
                </div>

                {successMsg && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{successMsg}</span>
                    </div>
                )}

                <form onSubmit={handleCreateTicket} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                                Issue Category
                            </label>
                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value as any)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            >
                                <option value="PAYMENT_DISPUTE">Payment & Bank IMPS Disbursement</option>
                                <option value="CUSTOMER_ISSUE">Customer On-Site Conduct / Cancellation</option>
                                <option value="KYC_INQUIRY">KYC Document Approval Question</option>
                                <option value="APP_ISSUE">App Technical Error / OTP Issue</option>
                                <option value="SAFETY_REPORT">Safety & Emergency Incident</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                                Subject / Summary
                            </label>
                            <input
                                type="text"
                                required
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                placeholder="e.g. UTR credit missing for booking BK-8285"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                                Detailed Explanation
                            </label>
                            <textarea
                                rows={3}
                                required
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Describe the problem, customer address, booking ID, and what resolution you require…"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                        >
                            <Send className="w-3.5 h-3.5" />
                            <span>{submitting ? "Submitting…" : "Submit Ticket"}</span>
                        </button>
                    </div>
                </form>
            </div>

            {/* Existing Tickets List */}
            <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] overflow-hidden">
                <div className="p-5 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                    <h3 className="text-[15px] font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Support Tickets ({tickets.length})
                    </h3>
                </div>

                <div className="divide-y divide-[#E7E5DE] dark:divide-[#1E293B]">
                    {tickets.map((t) => (
                        <div key={t.id} className="p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-[#9E7F46] tracking-tight">
                                        {t.ticketId}
                                    </span>
                                    <h4 className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {t.subject}
                                    </h4>
                                </div>
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                        t.status === "RESOLVED"
                                            ? "bg-[#E6F4EC] dark:bg-emerald-500/20 text-[#177A4D] dark:text-emerald-400 border border-[#CBE7D6] dark:border-emerald-500/30"
                                            : "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B]"
                                    }`}
                                >
                                    {t.status}
                                </span>
                            </div>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">{t.description}</p>
                            {t.resolutionNote && (
                                <p className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20">
                                    <strong>Resolution:</strong> {t.resolutionNote}
                                </p>
                            )}
                            <div className="text-[10px] text-[#6B675E] dark:text-[#94A3B8] pt-1">
                                Created: {t.createdAt} • Category: {t.category.replace(/_/g, " ")}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
