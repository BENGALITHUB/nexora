import React, { useState, useEffect, useCallback } from "react";
import { useOutletContext, Link } from "react-router-dom";
import {
    Star,
    AlertCircle,
    RefreshCw,
    Clock,
    CheckCircle2,
    MessageSquarePlus,
    Shield,
    Lock,
} from "lucide-react";
import {
    checkCustomerReviewEligibility,
    getCustomerReviews,
    getCustomerReceivedReviews,
    getCustomerBookings,
    submitReview,
    reviseCustomerReview,
    formatDisplayDate,
    type CustomerReviewItem,
    type CustomerBookingItem,
    type ReviewEligibilityResponse,
} from "../../features/customer/customerApi";

interface OutletContextType {
    showToast?: (msg: string) => void;
    refreshData?: () => Promise<void>;
}

const ELIGIBLE_STATUSES = new Set(["CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED"]);

function computeRemainingDays(confirmedAt?: string): number | null {
    if (!confirmedAt) return null;
    const ms = new Date(confirmedAt).getTime();
    if (Number.isNaN(ms)) return null;
    const expires = ms + 30 * 86_400_000;
    const diff = expires - Date.now();
    return diff > 0 ? Math.ceil(diff / 86_400_000) : 0;
}

function getModerationBadgeClass(status?: CustomerReviewItem["moderationStatus"]) {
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

export const CustomerReviewsPage: React.FC = () => {
    const context = useOutletContext<OutletContextType | null>();
    const [reviews, setReviews] = useState<CustomerReviewItem[]>([]);
    const [receivedReviews, setReceivedReviews] = useState<CustomerReviewItem[]>([]);
    const [eligibleBookings, setEligibleBookings] = useState<CustomerBookingItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [activeBooking, setActiveBooking] = useState<CustomerBookingItem | null>(null);
    const [eligibility, setEligibility] = useState<ReviewEligibilityResponse | null>(null);
    const [checkingEligibility, setCheckingEligibility] = useState(false);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [successBanner, setSuccessBanner] = useState<string | null>(null);
    const [revisingReviewId, setRevisingReviewId] = useState<string | null>(null);
    const [revisedComment, setRevisedComment] = useState("");
    const [revisingBusy, setRevisingBusy] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [reviewList, confirmedBookings, paidBookings, receivedRes] = await Promise.all([
                getCustomerReviews(),
                getCustomerBookings({ status: "CUSTOMER_CONFIRMED" }).catch(
                    () => [] as CustomerBookingItem[]
                ),
                getCustomerBookings({ status: "PAYMENT_COMPLETED" }).catch(
                    () => [] as CustomerBookingItem[]
                ),
                getCustomerReceivedReviews().catch(() => ({
                    summary: { totalReviews: 0, averageRating: 0 },
                    items: [] as CustomerReviewItem[],
                })),
            ]);

            setReviews(reviewList);
            setReceivedReviews(Array.isArray(receivedRes?.items) ? receivedRes.items : []);

            const reviewedIds = new Set(reviewList.map((r) => r.bookingId));
            const mergedMap = new Map<string, CustomerBookingItem>();
            for (const b of [...confirmedBookings, ...paidBookings]) {
                if (
                    ELIGIBLE_STATUSES.has(b.status) &&
                    !b.hasReview &&
                    !reviewedIds.has(b.bookingId)
                ) {
                    mergedMap.set(b.bookingId, b);
                }
            }
            setEligibleBookings(Array.from(mergedMap.values()));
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

    const openReviewForm = async (booking: CustomerBookingItem) => {
        setActiveBooking(booking);
        setRating(5);
        setComment("");
        setSubmitError(null);
        setSuccessBanner(null);
        setEligibility(null);
        setCheckingEligibility(true);
        try {
            const res = await checkCustomerReviewEligibility(booking.bookingId);
            if (res && typeof res.eligible === "boolean") {
                setEligibility(res);
                if (!res.eligible) {
                    setSubmitError(res.reason || "This booking is not eligible for review.");
                }
            }
        } catch (err) {
            setSubmitError(
                err instanceof Error ? err.message : "Could not verify review eligibility."
            );
        } finally {
            setCheckingEligibility(false);
        }
    };

    const handleSubmitReview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeBooking || submitting) return;
        if (eligibility && !eligibility.eligible) {
            setSubmitError(eligibility.reason || "This booking is not eligible for review.");
            return;
        }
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
            setSuccessBanner(
                `Review submitted for ${activeBooking.providerName} (${activeBooking.bookingId}).`
            );
            setActiveBooking(null);
            setEligibility(null);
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
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    My Reviews &amp; Quality Feedback
                </h2>
                <p className="text-xs text-[#83918D]">
                    Rate verified professionals (1–5 stars) with an optional written review within 30 days of confirmed service completion.
                </p>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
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

            {successBanner && (
                <div
                    role="status"
                    className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
                >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successBanner}</span>
                </div>
            )}

            {/* Rating Reminder / Eligibility Section */}
            {!loading && eligibleBookings.length > 0 ? (
                <div
                    className="p-5 rounded-2xl bg-[#C6A56B]/15 border border-[#C6A56B]/50 space-y-3"
                    data-testid="rating-reminder-banner"
                >
                    <div className="flex items-center gap-2 text-xs font-black text-[#101F30] dark:text-[#F8F6F1]">
                        <Clock className="w-4 h-4 text-[#C6A56B]" />
                        <span>
                            Pending Reviews: You have {eligibleBookings.length} confirmed booking
                            {eligibleBookings.length > 1 ? "s" : ""} ready for feedback (30-day window)
                        </span>
                    </div>

                    <div className="space-y-2">
                        {eligibleBookings.map((b) => {
                            const remDays = computeRemainingDays(b.confirmedAt);
                            return (
                                <div
                                    key={b.bookingId}
                                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                                >
                                    <div className="space-y-0.5">
                                        <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {b.serviceName}
                                        </p>
                                        <p className="text-[11px] text-[#83918D]">
                                            Provider: {b.providerName} · {b.bookingId}
                                            {b.scheduledDate ? ` · ${formatDisplayDate(b.scheduledDate)}` : ""}
                                        </p>
                                        {remDays !== null && (
                                            <p className="text-[11px] font-semibold text-[#9E7F46] dark:text-[#C6A56B]">
                                                {remDays > 0
                                                    ? `${remDays} day${remDays > 1 ? "s" : ""} remaining to review`
                                                    : "30-day review window expired"}
                                            </p>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => void openReviewForm(b)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-colors"
                                    >
                                        <MessageSquarePlus className="w-3.5 h-3.5" />
                                        <span>Rate &amp; Review</span>
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : !loading ? (
                <div
                    className="p-4 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex flex-wrap items-center justify-between gap-3 text-xs"
                    data-testid="no-eligible-bookings-notice"
                >
                    <div className="flex items-center gap-2 text-[#576561] dark:text-[#83918D]">
                        <CheckCircle2 className="w-4 h-4 text-[#C6A56B] shrink-0" />
                        <span>
                            No confirmed bookings are awaiting a review right now.
                            Reviews unlock as soon as you confirm service completion (within 30 days, independent of payment status).
                        </span>
                    </div>
                    <Link
                        to="/customer/bookings"
                        className="font-bold text-[#C6A56B] hover:underline"
                    >
                        View Bookings
                    </Link>
                </div>
            ) : null}

            {activeBooking && (
                <form
                    onSubmit={handleSubmitReview}
                    className="max-w-2xl p-6 rounded-2xl bg-white dark:bg-[#101F30] border-2 border-[#C6A56B] space-y-4 shadow-sm"
                    data-testid="review-submission-form"
                >
                    <div className="flex items-center justify-between pb-2 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                        <div>
                            <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                                Review Provider: {activeBooking.providerName}
                            </h3>
                            <p className="text-[11px] text-[#83918D]">
                                {activeBooking.serviceName} · {activeBooking.bookingId}
                                {activeBooking.scheduledDate
                                    ? ` · ${formatDisplayDate(activeBooking.scheduledDate)}`
                                    : ""}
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

                    {checkingEligibility ? (
                        <p className="text-xs text-[#83918D]">Verifying 30-day review eligibility…</p>
                    ) : eligibility?.eligible && eligibility.expiresAt ? (
                        <div className="p-2.5 rounded-xl bg-[#C6A56B]/10 border border-[#C6A56B]/30 text-[11px] font-semibold text-[#9E7F46] dark:text-[#C6A56B] flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                                Submission deadline: {formatDisplayDate(eligibility.expiresAt)} (
                                {eligibility.remainingDays} day{eligibility.remainingDays > 1 ? "s" : ""} remaining)
                            </span>
                        </div>
                    ) : null}

                    <div>
                        <p className="text-[11px] font-bold uppercase text-[#83918D] mb-2">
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
                            <span className="ml-2 text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                {rating} / 5
                            </span>
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="optional-review-comment"
                            className="block text-[11px] font-bold uppercase text-[#83918D] mb-1"
                        >
                            Written Review (Optional)
                        </label>
                        <textarea
                            id="optional-review-comment"
                            rows={3}
                            maxLength={1000}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="Share feedback on punctuality, workmanship, and professionalism (optional)…"
                            className="w-full px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs focus:outline-none focus:border-[#C6A56B]"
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
                            disabled={submitting || (eligibility !== null && !eligibility.eligible)}
                            className="px-5 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] disabled:opacity-50 text-[#0A1420] text-xs font-black"
                        >
                            {submitting ? "Submitting…" : "Submit Review"}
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

            {/* My Submitted Reviews */}
            <div className="space-y-3">
                <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                    My Submitted Reviews ({reviews.length})
                </h3>
                {loading ? (
                    <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#83918D]">
                        Loading your reviews…
                    </div>
                ) : reviews.length === 0 ? (
                    <div className="p-10 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                        <Star className="w-9 h-9 mx-auto text-[#C6A56B] opacity-70" />
                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            No Reviews Submitted Yet
                        </h3>
                        <p className="text-xs text-[#83918D]">
                            Once you confirm service completion on a booking, your submitted ratings and moderation status will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {reviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="space-y-0.5">
                                        <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {rev.serviceName}
                                        </h4>
                                        <p className="text-xs text-[#C6A56B] font-semibold">
                                            Technician: {rev.providerName} • Ref: {rev.bookingId}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${getModerationBadgeClass(
                                                rev.moderationStatus
                                            )}`}
                                        >
                                            <Shield className="w-3 h-3" />
                                            {rev.moderationStatus || "PUBLISHED"}
                                        </span>
                                        <span className="text-[11px] text-[#83918D]">
                                            {formatDisplayDate(rev.date)}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-0.5">
                                    {[...Array(rev.rating)].map((_, i) => (
                                        <Star key={i} className="w-4 h-4 text-amber-500 fill-amber-500" />
                                    ))}
                                </div>

                                {rev.comment ? (
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] leading-relaxed">
                                        "{rev.comment}"
                                    </p>
                                ) : (
                                    <p className="text-xs italic text-[#83918D]">
                                        Rated {rev.rating}/5 stars (no written comment added).
                                    </p>
                                )}

                                {rev.providerReply && (
                                    <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border-l-2 border-[#C6A56B] text-xs">
                                        <span className="font-bold text-[#101F30] dark:text-[#F8F6F1] block mb-0.5">
                                            Response from {rev.providerName}:
                                        </span>
                                        <p className="text-[#576561] dark:text-[#83918D]">{rev.providerReply}</p>
                                    </div>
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
                                                    placeholder="Update your written review (star rating cannot be changed)..."
                                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                                                />
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={revisingBusy}
                                                        onClick={async () => {
                                                            setRevisingBusy(true);
                                                            try {
                                                                const updated = await reviseCustomerReview(
                                                                    rev.reviewId,
                                                                    revisedComment.trim()
                                                                );
                                                                setReviews((prev) =>
                                                                    prev.map((item) =>
                                                                        item.reviewId === rev.reviewId ? updated : item
                                                                    )
                                                                );
                                                                setRevisingReviewId(null);
                                                                setSuccessBanner(
                                                                    `Revised comment submitted for ${rev.bookingId}.`
                                                                );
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

            {/* Private Provider-to-Customer Reviews Received */}
            {!loading && receivedReviews.length > 0 && (
                <div className="space-y-3 pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                            Feedback Received from Providers ({receivedReviews.length})
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-[#576561] dark:text-[#B3C1BD]">
                            <Lock className="w-3 h-3" /> Private — Visible only to you &amp; Admin
                        </span>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {receivedReviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-2.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {rev.reviewerName || "Assigned Provider"} · {rev.serviceName}
                                        </p>
                                        <p className="text-[11px] text-[#83918D]">Ref: {rev.bookingId}</p>
                                    </div>
                                    <div className="flex items-center gap-0.5">
                                        {[...Array(rev.rating)].map((_, i) => (
                                            <Star key={i} className="w-4 h-4 text-amber-500 fill-amber-500" />
                                        ))}
                                    </div>
                                </div>
                                {rev.comment && (
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                        "{rev.comment}"
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
