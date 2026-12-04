import React, { useState, useEffect, useCallback } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext, Link } from "react-router-dom";
import {
    Star,
    AlertCircle,
    RefreshCw,
    Clock,
    CheckCircle2,
    MessageSquarePlus,
} from "lucide-react";
import {
    getCustomerReviews,
    getCustomerBookings,
    submitReview,
    formatDisplayDate,
    type CustomerReviewItem,
    type CustomerBookingItem,
} from "../../features/customer/customerApi";

interface OutletContextType {
    showToast?: (msg: string) => void;
    refreshData?: () => Promise<void>;
}

export const CustomerReviewsPage: React.FC = () => {
    const context = useOutletContext<OutletContextType | null>();
    const [reviews, setReviews] = useState<CustomerReviewItem[]>([]);
    const [eligibleBookings, setEligibleBookings] = useState<CustomerBookingItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [activeBooking, setActiveBooking] = useState<CustomerBookingItem | null>(null);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [reviewList, paidBookings] = await Promise.all([
                getCustomerReviews(),
                getCustomerBookings({ status: "PAYMENT_COMPLETED" }).catch(
                    () => [] as CustomerBookingItem[]
                ),
            ]);
            setReviews(reviewList);
            const reviewedIds = new Set(reviewList.map((r) => r.bookingId));
            setEligibleBookings(
                paidBookings.filter(
                    (b) =>
                        b.status === "PAYMENT_COMPLETED" &&
                        !b.hasReview &&
                        !reviewedIds.has(b.bookingId)
                )
            );
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load your reviews."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    const openReviewForm = (booking: CustomerBookingItem) => {
        setActiveBooking(booking);
        setRating(5);
        setComment("");
        setSubmitError(null);
    };

    const handleSubmitReview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeBooking || submitting) return;
        setSubmitting(true);
        setSubmitError(null);
        try {
            const created = await submitReview({
                bookingId: activeBooking.bookingId,
                rating,
                comment: comment.trim(),
            });
            setReviews((prev) => [created, ...prev]);
            setEligibleBookings((prev) =>
                prev.filter((b) => b.bookingId !== activeBooking.bookingId)
            );
            setActiveBooking(null);
            setComment("");
            context?.showToast?.("Thank you! Your rating and review have been saved.");
            await context?.refreshData?.();
        } catch (err) {
            setSubmitError(
                err instanceof Error ? err.message : "Could not submit review."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="w-full space-y-6">
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#14231C] dark:text-[#F8FAFC]">
                        My Reviews & Quality Feedback
                    </h2>
                    <p className="text-xs text-[#64706A] dark:text-[#94A3B8] mt-0.5">
                        Rate verified professionals (1–5 stars) with an optional written review after payment completion
                    </p>
                </div>
            </PortalHeaderBanner>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadData()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {/* Rating Reminder / Eligibility Section */}
            {!loading && eligibleBookings.length > 0 ? (
                <div
                    className="p-5 rounded-[20px] bg-[#FDF1EC] dark:bg-[#D4AF37]/15 border border-[#F8E2D7] dark:border-[#D4AF37]/30 space-y-3"
                    data-testid="rating-reminder-banner"
                >
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#14231C] dark:text-[#F8FAFC]">
                        <Clock className="w-4 h-4 text-[#E06236]" />
                        <span>
                            Rating Reminder: You have {eligibleBookings.length} paid booking
                            {eligibleBookings.length > 1 ? "s" : ""} ready for feedback
                        </span>
                    </div>

                    <div className="space-y-2">
                        {eligibleBookings.map((b) => (
                            <div
                                key={b.bookingId}
                                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] text-xs"
                            >
                                <div>
                                    <p className="font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                        {b.serviceName}
                                    </p>
                                    <p className="text-[11px] text-[#7A857F]">
                                        Provider: {b.providerName} · {b.bookingId}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => openReviewForm(b)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E06236] hover:bg-[#CA5329] text-white text-xs font-bold transition-colors"
                                >
                                    <MessageSquarePlus className="w-3.5 h-3.5" />
                                    <span>Rate & Review</span>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            ) : !loading ? (
                <div
                    className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 text-xs"
                    data-testid="no-eligible-bookings-notice"
                >
                    <div className="flex items-center gap-2 text-[#5F6D66] dark:text-[#94A3B8]">
                        <CheckCircle2 className="w-4 h-4 text-[#E06236] shrink-0" />
                        <span>
                            No paid bookings (<code>PAYMENT_COMPLETED</code>) are awaiting a review right now.
                            Reviews unlock once payment for a completed booking is recorded.
                        </span>
                    </div>
                    <Link
                        to="/customer/bookings"
                        className="font-bold text-[#E06236] hover:underline"
                    >
                        View Bookings
                    </Link>
                </div>
            ) : null}

            {activeBooking && (
                <form
                    onSubmit={handleSubmitReview}
                    className="max-w-2xl p-6 rounded-[20px] bg-white dark:bg-[#131B29] border-2 border-[#E06236] space-y-4 shadow-[0_2px_8px_rgba(17,49,34,0.03)]"
                    data-testid="review-submission-form"
                >
                    <div className="flex items-center justify-between pb-2 border-b border-[#E7E5DE] dark:border-[#1E293B]">
                        <div>
                            <h3 className="text-sm font-extrabold text-[#14231C] dark:text-[#F8FAFC]">
                                Rate {activeBooking.providerName}
                            </h3>
                            <p className="text-[11px] text-[#7A857F]">
                                {activeBooking.serviceName} · {activeBooking.bookingId}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActiveBooking(null)}
                            className="text-xs font-bold text-[#7A857F]"
                        >
                            Close
                        </button>
                    </div>

                    <div>
                        <p className="text-[11px] font-bold uppercase text-[#7A857F] mb-2">
                            Select Rating (1–5 Stars) *
                        </p>
                        <div className="flex items-center gap-2">
                            {[1, 2, 3, 4, 5].map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    aria-label={`Rate ${s} star${s > 1 ? "s" : ""}`}
                                    onClick={() => setRating(s)}
                                    className="p-1 text-amber-500 focus:outline-none"
                                >
                                    <Star
                                        className={`w-7 h-7 ${
                                            s <= rating
                                                ? "fill-amber-500"
                                                : "text-slate-300 dark:text-slate-700"
                                        }`}
                                    />
                                </button>
                            ))}
                            <span className="ml-2 text-xs font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                {rating} / 5
                            </span>
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="optional-review-comment"
                            className="block text-[11px] font-bold uppercase text-[#7A857F] mb-1"
                        >
                            Written Review (Optional)
                        </label>
                        <textarea
                            id="optional-review-comment"
                            rows={3}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="Share feedback on punctuality, workmanship, and pricing (optional)…"
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs focus:outline-none focus:border-[#E06236]"
                        />
                    </div>

                    {submitError && (
                        <p className="text-xs font-semibold text-rose-600">{submitError}</p>
                    )}

                    <div className="flex items-center gap-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2.5 rounded-xl bg-[#E06236] hover:bg-[#CA5329] disabled:opacity-50 text-white text-xs font-bold transition"
                        >
                            {submitting ? "Submitting…" : "Submit Review"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveBooking(null)}
                            className="px-4 py-2.5 rounded-xl bg-[#F4F3EF] dark:bg-[#0B111A] text-[#2E3B35] dark:text-[#CBD5E1] text-xs font-bold"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-bold text-[#7A857F]">
                    Loading your reviews…
                </div>
            ) : reviews.length === 0 ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] space-y-2">
                    <Star className="w-10 h-10 mx-auto text-[#E06236] opacity-75" />
                    <h3 className="text-sm font-bold text-[#14231C] dark:text-[#F8FAFC]">
                        No Reviews Submitted Yet
                    </h3>
                    <p className="text-xs text-[#7A857F]">
                        Once a booking completes payment (<code>PAYMENT_COMPLETED</code>), your submitted ratings and reviews will appear here.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {reviews.map((rev) => (
                        <div
                            key={rev.id}
                            className="p-5 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="space-y-0.5">
                                    <h3 className="text-sm font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                        {rev.serviceName}
                                    </h3>
                                    <p className="text-xs text-[#D6582D] dark:text-[#E2B94B] font-semibold">
                                        Technician: {rev.providerName} • Ref: {rev.bookingId}
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <div className="flex items-center gap-0.5">
                                        {[...Array(rev.rating)].map((_, i) => (
                                            <Star key={i} className="w-4 h-4 text-amber-500 fill-amber-500" />
                                        ))}
                                    </div>
                                    <span className="text-[11px] text-[#7A857F]">
                                        {formatDisplayDate(rev.date)}
                                    </span>
                                </div>
                            </div>

                            {rev.comment ? (
                                <p className="text-xs text-[#5F6D66] dark:text-[#94A3B8] leading-relaxed">
                                    "{rev.comment}"
                                </p>
                            ) : (
                                <p className="text-xs italic text-[#7A857F]">
                                    Rated {rev.rating}/5 stars (no written comment added).
                                </p>
                            )}

                            {rev.providerReply && (
                                <div className="p-3 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border-l-2 border-[#E06236] text-xs">
                                    <span className="font-bold text-[#14231C] dark:text-[#F8FAFC] block mb-0.5">
                                        Response from {rev.providerName}:
                                    </span>
                                    <p className="text-[#5F6D66] dark:text-[#94A3B8]">{rev.providerReply}</p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
