import React, { useState, useEffect, useCallback } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import {
    HelpCircle,
    PhoneCall,
    Mail,
    AlertCircle,
    Send,
    CheckCircle2,
    Clock,
    FileText,
    ChevronDown,
    ChevronUp,
    ShieldAlert,
    RefreshCw,
} from "lucide-react";
import {
    getCustomerSupportTickets,
    createComplaint,
    formatDisplayDateTime,
    type CustomerComplaintItem,
} from "../../features/customer/customerApi";

interface OutletContextType {
    refreshData: () => Promise<void>;
    showToast: (msg: string) => void;
}

export const CustomerSupportPage: React.FC = () => {
    const { refreshData, showToast } = useOutletContext<OutletContextType>();
    const [tickets, setTickets] = useState<CustomerComplaintItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Form fields
    const [category, setCategory] = useState<CustomerComplaintItem["category"]>("CUSTOMER_ISSUE");
    const [bookingId, setBookingId] = useState("");
    const [subject, setSubject] = useState("");
    const [description, setDescription] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);

    const loadTickets = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const list = await getCustomerSupportTickets();
            setTickets(list);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load support tickets."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadTickets();
    }, [loadTickets]);

    const handleSubmitTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const newTicket = await createComplaint({
                category,
                subject,
                description,
                bookingId: bookingId.trim() || undefined,
            });
            setTickets((prev) => [newTicket, ...prev]);
            await refreshData();
            showToast(`Support Ticket #${newTicket.ticketId} registered! Our team will contact you shortly.`);
            setSubject("");
            setDescription("");
            setBookingId("");
        } catch (err) {
            showToast(
                err instanceof Error
                    ? err.message
                    : "Failed to submit support request. Please call our helpline directly."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const getStatusBadge = (status: CustomerComplaintItem["status"]) => {
        switch (status) {
            case "OPEN":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        <Clock className="w-3 h-3" /> Under Review
                    </span>
                );
            case "UNDER_REVIEW":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                        <Clock className="w-3 h-3" /> Investigating
                    </span>
                );
            case "RESOLVED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3" /> Resolved
                    </span>
                );
            case "REJECTED":
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                        <AlertCircle className="w-3 h-3" /> Closed
                    </span>
                );
        }
    };

    const getCategoryLabel = (cat: CustomerComplaintItem["category"]) => {
        switch (cat) {
            case "PAYMENT_DISPUTE":
                return "Payment Dispute & Refunds";
            case "CUSTOMER_ISSUE":
                return "Technician Service Quality";
            case "APP_ISSUE":
                return "App / Technical Glitch";
            case "SAFETY_REPORT":
                return "Safety & Conduct Grievance";
            default:
                return "General Inquiry";
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h1 className="text-2xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] tracking-tight">
                        Help & Customer Support
                    </h1>
                    <p className="text-xs sm:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        We're here to help! Contact the Dinhata operational support desk or file an official ticket.
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Helpline Contact Banners */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] flex items-start gap-3.5">
                    <div className="p-3 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46]">
                        <PhoneCall className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-[#8C877E] uppercase tracking-wider">Helpline Number</div>
                        <a
                            href="tel:+913582224890"
                            className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] hover:text-[#9E7F46] transition block mt-0.5"
                        >
                            +91 3582 224890
                        </a>
                        <div className="text-[11px] text-[#8C877E] mt-0.5">8:00 AM – 9:00 PM, All Days</div>
                    </div>
                </div>

                <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] flex items-start gap-3.5">
                    <div className="p-3 rounded-xl bg-[#F2EFE9] dark:bg-[#1B2434] text-[#1C1B18] dark:text-[#E2B94B]">
                        <Mail className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-[#8C877E] uppercase tracking-wider">Email Support</div>
                        <a
                            href="mailto:support@nexora.in"
                            className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] hover:text-[#9E7F46] transition block mt-0.5"
                        >
                            support@nexora.in
                        </a>
                        <div className="text-[11px] text-[#8C877E] mt-0.5">Response within 2-4 hours</div>
                    </div>
                </div>

                <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] flex items-start gap-3.5">
                    <div className="p-3 rounded-xl bg-rose-500/15 text-rose-500">
                        <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-[#8C877E] uppercase tracking-wider">Grievance Cell</div>
                        <div className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] mt-0.5">
                            Dinhata Hub
                        </div>
                        <div className="text-[11px] text-[#8C877E] mt-0.5">Main Road, Ward 4, Cooch Behar</div>
                    </div>
                </div>
            </div>

            {/* Raise Ticket Form & Instructions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Form */}
                <div className="lg:col-span-2 bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <div className="flex items-center gap-2.5 pb-4 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                        <div className="p-2 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46]">
                            <FileText className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Submit a Support Ticket / Complaint
                            </h2>
                            <p className="text-[11px] text-[#8C877E]">
                                We guarantee review and resolution within 24 operational hours.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmitTicket} className="pt-5 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* Category */}
                            <div>
                                <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                    Issue Category
                                </label>
                                <select
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value as CustomerComplaintItem["category"])}
                                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                >
                                    <option value="CUSTOMER_ISSUE">Technician / Service Quality</option>
                                    <option value="PAYMENT_DISPUTE">Payment Dispute or Extra Charges</option>
                                    <option value="APP_ISSUE">App / Technical Glitch</option>
                                    <option value="SAFETY_REPORT">Safety or Code of Conduct</option>
                                    <option value="KYC_INQUIRY">Booking Cancellation / Invoicing</option>
                                </select>
                            </div>

                            {/* Booking ID */}
                            <div>
                                <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                    Related Booking ID <span className="text-[10px] text-[#8C877E] lowercase font-normal">(optional)</span>
                                </label>
                                <input
                                    type="text"
                                    value={bookingId}
                                    onChange={(e) => setBookingId(e.target.value)}
                                    placeholder="E.g. BK-2026-1049"
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                />
                            </div>
                        </div>

                        {/* Subject */}
                        <div>
                            <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                Subject / Summary of Issue
                            </label>
                            <input
                                type="text"
                                required
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                placeholder="E.g. Plumber requested extra material charge without bill"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            />
                        </div>

                        {/* Description */}
                        <div>
                            <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                Detailed Explanation
                            </label>
                            <textarea
                                rows={4}
                                required
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Please provide specific details including time, technician conduct, or discrepancies…"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            />
                        </div>

                        <div className="flex items-center justify-end pt-2">
                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold bg-[#1C1B18] text-white hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:text-[#0B111A] dark:hover:bg-[#E2B94B] disabled:opacity-50 transition shadow-xs"
                            >
                                <Send className="w-3.5 h-3.5" />
                                {submitting ? "Submitting Ticket…" : "Submit Ticket"}
                            </button>
                        </div>
                    </form>
                </div>

                {/* FAQ Quick Answers */}
                <div className="space-y-4">
                    <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-3">
                        <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-[#9E7F46]">
                            <HelpCircle className="w-4 h-4" /> Frequently Asked Questions
                        </div>

                        <div className="space-y-3 pt-2 text-xs">
                            <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                                <h4 className="font-bold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    How does the Service Start OTP work?
                                </h4>
                                <p className="text-[#8C877E] leading-relaxed text-[11px]">
                                    Never share your 4-digit OTP until the technician is physically at your doorstep with equipment and ready to begin work.
                                </p>
                            </div>

                            <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                                <h4 className="font-bold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    What if the technician arrives late?
                                </h4>
                                <p className="text-[#8C877E] leading-relaxed text-[11px]">
                                    You can track provider status live or call them directly from the Bookings page. If they are over 45 minutes late, you may cancel with zero penalty.
                                </p>
                            </div>

                            <div>
                                <h4 className="font-bold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Can I pay with UPI or Cash?
                                </h4>
                                <p className="text-[#8C877E] leading-relaxed text-[11px]">
                                    Yes! NEXORA supports direct cash payments to the provider upon completion or UPI QR scan with an instant digital receipt.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Previous Tickets History */}
            <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center justify-between pb-4 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                    <div>
                        <h2 className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Your Support Ticket History
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Track ongoing investigations and resolution statuses for filed complaints.
                        </p>
                    </div>
                    <span className="text-xs font-bold text-[#8C877E]">
                        {tickets.length} {tickets.length === 1 ? "Ticket" : "Tickets"}
                    </span>
                </div>

                {error && (
                    <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                        <span>{error}</span>
                        <button
                            type="button"
                            onClick={() => void loadTickets()}
                            className="inline-flex items-center gap-1 font-bold underline"
                        >
                            <RefreshCw className="w-3.5 h-3.5" /> Retry
                        </button>
                    </div>
                )}

                {loading ? (
                    <div className="text-center py-8 text-xs font-bold text-[#8C877E]">
                        Loading tickets…
                    </div>
                ) : tickets.length === 0 ? (
                    <div className="text-center py-8 text-xs text-[#8C877E]">
                        You haven't filed any support complaints. Everything looks smooth!
                    </div>
                ) : (
                    <div className="space-y-3">
                        {tickets.map((t) => {
                            const isExpanded = expandedTicketId === t.id;
                            return (
                                <div
                                    key={t.id || t.ticketId}
                                    className="border border-[#EAE6DC] dark:border-[#1E293B] rounded-2xl p-4 hover:border-[#B89A56]/50 transition bg-[#FAF8F4]/80 dark:bg-[#0B111A]/70"
                                >
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div className="flex items-center gap-3">
                                            <span className="font-mono text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                                #{t.ticketId}
                                            </span>
                                            <span className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {t.subject}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            {getStatusBadge(t.status)}
                                            <button
                                                type="button"
                                                onClick={() => setExpandedTicketId(isExpanded ? null : t.id)}
                                                className="p-1 text-[#8C877E] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                                            >
                                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 text-[11px] text-[#8C877E] mt-2">
                                        <span>Category: {getCategoryLabel(t.category)}</span>
                                        {t.bookingId && <span>Booking: {t.bookingId}</span>}
                                        <span>Filed: {formatDisplayDateTime(t.createdAt)}</span>
                                    </div>

                                    {isExpanded && (
                                        <div className="mt-3 pt-3 border-t border-[#EAE6DC] dark:border-[#1E293B] space-y-2 text-xs">
                                            <p className="text-[#1C1B18] dark:text-[#F8FAFC] font-semibold">
                                                {t.description}
                                            </p>
                                            {t.resolutionNote && (
                                                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
                                                    <span className="font-bold block">Resolution Note from Admin:</span>
                                                    {t.resolutionNote}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CustomerSupportPage;
