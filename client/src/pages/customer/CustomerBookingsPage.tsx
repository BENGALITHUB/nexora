import React, { useState, useEffect } from "react";
import { useSearchParams, useOutletContext, Link } from "react-router-dom";
import {
    CalendarCheck,
    Clock,
    MapPin,
    Phone,
    CheckCircle2,
    Star,
    MessageSquare,
} from "lucide-react";
import {
    getCustomerBookings,
    confirmBooking,
    cancelBooking,
    submitReview,
    type CustomerBookingItem,
    type CustomerProfileData,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    showToast: (msg: string) => void;
    refreshData: () => Promise<void>;
}

const TABS = [
    { key: "ALL", label: "All Bookings" },
    { key: "UPCOMING", label: "Upcoming" },
    { key: "IN_PROGRESS", label: "In Progress" },
    { key: "COMPLETED", label: "Completed" },
    { key: "CANCELLED", label: "Cancelled" },
];

export const CustomerBookingsPage: React.FC = () => {
    const { showToast, refreshData } = useOutletContext<OutletContextType>();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get("tab") || "ALL";

    const [bookings, setBookings] = useState<CustomerBookingItem[]>([]);
    const [reviewModalBooking, setReviewModalBooking] = useState<CustomerBookingItem | null>(null);
    const [cancelModalBooking, setCancelModalBooking] = useState<CustomerBookingItem | null>(null);
    const [rating, setRating] = useState(5);
    const [reviewComment, setReviewComment] = useState("");
    const [cancelReason, setCancelReason] = useState("");

    const loadBookings = async (filter: string) => {
        const data = await getCustomerBookings(filter);
        setBookings(data);
    };

    useEffect(() => {
        loadBookings(activeTab);
    }, [activeTab]);

    const handleConfirmCompleted = async (bookingId: string) => {
        const res = await confirmBooking(bookingId);
        showToast(res.message);
        await refreshData();
        await loadBookings(activeTab);
    };

    const handleConfirmCancel = async () => {
        if (!cancelModalBooking) return;
        const res = await cancelBooking(cancelModalBooking.bookingId, cancelReason);
        showToast(res.message);
        setCancelModalBooking(null);
        setCancelReason("");
        await refreshData();
        await loadBookings(activeTab);
    };

    const handleSubmitReview = async () => {
        if (!reviewModalBooking) return;
        await submitReview({
            bookingId: reviewModalBooking.bookingId,
            serviceName: reviewModalBooking.serviceName,
            providerName: reviewModalBooking.providerName,
            rating,
            comment: reviewComment || "Excellent doorstep service, polite technician.",
        });
        showToast("Review submitted successfully! Thank you for rating.");
        setReviewModalBooking(null);
        setReviewComment("");
        await refreshData();
        await loadBookings(activeTab);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        My Service Bookings
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Track field progress, share start OTPs, verify completion, and manage payment receipts
                    </p>
                </div>

                <div className="text-xs font-semibold text-[#83918D]">
                    Total Bookings: <strong className="text-[#C6A56B]">{bookings.length}</strong>
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] overflow-x-auto">
                {TABS.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setSearchParams({ tab: tab.key })}
                        className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                            activeTab === tab.key
                                ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                : "text-[#576561] dark:text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Bookings List */}
            {bookings.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                    <CalendarCheck className="w-10 h-10 mx-auto mb-3 text-[#C6A56B]" />
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        No bookings found under "{activeTab.replace(/_/g, " ")}"
                    </h3>
                    <p className="text-xs text-[#83918D] mt-1 mb-4">
                        Discover local services and post a request to schedule verified professionals.
                    </p>
                    <Link
                        to="/customer/services"
                        className="px-5 py-2.5 rounded-xl bg-[#C6A56B] text-[#0A1420] text-xs font-black"
                    >
                        Explore Services
                    </Link>
                </div>
            ) : (
                <div className="space-y-4">
                    {bookings.map((booking) => {
                        const isCompleted = [
                            "SERVICE_COMPLETED",
                            "CUSTOMER_CONFIRMED",
                            "PAYMENT_COMPLETED",
                            "RATING_COMPLETED",
                        ].includes(booking.status);

                        return (
                            <div
                                key={booking.id}
                                className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4 hover:border-[#C6A56B]/60 transition-all"
                            >
                                {/* Top Bar */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-black px-2.5 py-1 rounded-md bg-[#0A1420] text-[#C6A56B]">
                                            {booking.bookingId}
                                        </span>
                                        <span className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {booking.serviceName}
                                        </span>
                                    </div>

                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                            isCompleted
                                                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                                : booking.status === "SERVICE_STARTED"
                                                ? "bg-amber-500 text-black font-black animate-pulse"
                                                : "bg-blue-600 text-white"
                                        }`}
                                    >
                                        {booking.status.replace(/_/g, " ")}
                                    </span>
                                </div>

                                {/* Body Info */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                    {/* Assigned Provider */}
                                    <div className="space-y-1.5">
                                        <p className="text-[#83918D] uppercase font-bold text-[10px]">Assigned Professional</p>
                                        <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {booking.providerName}
                                        </p>
                                        <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#83918D]">
                                            <Phone className="w-3.5 h-3.5 text-[#C6A56B]" />
                                            <span>{booking.providerPhone}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#83918D]">
                                            <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                            <span className="truncate">{booking.address}</span>
                                        </div>
                                    </div>

                                    {/* Schedule & Start OTP */}
                                    <div className="space-y-1.5">
                                        <p className="text-[#83918D] uppercase font-bold text-[10px]">Scheduled Slot</p>
                                        <div className="flex items-center gap-1.5 text-[#101F30] dark:text-[#F8F6F1] font-semibold">
                                            <Clock className="w-3.5 h-3.5 text-[#C6A56B]" />
                                            <span>
                                                {booking.scheduledDate} at {booking.scheduledTime}
                                            </span>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300">
                                            <span className="text-[10px] uppercase font-black block">Start-Job OTP</span>
                                            <span className="font-mono text-base font-black tracking-widest text-[#C6A56B]">
                                                {booking.serviceOtp}
                                            </span>
                                            <span className="text-[10px] block opacity-80 mt-0.5">
                                                Share with technician upon arrival
                                            </span>
                                        </div>
                                    </div>

                                    {/* Amount & Payment */}
                                    <div className="p-3.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-1">
                                        <div className="flex justify-between">
                                            <span className="text-[#83918D]">Total Payable:</span>
                                            <span className="font-black text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                                ₹{booking.amount}
                                            </span>
                                        </div>
                                        <div className="flex justify-between text-[11px]">
                                            <span className="text-[#83918D]">Payment Method:</span>
                                            <span className="font-semibold">{booking.paymentMethod}</span>
                                        </div>
                                        <div className="flex justify-between text-[11px]">
                                            <span className="text-[#83918D]">Payment Status:</span>
                                            <span
                                                className={`font-bold ${
                                                    booking.paymentStatus === "PAID"
                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                        : "text-amber-500"
                                                }`}
                                            >
                                                {booking.paymentStatus}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Customer Actions */}
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {booking.status === "SERVICE_COMPLETED" && (
                                            <button
                                                type="button"
                                                onClick={() => handleConfirmCompleted(booking.bookingId)}
                                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Confirm Service Completed</span>
                                            </button>
                                        )}

                                        {booking.status === "CUSTOMER_CONFIRMED" && (
                                            <button
                                                type="button"
                                                onClick={() => setReviewModalBooking(booking)}
                                                className="px-4 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] font-black text-xs shadow-md transition-all flex items-center gap-1.5"
                                            >
                                                <Star className="w-3.5 h-3.5" />
                                                <span>Leave a Review</span>
                                            </button>
                                        )}

                                        <Link
                                            to={`/customer/messages?bookingId=${booking.bookingId}`}
                                            className="px-3.5 py-2 rounded-xl bg-[#182C43] hover:bg-[#101F30] text-[#C6A56B] font-bold text-xs transition-all flex items-center gap-1.5"
                                        >
                                            <MessageSquare className="w-3.5 h-3.5" />
                                            <span>Chat Provider</span>
                                        </Link>

                                        {["REQUESTED", "PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED"].includes(booking.status) && (
                                            <button
                                                type="button"
                                                onClick={() => setCancelModalBooking(booking)}
                                                className="px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                            >
                                                Cancel Booking
                                            </button>
                                        )}
                                    </div>

                                    <div className="text-xs text-[#83918D] font-mono">
                                        {booking.timeline.length} lifecycle events recorded
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Review Submission Modal */}
            {reviewModalBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Review {reviewModalBooking.providerName}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setReviewModalBooking(null)}
                                className="text-[#83918D]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#576561] dark:text-[#83918D]">
                            How was your experience for <strong>{reviewModalBooking.serviceName}</strong>?
                        </p>

                        <div className="flex items-center justify-center gap-2 py-2">
                            {[1, 2, 3, 4, 5].map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setRating(s)}
                                    className="p-1 text-amber-500 focus:outline-none"
                                >
                                    <Star
                                        className={`w-7 h-7 ${
                                            s <= rating ? "fill-amber-500" : "text-slate-300 dark:text-slate-700"
                                        }`}
                                    />
                                </button>
                            ))}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Your Feedback
                            </label>
                            <textarea
                                rows={3}
                                value={reviewComment}
                                onChange={(e) => setReviewComment(e.target.value)}
                                placeholder="Describe technician promptness, skill, neatness, and pricing…"
                                className="w-full px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleSubmitReview}
                                className="flex-1 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] font-black text-xs"
                            >
                                Post Review
                            </button>
                            <button
                                type="button"
                                onClick={() => setReviewModalBooking(null)}
                                className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Cancel Booking Modal */}
            {cancelModalBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
                    <div className="w-full max-w-sm p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-rose-600">Cancel Booking?</h3>
                            <button
                                type="button"
                                onClick={() => setCancelModalBooking(null)}
                                className="text-[#83918D]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#576561] dark:text-[#83918D]">
                            Are you sure you want to cancel booking <strong>{cancelModalBooking.bookingId}</strong>?
                        </p>

                        <input
                            type="text"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Reason for cancellation…"
                            className="w-full px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs focus:outline-none focus:border-[#C6A56B]"
                        />

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleConfirmCancel}
                                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
                            >
                                Confirm Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => setCancelModalBooking(null)}
                                className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold"
                            >
                                Back
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
