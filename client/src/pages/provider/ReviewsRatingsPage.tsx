import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Star,
    CheckCircle2,
    AlertCircle,
    RefreshCw,
    Clock,
    Lock,
    MessageSquarePlus,
    Shield,
} from "lucide-react";
import {
    checkProviderReviewEligibility,
    formatDisplayDate,
    getProviderBookings,
    getProviderReceivedReviews,
    getProviderSubmittedReviews,
    reviseProviderReview,
    submitProviderReview,
    type ProviderBookingItem,
    type ProviderReviewEligibility,
    type TwoWayReviewItem,
} from "../../features/provider/providerApi";

interface OutletContextType {
    showToast?: (msg: string) => void;
}

const CONFIRMED_STATUSES = new Set([
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
]);

function getModerationBadgeClass(status?: TwoWayReviewItem["moderationStatus"]) {
    switch (status) {
        case "FLAGGED":
            return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
        case "HIDDEN":
        case "REMOVED":
            return "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30";
        default:
            return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    }
}

export const ReviewsRatingsPage: React.FC = () => {
    const context = useOutletContext<OutletContextType | null>();
    const [receivedSummary, setReceivedSummary] = useState({ totalReviews: 0, averageRating: 0 });
    const [receivedReviews, setReceivedReviews] = useState<TwoWayReviewItem[]>([]);
    const [submittedReviews, setSubmittedReviews] = useState<TwoWayReviewItem[]>([]);
    const [eligibleBookings, setEligibleBookings] = useState<ProviderBookingItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [activeBooking, setActiveBooking] = useState<ProviderBookingItem | null>(null);
    const [eligibility, setEligibility] = useState<ProviderReviewEligibility | null>(null);
    const [checkingEligibility, setCheckingEligibility] = useState(false);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [revisingReviewId, setRevisingReviewId] = useState<string | null>(null);
    const [revisedComment, setRevisedComment] = useState("");
    const [revisingBusy, setRevisingBusy] = useState(false);

    const loadAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [receivedRes, submittedList, completedBookings] = await Promise.all([
                getProviderReceivedReviews(),
                getProviderSubmittedReviews(),
                getProviderBookings("COMPLETED").catch(() => [] as ProviderBookingItem[]),
            ]);

            setReceivedSummary(receivedRes.summary || { totalReviews: 0, averageRating: 0 });
            setReceivedReviews(Array.isArray(receivedRes.items) ? receivedRes.items : []);
            setSubmittedReviews(Array.isArray(submittedList) ? submittedList : []);

            const reviewedBookingIds = new Set(submittedList.map((r) => r.bookingId));
            setEligibleBookings(
                completedBookings.filter(
                    (b) =>
                        CONFIRMED_STATUSES.has(b.status) &&
                        !b.hasReview &&
                        !reviewedBookingIds.has(b.bookingId)
                )
            );
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load reviews.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadAll();
    }, [loadAll]);

    const ratingBreakdown = useMemo(() => {
        const total = receivedReviews.length;
        return [5, 4, 3, 2, 1].map((stars) => {
            const count = receivedReviews.filter((r) => Math.round(r.rating) === stars).length;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return {
                label: `${stars} Star${stars > 1 ? "s" : ""}`,
                count,
                pct: `${pct}%`,
            };
        });
    }, [receivedReviews]);

    const openReviewCustomer = async (booking: ProviderBookingItem) => {
        setActiveBooking(booking);
        setRating(5);
        setComment("");
        setSubmitError(null);
        setSuccessMessage(null);
        setEligibility(null);
        setCheckingEligibility(true);
        try {
            const res = await checkProviderReviewEligibility(booking.bookingId);
            setEligibility(res);
            if (!res.eligible) {
                setSubmitError(res.reason || "This booking is not eligible for review.");
            }
        } catch (err) {
            setSubmitError(
                err instanceof Error ? err.message : "Could not verify review eligibility."
            );
        } finally {
            setCheckingEligibility(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeBooking || submitting) return;
        if (eligibility && !eligibility.eligible) {
            setSubmitError(eligibility.reason || "This booking is not eligible for review.");
            return;
        }
        setSubmitting(true);
        setSubmitError(null);
        try {
            const created = await submitProviderReview({
                bookingId: activeBooking.bookingId,
                rating,
                comment: comment.trim(),
            });
            setSubmittedReviews((prev) => [created, ...prev]);
            setEligibleBookings((prev) =>
                prev.filter((b) => b.bookingId !== activeBooking.bookingId)
            );
            setSuccessMessage(
                `Private review submitted for ${activeBooking.customerName} (${activeBooking.bookingId}).`
            );
            setActiveBooking(null);
            setEligibility(null);
            setComment("");
            context?.showToast?.("Customer review submitted.");
        } catch (err) {
            setSubmitError(
                err instanceof Error ? err.message : "Failed to submit customer review."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6 w-full">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Reviews &amp; Ratings
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Review customers on confirmed bookings and view feedback received from customers.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => void loadAll()}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                    <span>Refresh</span>
                </button>
            </div>

            {error && (
                <div
                    role="alert"
                    className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
                >
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button type="button" onClick={() => void loadAll()} className="underline font-bold">
                        Retry
                    </button>
                </div>
            )}

            {successMessage && (
                <div
                    role="status"
                    className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
                >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMessage}</span>
                </div>
            )}

            {/* Pending Customer Reviews */}
            {!loading && eligibleBookings.length > 0 && (
                <div className="p-5 rounded-2xl bg-[#C6A56B]/15 border border-[#C6A56B]/40 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-black text-[#101F30] dark:text-[#F8F6F1]">
                            <Clock className="w-4 h-4 text-[#C6A56B]" />
                            <span>
                                Confirmed Bookings Ready for Customer Review ({eligibleBookings.length})
                            </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#576561] dark:text-[#B3C1BD]">
                            <Lock className="w-3 h-3" /> Private to Customer &amp; Admin
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {eligibleBookings.map((b) => (
                            <div
                                key={b.bookingId}
                                className="p-3.5 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-3 text-xs"
                            >
                                <div className="min-w-0">
                                    <p className="font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                        {b.customerName} · {b.serviceName}
                                    </p>
                                    <p className="text-[11px] text-[#83918D]">
                                        {b.bookingId} · {formatDisplayDate(b.scheduledDate)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void openReviewCustomer(b)}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black shrink-0"
                                >
                                    <MessageSquarePlus className="w-3.5 h-3.5" />
                                    <span>Review Customer</span>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Review Customer Submission Form */}
            {activeBooking && (
                <form
                    onSubmit={handleSubmit}
                    className="max-w-2xl p-6 rounded-2xl bg-white dark:bg-[#101F30] border-2 border-[#C6A56B] space-y-4 shadow-sm"
                    data-testid="provider-review-form"
                >
                    <div className="flex items-center justify-between pb-2 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                        <div>
                            <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                                Review Customer: {activeBooking.customerName}
                            </h3>
                            <p className="text-[11px] text-[#83918D]">
                                {activeBooking.serviceName} · {activeBooking.bookingId}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActiveBooking(null)}
                            className="text-xs font-bold text-[#83918D]"
                        >
                            Close
                        </button>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#0A1420] text-[11px] text-[#576561] dark:text-[#B3C1BD] flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                        <span>
                            Provider reviews of customers remain private (visible only to the reviewed customer and Admin).
                        </span>
                    </div>

                    {checkingEligibility ? (
                        <p className="text-xs text-[#83918D]">Checking 30-day eligibility…</p>
                    ) : eligibility?.eligible && eligibility.expiresAt ? (
                        <p className="text-[11px] font-semibold text-[#9E7F46] dark:text-[#C6A56B]">
                            Deadline: {formatDisplayDate(eligibility.expiresAt)} ({eligibility.remainingDays} days remaining)
                        </p>
                    ) : null}

                    <div>
                        <p className="text-[11px] font-bold uppercase text-[#83918D] mb-2">
                            Rating (1–5 Stars) *
                        </p>
                        <div className="flex items-center gap-2">
                            {[1, 2, 3, 4, 5].map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    aria-label={`Rate ${s} star${s > 1 ? "s" : ""}`}
                                    onClick={() => setRating(s)}
                                    className="p-1 text-amber-500"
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
                            <span className="ml-2 text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                {rating} / 5
                            </span>
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="provider-review-comment"
                            className="block text-[11px] font-bold uppercase text-[#83918D] mb-1"
                        >
                            Written Feedback (Optional)
                        </label>
                        <textarea
                            id="provider-review-comment"
                            rows={3}
                            maxLength={1000}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="Share feedback on communication, site readiness, and cooperation (optional)…"
                            className="w-full px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                        />
                    </div>

                    {submitError && (
                        <p role="alert" className="text-xs font-semibold text-rose-600">
                            {submitError}
                        </p>
                    )}

                    <div className="flex items-center gap-2">
                        <button
                            type="submit"
                            disabled={submitting || checkingEligibility || (eligibility !== null && !eligibility.eligible)}
                            className="px-5 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] disabled:opacity-50 text-[#0A1420] text-xs font-black"
                        >
                            {submitting ? "Submitting…" : "Submit Customer Review"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveBooking(null)}
                            className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {/* Received Customer Reviews Hero & Breakdown */}
            <div className="space-y-4">
                <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                    Received Customer Reviews ({receivedSummary.totalReviews})
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm flex flex-col items-center justify-center text-center">
                        <div className="text-4xl font-black text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-1">
                            <span>{receivedSummary.averageRating.toFixed(1)}</span>
                            <span className="text-xl text-[#83918D] font-normal">/ 5</span>
                        </div>
                        <div className="flex items-center gap-1 my-2">
                            {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                    key={s}
                                    className={`w-4 h-4 ${
                                        s <= Math.round(receivedSummary.averageRating)
                                            ? "text-amber-500 fill-amber-500"
                                            : "text-slate-300 dark:text-slate-700"
                                    }`}
                                />
                            ))}
                        </div>
                        <p className="text-xs font-bold text-[#83918D]">
                            Based on {receivedSummary.totalReviews} Verified Review
                            {receivedSummary.totalReviews === 1 ? "" : "s"}
                        </p>
                    </div>

                    <div className="md:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#83918D] mb-3">
                            Rating Breakdown
                        </h4>
                        {ratingBreakdown.map((row) => (
                            <div key={row.label} className="flex items-center gap-3 text-xs">
                                <span className="w-16 font-semibold text-[#83918D]">{row.label}</span>
                                <div className="flex-1 h-2 rounded-full bg-[#E9E5DD] dark:bg-[#1E344F] overflow-hidden">
                                    <div
                                        className="h-full bg-[#C6A56B] rounded-full"
                                        style={{ width: row.pct }}
                                    />
                                </div>
                                <span className="w-16 text-right font-mono text-[11px] text-[#83918D]">
                                    {row.count} ({row.pct})
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {receivedReviews.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-center text-xs text-[#83918D]">
                        No customer reviews received yet.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {receivedReviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-2.5"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                {rev.reviewerName}
                                            </h4>
                                            {rev.verifiedBooking && (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                                    <CheckCircle2 className="w-3 h-3" /> Verified Booking
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-[#C6A56B] font-semibold">
                                            {rev.serviceName} • Ref: {rev.bookingId}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-0.5">
                                            {[...Array(rev.rating)].map((_, i) => (
                                                <Star key={i} className="w-4 h-4 text-amber-500 fill-amber-500" />
                                            ))}
                                        </div>
                                        <span className="text-[11px] text-[#83918D]">
                                            {formatDisplayDate(rev.date)}
                                        </span>
                                    </div>
                                </div>
                                {rev.comment ? (
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] leading-relaxed">
                                        "{rev.comment}"
                                    </p>
                                ) : (
                                    <p className="text-xs italic text-[#83918D]">
                                        Rated {rev.rating}/5 stars (no written comment).
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* My Submitted Reviews (Private Provider -> Customer) */}
            <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                        My Reviews (Submitted to Customers) ({submittedReviews.length})
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-[#576561] dark:text-[#B3C1BD]">
                        <Lock className="w-3 h-3" /> Private — Visible only to reviewed Customer &amp; Admin
                    </span>
                </div>

                {submittedReviews.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-center text-xs text-[#83918D]">
                        You have not submitted any customer reviews yet.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {submittedReviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-2.5"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {rev.revieweeName} · {rev.serviceName}
                                        </h4>
                                        <p className="text-[11px] text-[#83918D]">
                                            Ref: {rev.bookingId} · {formatDisplayDate(rev.date)}
                                        </p>
                                    </div>
                                    <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${getModerationBadgeClass(
                                            rev.moderationStatus
                                        )}`}
                                    >
                                        <Shield className="w-3 h-3" />
                                        {rev.moderationStatus || "PUBLISHED"}
                                    </span>
                                </div>
                                <div className="flex items-center gap-0.5">
                                    {[...Array(rev.rating)].map((_, i) => (
                                        <Star key={i} className="w-4 h-4 text-amber-500 fill-amber-500" />
                                    ))}
                                </div>
                                {rev.comment ? (
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                        "{rev.comment}"
                                    </p>
                                ) : (
                                    <p className="text-xs italic text-[#83918D]">
                                        Rated {rev.rating}/5 stars (no written comment).
                                    </p>
                                )}
                                {(rev.revisionRequested || rev.moderationStatus === "REVISION_REQUIRED") && (
                                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2 text-xs">
                                        <p className="font-bold text-amber-700 dark:text-amber-300">
                                            Admin Revision Requested{rev.revisionReason ? `: ${rev.revisionReason}` : ""}
                                        </p>
                                        {revisingReviewId === rev.reviewId ? (
                                            <div className="space-y-2">
                                                <textarea
                                                    rows={2}
                                                    maxLength={1000}
                                                    value={revisedComment}
                                                    onChange={(e) => setRevisedComment(e.target.value)}
                                                    placeholder="Update written feedback (rating cannot be changed)..."
                                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                                                />
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={revisingBusy}
                                                        onClick={async () => {
                                                            setRevisingBusy(true);
                                                            try {
                                                                const updated = await reviseProviderReview(
                                                                    rev.reviewId,
                                                                    revisedComment.trim()
                                                                );
                                                                setSubmittedReviews((prev) =>
                                                                    prev.map((item) =>
                                                                        item.reviewId === rev.reviewId ? updated : item
                                                                    )
                                                                );
                                                                setRevisingReviewId(null);
                                                                setSuccessMessage(`Revised review submitted for ${rev.bookingId}.`);
                                                            } catch (err) {
                                                                setError(
                                                                    err instanceof Error
                                                                        ? err.message
                                                                        : "Failed to revise review."
                                                                );
                                                            } finally {
                                                                setRevisingBusy(false);
                                                            }
                                                        }}
                                                        className="px-3 py-1.5 rounded-lg bg-[#C6A56B] text-[#0A1420] font-black text-xs"
                                                    >
                                                        {revisingBusy ? "Submitting…" : "Resubmit Comment"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setRevisingReviewId(null)}
                                                        className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-bold"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setRevisingReviewId(rev.reviewId);
                                                    setRevisedComment(rev.comment || "");
                                                }}
                                                className="px-3 py-1.5 rounded-lg bg-[#C6A56B] text-[#0A1420] font-black text-xs"
                                            >
                                                Edit &amp; Resubmit Comment
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
