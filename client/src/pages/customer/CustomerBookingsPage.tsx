import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, useOutletContext, useParams, Link } from "react-router-dom";
import {
    CalendarCheck,
    Clock,
    MapPin,
    Phone,
    CheckCircle2,
    Star,
    MessageSquare,
    AlertCircle,
    RefreshCw,
    ArrowLeft,
    ShieldAlert,
    CreditCard,
    UserCheck,
    XCircle,
    FileText,
    Calendar,
    Filter,
} from "lucide-react";
import {
    getCustomerBookings,
    getCustomerBookingById,
    confirmBooking,
    cancelBooking,
    submitReview,
    checkCustomerReviewEligibility,
    formatDisplayDate,
    type CustomerBookingItem,
    type CustomerProfileData,
    type ReviewEligibilityResponse,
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

const STATUS_FILTER_OPTIONS = [
    { value: "ALL", label: "All Statuses" },
    { value: "REQUESTED", label: "Requested" },
    { value: "PROVIDER_ASSIGNED", label: "Provider Assigned" },
    { value: "PROVIDER_ACCEPTED", label: "Provider Accepted" },
    { value: "PROVIDER_ARRIVED", label: "Provider Arrived" },
    { value: "SERVICE_STARTED", label: "Service Started" },
    { value: "SERVICE_COMPLETED", label: "Service Completed" },
    { value: "CUSTOMER_CONFIRMED", label: "Customer Confirmed" },
    { value: "PAYMENT_COMPLETED", label: "Payment Completed" },
    { value: "RATING_COMPLETED", label: "Rating Completed" },
    { value: "CANCELLED", label: "Cancelled" },
];

const SRS_LIFECYCLE_STEPS = [
    "REQUESTED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ACCEPTED",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
] as const;

const CUSTOMER_CANCELLABLE_STATUSES = [
    "REQUESTED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ACCEPTED",
];

const ADMIN_ONLY_CANCEL_STATUSES = [
    "PROVIDER_EN_ROUTE",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
];

function formatTimelineTimestamp(iso?: string): string {
    if (!iso) return "Timestamp unavailable";
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function getStatusBadgeClass(status: string): string {
    if (
        [
            "SERVICE_COMPLETED",
            "CUSTOMER_CONFIRMED",
            "PAYMENT_COMPLETED",
            "RATING_COMPLETED",
        ].includes(status)
    ) {
        return "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30";
    }
    if (status === "SERVICE_STARTED" || status === "PROVIDER_ARRIVED") {
        return "bg-amber-500 text-black font-black";
    }
    if (status === "CANCELLED") {
        return "bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30";
    }
    return "bg-blue-600 text-white";
}

function isBookingCustomerCancellable(booking: CustomerBookingItem): boolean {
    if (typeof booking.canCancel === "boolean") {
        return booking.canCancel;
    }
    return CUSTOMER_CANCELLABLE_STATUSES.includes(booking.status);
}

function requiresAdminCancelNotice(booking: CustomerBookingItem): boolean {
    if (typeof booking.requiresAdminCancellation === "boolean") {
        return booking.requiresAdminCancellation;
    }
    return ADMIN_ONLY_CANCEL_STATUSES.includes(booking.status);
}

export const CustomerBookingsPage: React.FC = () => {
    const { showToast, refreshData } = useOutletContext<OutletContextType>();
    const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
    const [searchParams, setSearchParams] = useSearchParams();

    const activeTab = searchParams.get("tab") || "ALL";
    const statusFilter = searchParams.get("status") || "ALL";
    const dateFilter = searchParams.get("date") || "";

    const [bookings, setBookings] = useState<CustomerBookingItem[]>([]);
    const [selectedBooking, setSelectedBooking] = useState<CustomerBookingItem | null>(null);
    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [actionBusy, setActionBusy] = useState(false);

    const [reviewModalBooking, setReviewModalBooking] = useState<CustomerBookingItem | null>(null);
    const [reviewEligibility, setReviewEligibility] = useState<ReviewEligibilityResponse | null>(null);
    const [cancelModalBooking, setCancelModalBooking] = useState<CustomerBookingItem | null>(null);
    const [rating, setRating] = useState(5);
    const [reviewComment, setReviewComment] = useState("");
    const [cancelReason, setCancelReason] = useState("");
    const [cancelFormError, setCancelFormError] = useState<string | null>(null);

    const updateSearchParam = (updates: Record<string, string>) => {
        const next = new URLSearchParams(searchParams);
        for (const [k, v] of Object.entries(updates)) {
            if (!v || v === "ALL") {
                if (k === "tab") {
                    next.set(k, "ALL");
                } else {
                    next.delete(k);
                }
            } else {
                next.set(k, v);
            }
        }
        setSearchParams(next);
    };

    const loadBookings = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await getCustomerBookings({
                filter: activeTab,
                status: statusFilter,
                date: dateFilter || undefined,
            });
            setBookings(data);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load your bookings."
            );
        } finally {
            setLoading(false);
        }
    }, [activeTab, statusFilter, dateFilter]);

    const loadBookingDetail = useCallback(async (id: string) => {
        setDetailLoading(true);
        setDetailError(null);
        try {
            const detail = await getCustomerBookingById(id);
            setSelectedBooking(detail);
        } catch (err) {
            setDetailError(
                err instanceof Error ? err.message : "Failed to load booking details."
            );
            setSelectedBooking(null);
        } finally {
            setDetailLoading(false);
        }
    }, []);

    useEffect(() => {
        if (routeBookingId) {
            void loadBookingDetail(routeBookingId);
        } else {
            setSelectedBooking(null);
            void loadBookings();
        }
    }, [routeBookingId, loadBookingDetail, loadBookings]);

    const reloadActiveView = async () => {
        if (routeBookingId) {
            await Promise.all([refreshData(), loadBookingDetail(routeBookingId)]);
        } else {
            await Promise.all([refreshData(), loadBookings()]);
        }
    };

    const handleConfirmCompleted = async (bookingId: string) => {
        setActionBusy(true);
        try {
            const res = await confirmBooking(bookingId);
            showToast(res.message);
            await reloadActiveView();
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Could not confirm booking completion."
            );
        } finally {
            setActionBusy(false);
        }
    };

    const openCancelModal = (booking: CustomerBookingItem) => {
        setCancelReason("");
        setCancelFormError(null);
        setCancelModalBooking(booking);
    };

    const handleConfirmCancel = async () => {
        if (!cancelModalBooking) return;
        const trimmed = cancelReason.trim();
        if (trimmed.length < 5) {
            setCancelFormError("Please enter a cancellation reason (at least 5 characters).");
            return;
        }
        setCancelFormError(null);
        setActionBusy(true);
        try {
            const res = await cancelBooking(cancelModalBooking.bookingId, trimmed);
            showToast(res.message);
            setCancelModalBooking(null);
            setCancelReason("");
            await reloadActiveView();
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not cancel booking.";
            setCancelFormError(msg);
            showToast(msg);
        } finally {
            setActionBusy(false);
        }
    };

    const openReviewModal = async (booking: CustomerBookingItem) => {
        setReviewModalBooking(booking);
        setReviewEligibility(null);
        setRating(5);
        setReviewComment("");
        try {
            const elig = await checkCustomerReviewEligibility(booking.bookingId);
            setReviewEligibility(elig);
        } catch {
            // Backend submitReview also enforces eligibility
        }
    };

    const handleSubmitReview = async () => {
        if (!reviewModalBooking) return;
        if (reviewEligibility && !reviewEligibility.eligible) {
            showToast(reviewEligibility.reason || "This booking is not eligible for review.");
            return;
        }
        setActionBusy(true);
        try {
            await submitReview({
                bookingId: reviewModalBooking.bookingId,
                rating,
                comment: reviewComment.trim(),
            });
            showToast("Review submitted successfully! Thank you for rating.");
            setReviewModalBooking(null);
            setReviewComment("");
            await reloadActiveView();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to submit review.");
        } finally {
            setActionBusy(false);
        }
    };

    const renderModals = () => (
        <>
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

                        {reviewEligibility && (
                            <p
                                className={`text-[11px] font-semibold ${
                                    reviewEligibility.eligible
                                        ? "text-[#9E7F46] dark:text-[#C6A56B]"
                                        : "text-rose-600"
                                }`}
                            >
                                {reviewEligibility.eligible
                                    ? `30-day review window: ${reviewEligibility.remainingDays} day${
                                          reviewEligibility.remainingDays > 1 ? "s" : ""
                                      } remaining`
                                    : reviewEligibility.reason}
                            </p>
                        )}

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
                                            s <= rating
                                                ? "fill-amber-500"
                                                : "text-slate-300 dark:text-slate-700"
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
                                disabled={actionBusy}
                                onClick={() => void handleSubmitReview()}
                                className="flex-1 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] disabled:opacity-50 text-[#0A1420] font-black text-xs"
                            >
                                {actionBusy ? "Posting…" : "Post Review"}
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

            {cancelModalBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cancel-booking-heading"
                        className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4"
                    >
                        <div className="flex items-center justify-between">
                            <h3
                                id="cancel-booking-heading"
                                className="text-base font-bold text-rose-600"
                            >
                                Cancel Booking {cancelModalBooking.bookingId}?
                            </h3>
                            <button
                                type="button"
                                onClick={() => setCancelModalBooking(null)}
                                className="text-[#83918D]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#576561] dark:text-[#83918D]">
                            Please tell us why you are cancelling{" "}
                            <strong>{cancelModalBooking.serviceName}</strong>. Cancellations are
                            only allowed before the provider arrives (<code>PROVIDER_ARRIVED</code>).
                        </p>

                        <div>
                            <label
                                htmlFor="booking-cancel-reason"
                                className="block text-[11px] font-bold uppercase text-[#83918D] mb-1"
                            >
                                Cancellation Reason *
                            </label>
                            <textarea
                                id="booking-cancel-reason"
                                rows={3}
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder="E.g. Schedule changed or issue already resolved…"
                                className="w-full px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs focus:outline-none focus:border-[#C6A56B]"
                            />
                            {cancelFormError && (
                                <p className="mt-1.5 text-xs font-semibold text-rose-600">
                                    {cancelFormError}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleConfirmCancel()}
                                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs"
                            >
                                {actionBusy ? "Cancelling…" : "Confirm Cancel"}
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
        </>
    );

    if (routeBookingId) {
        if (detailLoading) {
            return (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#83918D]">
                    Loading booking {routeBookingId}…
                </div>
            );
        }

        if (detailError || !selectedBooking) {
            return (
                <div className="space-y-4">
                    <Link
                        to="/customer/bookings"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C6A56B] hover:underline"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to All Bookings
                    </Link>

                    <div className="p-8 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 space-y-3">
                        <div className="flex items-center gap-2 text-sm font-bold">
                            <AlertCircle className="w-5 h-5" />
                            <span>{detailError || "Booking not found."}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => void loadBookingDetail(routeBookingId)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                        >
                            <RefreshCw className="w-3.5 h-3.5" /> Retry
                        </button>
                    </div>
                </div>
            );
        }

        const isCompleted = [
            "SERVICE_COMPLETED",
            "CUSTOMER_CONFIRMED",
            "PAYMENT_COMPLETED",
            "RATING_COMPLETED",
        ].includes(selectedBooking.status);
        const showStartOtp =
            selectedBooking.serviceOtp && !isCompleted && selectedBooking.status !== "CANCELLED";
        const recordedMap = new Map(
            selectedBooking.timeline.map((t) => [t.status, t])
        );
        const currentLifecycleIndex = SRS_LIFECYCLE_STEPS.indexOf(
            selectedBooking.status as (typeof SRS_LIFECYCLE_STEPS)[number]
        );
        const cancellable = isBookingCustomerCancellable(selectedBooking);
        const adminOnlyCancel = requiresAdminCancelNotice(selectedBooking);

        return (
            <div className="space-y-6" data-testid="booking-detail-view">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        to="/customer/bookings"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C6A56B] hover:underline"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to All Bookings
                    </Link>

                    <button
                        type="button"
                        onClick={() => void loadBookingDetail(selectedBooking.bookingId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#576561] dark:text-[#83918D] hover:border-[#C6A56B]"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Refresh
                    </button>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-6 space-y-6 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-black px-2.5 py-1 rounded-md bg-[#0A1420] text-[#C6A56B]">
                                    {selectedBooking.bookingId}
                                </span>
                                {selectedBooking.offerId && (
                                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D]">
                                        Request: {selectedBooking.offerId}
                                    </span>
                                )}
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${getStatusBadgeClass(
                                        selectedBooking.status
                                    )}`}
                                >
                                    {selectedBooking.status.replace(/_/g, " ")}
                                </span>
                            </div>

                            <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1] pt-1">
                                {selectedBooking.serviceName}
                            </h2>
                            <p className="text-xs text-[#83918D]">
                                {selectedBooking.category}
                                {selectedBooking.subcategory
                                    ? ` · ${selectedBooking.subcategory}`
                                    : ""}
                            </p>
                            {selectedBooking.description && (
                                <p className="text-xs text-[#576561] dark:text-[#CBD5E1] pt-1">
                                    {selectedBooking.description}
                                </p>
                            )}
                        </div>

                        <div className="text-right text-xs text-[#83918D]">
                            {selectedBooking.createdAt && (
                                <p>Booked on {formatTimelineTimestamp(selectedBooking.createdAt)}</p>
                            )}
                            {selectedBooking.confirmedAt && (
                                <p className="text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                                    Confirmed {formatTimelineTimestamp(selectedBooking.confirmedAt)}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                        {/* Provider Info */}
                        <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-wider text-[#83918D]">
                                Provider Information
                            </p>
                            <div className="flex items-center gap-3">
                                {selectedBooking.providerPhoto ? (
                                    <img
                                        src={selectedBooking.providerPhoto}
                                        alt={selectedBooking.providerName}
                                        className="w-11 h-11 rounded-full object-cover border border-[#C6A56B]/40"
                                    />
                                ) : (
                                    <div className="w-11 h-11 rounded-full bg-[#101F30] text-[#C6A56B] flex items-center justify-center font-black text-sm">
                                        {selectedBooking.providerName.charAt(0).toUpperCase()}
                                    </div>
                                )}
                                <div>
                                    <p className="font-bold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                        {selectedBooking.providerName}
                                    </p>
                                    <p className="text-[11px] text-[#83918D]">
                                        {selectedBooking.providerCategory || selectedBooking.category}
                                        {typeof selectedBooking.providerRating === "number"
                                            ? ` · ★ ${selectedBooking.providerRating}`
                                            : ""}
                                        {typeof selectedBooking.providerExperience === "number"
                                            ? ` · ${selectedBooking.providerExperience} yrs exp`
                                            : ""}
                                    </p>
                                </div>
                            </div>
                            {selectedBooking.providerPhone && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="flex items-center gap-1.5 text-[#576561] dark:text-[#83918D]">
                                        <Phone className="w-3.5 h-3.5 text-[#C6A56B]" />
                                        <span>{selectedBooking.providerPhone}</span>
                                    </p>
                                    <a
                                        href={`tel:${selectedBooking.providerPhone}`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-[11px] font-bold"
                                    >
                                        <Phone className="w-3 h-3" />
                                        <span>Call Provider</span>
                                    </a>
                                </div>
                            )}
                            {selectedBooking.providerServiceArea && (
                                <p className="flex items-center gap-1.5 text-[#576561] dark:text-[#83918D]">
                                    <UserCheck className="w-3.5 h-3.5 text-[#C6A56B]" />
                                    <span>Area: {selectedBooking.providerServiceArea}</span>
                                </p>
                            )}
                            {selectedBooking.providerId && (
                                <Link
                                    to={`/customer/professionals/${encodeURIComponent(selectedBooking.providerId)}`}
                                    className="inline-block text-[11px] font-bold text-[#C6A56B] hover:underline pt-1"
                                >
                                    View Provider Profile →
                                </Link>
                            )}
                        </div>

                        {/* Service Location & Schedule */}
                        <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-wider text-[#83918D]">
                                Service Location & Schedule
                            </p>
                            <p className="flex items-start gap-1.5 text-[#101F30] dark:text-[#F8F6F1] font-semibold">
                                <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0 mt-0.5" />
                                <span>{selectedBooking.address}</span>
                            </p>
                            <p className="flex items-center gap-1.5 text-[#576561] dark:text-[#CBD5E1]">
                                <Clock className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                <span>
                                    {formatDisplayDate(selectedBooking.scheduledDate)} at{" "}
                                    {selectedBooking.scheduledTime}
                                </span>
                            </p>
                            {showStartOtp && (
                                <div className="mt-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
                                    <span className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-300 block">
                                        Start-Job OTP
                                    </span>
                                    <span className="font-mono text-base font-black tracking-widest text-[#C6A56B]">
                                        {selectedBooking.serviceOtp}
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Payment Information */}
                        <div
                            className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2"
                            data-testid="booking-payment-info"
                        >
                            <p className="text-[10px] font-black uppercase tracking-wider text-[#83918D] flex items-center gap-1.5">
                                <CreditCard className="w-3.5 h-3.5 text-[#C6A56B]" />
                                Payment Information
                            </p>
                            <div className="flex justify-between">
                                <span className="text-[#83918D]">Total Amount:</span>
                                <span className="font-black text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                    ₹{selectedBooking.amount}
                                </span>
                            </div>
                            <div className="flex justify-between text-[11px]">
                                <span className="text-[#83918D]">Payment Method:</span>
                                <span className="font-semibold">{selectedBooking.paymentMethod}</span>
                            </div>
                            <div className="flex justify-between text-[11px]">
                                <span className="text-[#83918D]">Payment Status:</span>
                                <span
                                    className={`font-bold ${
                                        selectedBooking.paymentStatus === "PAID"
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : selectedBooking.paymentStatus === "REFUNDED"
                                              ? "text-blue-600 dark:text-blue-400"
                                              : "text-amber-500"
                                    }`}
                                >
                                    {selectedBooking.paymentStatus}
                                </span>
                            </div>
                            {selectedBooking.settlementStatus && (
                                <div className="flex justify-between text-[11px]">
                                    <span className="text-[#83918D]">Settlement:</span>
                                    <span className="font-semibold">
                                        {selectedBooking.settlementStatus}
                                    </span>
                                </div>
                            )}
                            {selectedBooking.paidAt && (
                                <div className="flex justify-between text-[11px]">
                                    <span className="text-[#83918D]">Paid At:</span>
                                    <span className="font-semibold">
                                        {formatTimelineTimestamp(selectedBooking.paidAt)}
                                    </span>
                                </div>
                            )}
                            {selectedBooking.transactionRef && (
                                <div className="flex justify-between text-[11px]">
                                    <span className="text-[#83918D]">Transaction Ref:</span>
                                    <span className="font-mono font-semibold">
                                        {selectedBooking.transactionRef}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Cancellation Details (when cancelled) or SRS Policy Notice */}
                    {selectedBooking.cancellationDetails && (
                        <div
                            className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900 space-y-1.5 text-xs"
                            data-testid="booking-cancellation-details"
                        >
                            <p className="font-black text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                                <XCircle className="w-4 h-4" />
                                Cancellation Details
                            </p>
                            <p className="text-[#101F30] dark:text-[#F8F6F1]">
                                <strong>Reason:</strong> {selectedBooking.cancellationDetails.reason}
                            </p>
                            <p className="text-[#576561] dark:text-[#83918D]">
                                <strong>Cancelled By:</strong>{" "}
                                <span className="capitalize">
                                    {selectedBooking.cancellationDetails.cancelledBy}
                                </span>
                                {selectedBooking.cancellationDetails.cancelledAt && (
                                    <>
                                        {" · "}
                                        <strong>At:</strong>{" "}
                                        {formatTimelineTimestamp(
                                            selectedBooking.cancellationDetails.cancelledAt
                                        )}
                                    </>
                                )}
                            </p>
                        </div>
                    )}

                    {adminOnlyCancel && (
                        <div
                            className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                            data-testid="admin-cancellation-notice"
                        >
                            <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200">
                                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>
                                    {selectedBooking.cancellationPolicyNote ||
                                        "After PROVIDER_ARRIVED, cancellation must be handled by Admin."}
                                </span>
                            </div>
                            <Link
                                to={`/customer/support?bookingId=${encodeURIComponent(
                                    selectedBooking.bookingId
                                )}`}
                                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold text-xs"
                            >
                                Contact Admin Support
                            </Link>
                        </div>
                    )}

                    {/* Booking Progress Timeline & Transition Timestamps */}
                    <div className="space-y-4 pt-2" data-testid="booking-timeline-section">
                        <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#C6A56B]" />
                            Booking Progress & Status Timeline
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Lifecycle Milestones */}
                            <div className="space-y-2">
                                <p className="text-[11px] font-bold uppercase text-[#83918D]">
                                    Lifecycle Progress
                                </p>
                                <ol className="space-y-2">
                                    {SRS_LIFECYCLE_STEPS.map((step, idx) => {
                                        const recorded = recordedMap.get(step);
                                        const reached =
                                            Boolean(recorded) ||
                                            (currentLifecycleIndex >= 0 &&
                                                idx <= currentLifecycleIndex);
                                        const isCurrent = selectedBooking.status === step;
                                        return (
                                            <li
                                                key={step}
                                                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                                                    isCurrent
                                                        ? "border-[#C6A56B] bg-[#C6A56B]/10 font-bold"
                                                        : reached
                                                          ? "border-emerald-500/30 bg-emerald-500/5"
                                                          : "border-[#E9E5DD] dark:border-[#1E344F] opacity-60"
                                                }`}
                                            >
                                                <span className="flex items-center gap-2">
                                                    <span
                                                        className={`w-2.5 h-2.5 rounded-full ${
                                                            reached
                                                                ? "bg-emerald-500"
                                                                : "bg-slate-300 dark:bg-slate-600"
                                                        }`}
                                                    />
                                                    <span>{step.replace(/_/g, " ")}</span>
                                                </span>
                                                <span className="text-[11px] text-[#83918D] font-mono">
                                                    {recorded?.timestamp
                                                        ? formatTimelineTimestamp(recorded.timestamp)
                                                        : reached
                                                          ? "Completed"
                                                          : "Pending"}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ol>
                            </div>

                            {/* Recorded Transitions Log */}
                            <div className="space-y-2">
                                <p className="text-[11px] font-bold uppercase text-[#83918D]">
                                    Transition Audit Log ({selectedBooking.timeline.length})
                                </p>
                                {selectedBooking.timeline.length === 0 ? (
                                    <p className="text-xs text-[#83918D]">
                                        No status transitions recorded yet.
                                    </p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {selectedBooking.timeline.map((event, idx) => (
                                            <div
                                                key={`${event.status}-${idx}`}
                                                className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs space-y-1"
                                            >
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <span className="font-black text-[#101F30] dark:text-[#F8F6F1]">
                                                        {event.status.replace(/_/g, " ")}
                                                    </span>
                                                    <span className="text-[11px] font-mono text-[#83918D]">
                                                        {formatTimelineTimestamp(event.timestamp)}
                                                    </span>
                                                </div>
                                                {event.note && (
                                                    <p className="text-[#576561] dark:text-[#CBD5E1]">
                                                        {event.note}
                                                    </p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Actions Footer */}
                    <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                        {selectedBooking.status === "SERVICE_COMPLETED" && (
                            <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() =>
                                    void handleConfirmCompleted(selectedBooking.bookingId)
                                }
                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-md flex items-center gap-1.5"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Confirm Service Completed</span>
                            </button>
                        )}

                        {(selectedBooking.status === "CUSTOMER_CONFIRMED" ||
                            selectedBooking.status === "PAYMENT_COMPLETED") &&
                            !selectedBooking.hasReview && (
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => void openReviewModal(selectedBooking)}
                                    className="px-4 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] disabled:opacity-50 text-[#0A1420] font-black text-xs shadow-md flex items-center gap-1.5"
                                >
                                    <Star className="w-3.5 h-3.5" />
                                    <span>Leave a Review</span>
                                </button>
                            )}

                        {selectedBooking.providerId &&
                            !["REQUESTED", "PROVIDER_ASSIGNED"].includes(
                                selectedBooking.status
                            ) && (
                                <Link
                                    to={`/customer/messages?bookingId=${encodeURIComponent(
                                        selectedBooking.bookingId
                                    )}`}
                                    className="px-3.5 py-2 rounded-xl bg-[#182C43] hover:bg-[#101F30] text-[#C6A56B] font-bold text-xs flex items-center gap-1.5"
                                >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>Chat Provider</span>
                                </Link>
                            )}

                        {cancellable && (
                            <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => openCancelModal(selectedBooking)}
                                className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/20"
                            >
                                Cancel Booking
                            </button>
                        )}
                    </div>
                </div>

                {renderModals()}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        My Service Bookings
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        View all bookings, filter by status and date, inspect timelines, confirm completion, or cancel before arrival
                    </p>
                </div>

                <div className="text-xs font-semibold text-[#83918D]">
                    Total Bookings: <strong className="text-[#C6A56B]">{bookings.length}</strong>
                </div>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadBookings()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {/* Category Tabs + Exact Status & Date Filters */}
            <div className="space-y-3">
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] overflow-x-auto">
                    {TABS.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() =>
                                updateSearchParam({ tab: tab.key, status: "ALL" })
                            }
                            className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                                activeTab === tab.key && statusFilter === "ALL"
                                    ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                    : "text-[#576561] dark:text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                    <div className="flex items-center gap-2 text-xs">
                        <Filter className="w-3.5 h-3.5 text-[#C6A56B]" />
                        <label
                            htmlFor="booking-status-filter"
                            className="font-bold text-[#576561] dark:text-[#83918D]"
                        >
                            Status:
                        </label>
                        <select
                            id="booking-status-filter"
                            aria-label="Filter by status"
                            value={statusFilter}
                            onChange={(e) =>
                                updateSearchParam({ status: e.target.value })
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        >
                            {STATUS_FILTER_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                        <Calendar className="w-3.5 h-3.5 text-[#C6A56B]" />
                        <label
                            htmlFor="booking-date-filter"
                            className="font-bold text-[#576561] dark:text-[#83918D]"
                        >
                            Scheduled Date:
                        </label>
                        <input
                            id="booking-date-filter"
                            type="date"
                            aria-label="Filter by date"
                            value={dateFilter}
                            onChange={(e) =>
                                updateSearchParam({ date: e.target.value })
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>

                    {(statusFilter !== "ALL" || dateFilter) && (
                        <button
                            type="button"
                            onClick={() =>
                                updateSearchParam({ status: "ALL", date: "" })
                            }
                            className="ml-auto px-3 py-1.5 rounded-lg text-xs font-bold text-[#C6A56B] hover:underline"
                        >
                            Clear Filters
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#83918D]">
                    Loading your bookings…
                </div>
            ) : bookings.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                    <CalendarCheck className="w-10 h-10 mx-auto mb-3 text-[#C6A56B]" />
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        No bookings match the selected filters
                    </h3>
                    <p className="text-xs text-[#83918D] mt-1 mb-4">
                        Discover local services and post a request to schedule verified professionals.
                    </p>
                    <Link
                        to="/customer/services"
                        className="inline-block px-5 py-2.5 rounded-xl bg-[#C6A56B] text-[#0A1420] text-xs font-black"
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

                        const showStartOtp =
                            booking.serviceOtp &&
                            !isCompleted &&
                            booking.status !== "CANCELLED";

                        const latestEvent =
                            booking.timeline.length > 0
                                ? booking.timeline[booking.timeline.length - 1]
                                : null;

                        const cancellable = isBookingCustomerCancellable(booking);
                        const adminOnlyCancel = requiresAdminCancelNotice(booking);

                        return (
                            <div
                                key={booking.id}
                                className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4 hover:border-[#C6A56B]/60 transition-all"
                            >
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
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${getStatusBadgeClass(
                                            booking.status
                                        )}`}
                                    >
                                        {booking.status.replace(/_/g, " ")}
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                    <div className="space-y-1.5">
                                        <p className="text-[#83918D] uppercase font-bold text-[10px]">
                                            Assigned Professional
                                        </p>
                                        <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {booking.providerName}
                                        </p>
                                        {booking.providerPhone && (
                                            <div className="flex items-center gap-2 text-[#576561] dark:text-[#83918D]">
                                                <Phone className="w-3.5 h-3.5 text-[#C6A56B]" />
                                                <a
                                                    href={`tel:${booking.providerPhone}`}
                                                    className="font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:text-[#C6A56B] underline decoration-[#C6A56B]/50"
                                                >
                                                    {booking.providerPhone}
                                                </a>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#83918D]">
                                            <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                            <span className="truncate">{booking.address}</span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <p className="text-[#83918D] uppercase font-bold text-[10px]">
                                            Scheduled Slot
                                        </p>
                                        <div className="flex items-center gap-1.5 text-[#101F30] dark:text-[#F8F6F1] font-semibold">
                                            <Clock className="w-3.5 h-3.5 text-[#C6A56B]" />
                                            <span>
                                                {formatDisplayDate(booking.scheduledDate)} at{" "}
                                                {booking.scheduledTime}
                                            </span>
                                        </div>
                                        {showStartOtp && (
                                            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300">
                                                <span className="text-[10px] uppercase font-black block">
                                                    Start-Job OTP
                                                </span>
                                                <span className="font-mono text-base font-black tracking-widest text-[#C6A56B]">
                                                    {booking.serviceOtp}
                                                </span>
                                            </div>
                                        )}
                                    </div>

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

                                {booking.cancellationDetails && (
                                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                                        <strong>Cancelled:</strong>{" "}
                                        {booking.cancellationDetails.reason}
                                        {booking.cancellationDetails.cancelledAt && (
                                            <span className="ml-2 opacity-80">
                                                ({formatTimelineTimestamp(booking.cancellationDetails.cancelledAt)})
                                            </span>
                                        )}
                                    </div>
                                )}

                                {adminOnlyCancel && (
                                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-2">
                                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                                        <span>
                                            After PROVIDER_ARRIVED, cancellation must be handled by Admin.
                                        </span>
                                    </div>
                                )}

                                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Link
                                            to={`/customer/bookings/${encodeURIComponent(
                                                booking.bookingId
                                            )}`}
                                            className="px-3.5 py-2 rounded-xl border border-[#C6A56B] text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#C6A56B]/15 font-bold text-xs transition-all"
                                        >
                                            View Details & Timeline
                                        </Link>

                                        {booking.status === "SERVICE_COMPLETED" && (
                                            <button
                                                type="button"
                                                disabled={actionBusy}
                                                onClick={() =>
                                                    void handleConfirmCompleted(booking.bookingId)
                                                }
                                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Confirm Service Completed</span>
                                            </button>
                                        )}

                                        {(booking.status === "CUSTOMER_CONFIRMED" ||
                                            booking.status === "PAYMENT_COMPLETED") &&
                                            !booking.hasReview && (
                                                <button
                                                    type="button"
                                                    disabled={actionBusy}
                                                    onClick={() => void openReviewModal(booking)}
                                                    className="px-4 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] disabled:opacity-50 text-[#0A1420] font-black text-xs shadow-md transition-all flex items-center gap-1.5"
                                                >
                                                    <Star className="w-3.5 h-3.5" />
                                                    <span>Leave a Review</span>
                                                </button>
                                            )}

                                        {booking.providerId &&
                                            !["REQUESTED", "PROVIDER_ASSIGNED"].includes(
                                                booking.status
                                            ) && (
                                                <Link
                                                    to={`/customer/messages?bookingId=${encodeURIComponent(
                                                        booking.bookingId
                                                    )}`}
                                                    className="px-3.5 py-2 rounded-xl bg-[#182C43] hover:bg-[#101F30] text-[#C6A56B] font-bold text-xs transition-all flex items-center gap-1.5"
                                                >
                                                    <MessageSquare className="w-3.5 h-3.5" />
                                                    <span>Chat Provider</span>
                                                </Link>
                                            )}

                                        {cancellable && (
                                            <button
                                                type="button"
                                                disabled={actionBusy}
                                                onClick={() => openCancelModal(booking)}
                                                className="px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                            >
                                                Cancel Booking
                                            </button>
                                        )}
                                    </div>

                                    <div className="text-[11px] text-[#83918D] font-mono">
                                        {latestEvent
                                            ? `Last update: ${latestEvent.status.replace(/_/g, " ")} (${formatTimelineTimestamp(
                                                  latestEvent.timestamp
                                              )})`
                                            : `${booking.timeline.length} lifecycle events`}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {renderModals()}
        </div>
    );
};
