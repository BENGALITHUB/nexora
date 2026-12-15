import React, { useState, useEffect, useCallback } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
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
    formatDisplayDate,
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
    { key: "CANCELLED", label: 
        "Cancelled" },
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
        return "bg-amber-500 text-black font-bold";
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

    const handleSubmitReview = async () => {
        if (!reviewModalBooking) return;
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D14]/75 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                            <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Review {reviewModalBooking.providerName}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setReviewModalBooking(null)}
                                className="text-[#8C877E]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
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
                                            s <= rating
                                                ? "fill-amber-500"
                                                : "text-slate-300 dark:text-slate-700"
                                        }`}
                                    />
                                </button>
                            ))}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#8C877E] mb-1 uppercase">
                                Your Feedback
                            </label>
                            <textarea
                                rows={3}
                                value={reviewComment}
                                onChange={(e) => setReviewComment(e.target.value)}
                                placeholder="Describe technician promptness, skill, neatness, and pricing…"
                                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs focus:outline-none focus:border-[#B89A56]"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleSubmitReview()}
                                className="flex-1 py-2.5 rounded-xl bg-[#B89A56] hover:bg-[#2E2C27] disabled:opacity-50 text-white font-bold text-xs transition"
                            >
                                {actionBusy ? "Posting…" : "Post Review"}
                            </button>
                            <button
                                type="button"
                                onClick={() => setReviewModalBooking(null)}
                                className="px-4 py-2.5 rounded-xl bg-[#F2EFE9] dark:bg-[#0B111A] text-[#2E2C27] dark:text-[#CBD5E1] text-xs font-bold"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {cancelModalBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D14]/75 backdrop-blur-sm">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cancel-booking-heading"
                        className="w-full max-w-md p-6 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-4"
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
                                className="text-[#8C877E]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Please tell us why you are cancelling{" "}
                            <strong>{cancelModalBooking.serviceName}</strong>. Cancellations are
                            only allowed before the provider arrives (<code>PROVIDER_ARRIVED</code>).
                        </p>

                        <div>
                            <label
                                htmlFor="booking-cancel-reason"
                                className="block text-[11px] font-bold uppercase text-[#8C877E] mb-1"
                            >
                                Cancellation Reason *
                            </label>
                            <textarea
                                id="booking-cancel-reason"
                                rows={3}
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder="E.g. Schedule changed or issue already resolved…"
                                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs focus:outline-none focus:border-[#B89A56]"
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
                                className="px-4 py-2.5 rounded-xl bg-[#F2EFE9] dark:bg-[#0B111A] text-[#2E2C27] dark:text-[#CBD5E1] text-xs font-bold"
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
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]">
                    Loading booking {routeBookingId}…
                </div>
            );
        }

        if (detailError || !selectedBooking) {
            return (
                <div className="space-y-4">
                    <Link
                        to="/customer/bookings"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E7F46] hover:underline"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to All Bookings
                    </Link>

                    <div className="p-8 rounded-[20px] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 space-y-3">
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

        const showStartOtp =
            Boolean(selectedBooking.serviceOtp) &&
            selectedBooking.status === "PROVIDER_ARRIVED";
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
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E7F46] hover:underline"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to All Bookings
                    </Link>

                    <button
                        type="button"
                        onClick={() => void loadBookingDetail(selectedBooking.bookingId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] hover:border-[#B89A56]"
                    >
                        <RefreshCw className="w-3.5 h-3.5 text-[#9E7F46]" />
                        Refresh
                    </button>
                </div>

                <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-6 space-y-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-[#1C1B18] text-white">
                                    {selectedBooking.bookingId}
                                </span>
                                {selectedBooking.offerId && (
                                    <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F2EFE9] dark:bg-[#0B111A] text-[#8C877E]">
                                        Request: {selectedBooking.offerId}
                                    </span>
                                )}
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${getStatusBadgeClass(
                                        selectedBooking.status
                                    )}`}
                                >
                                    {selectedBooking.status.replace(/_/g, " ")}
                                </span>
                            </div>

                            <h2 className="text-xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] pt-1">
                                {selectedBooking.serviceName}
                            </h2>
                            <p className="text-xs text-[#8C877E]">
                                {selectedBooking.category}
                                {selectedBooking.subcategory
                                    ? ` · ${selectedBooking.subcategory}`
                                    : ""}
                            </p>
                            {selectedBooking.description && (
                                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] pt-1">
                                    {selectedBooking.description}
                                </p>
                            )}
                        </div>

                        <div className="text-right text-xs text-[#8C877E]">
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
                        <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C877E]">
                                Provider Information
                            </p>
                            <div className="flex items-center gap-3">
                                {selectedBooking.providerPhoto ? (
                                    <img
                                        src={selectedBooking.providerPhoto}
                                        alt={selectedBooking.providerName}
                                        className="w-11 h-11 rounded-full object-cover border border-[#EAE6DC]"
                                    />
                                ) : (
                                    <div className="w-11 h-11 rounded-full bg-[#1C1B18] text-white flex items-center justify-center font-extrabold text-sm">
                                        {selectedBooking.providerName.charAt(0).toUpperCase()}
                                    </div>
                                )}
                                <div>
                                    <p className="font-bold text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {selectedBooking.providerName}
                                    </p>
                                    <p className="text-[11px] text-[#8C877E]">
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
                                    <p className="flex items-center gap-1.5 text-[#6B675E] dark:text-[#94A3B8]">
                                        <Phone className="w-3.5 h-3.5 text-[#9E7F46]" />
                                        <span>{selectedBooking.providerPhone}</span>
                                    </p>
                                    <a
                                        href={`tel:${selectedBooking.providerPhone}`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-[11px] font-bold"
                                    >
                                        <Phone className="w-3 h-3" />
                                        <span>Call Provider</span>
                                    </a>
                                </div>
                            )}
                            {selectedBooking.providerServiceArea && (
                                <p className="flex items-center gap-1.5 text-[#6B675E] dark:text-[#94A3B8]">
                                    <UserCheck className="w-3.5 h-3.5 text-[#9E7F46]" />
                                    <span>Area: {selectedBooking.providerServiceArea}</span>
                                </p>
                            )}
                            {selectedBooking.providerId && (
                                <Link
                                    to={`/customer/professionals/${encodeURIComponent(selectedBooking.providerId)}`}
                                    className="inline-block text-[11px] font-bold text-[#9E7F46] hover:underline pt-1"
                                >
                                    View Provider Profile →
                                </Link>
                            )}
                        </div>

                        {/* Service Location & Schedule */}
                        <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C877E]">
                                Service Location & Schedule
                            </p>
                            <p className="flex items-start gap-1.5 text-[#1C1B18] dark:text-[#F8FAFC] font-semibold">
                                <MapPin className="w-3.5 h-3.5 text-[#9E7F46] shrink-0 mt-0.5" />
                                <span>{selectedBooking.address}</span>
                            </p>
                            <p className="flex items-center gap-1.5 text-[#6B675E] dark:text-[#94A3B8]">
                                <Clock className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                                <span>
                                    {formatDisplayDate(selectedBooking.scheduledDate)} at{" "}
                                    {selectedBooking.scheduledTime}
                                </span>
                            </p>
                            {showStartOtp && (
                                <div className="mt-2 p-3 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border border-[#EDE0C2] dark:border-[#D4AF37]/30 space-y-1">
                                    <span className="text-[10px] font-bold uppercase text-[#9E7F46] dark:text-[#E2B94B] block">
                                        Start-Job Security Code
                                    </span>
                                    <p className="text-[11px] text-[#6B675E] dark:text-[#CBD5E1]">
                                        Your provider has arrived. Share this security code to allow work to begin.
                                    </p>
                                    <div className="flex items-center justify-between gap-2 pt-0.5">
                                        <span className="font-mono text-lg font-extrabold tracking-widest text-[#9E7F46] dark:text-[#E2B94B]">
                                            {selectedBooking.serviceOtp}
                                        </span>
                                        {selectedBooking.startJobOtp?.expiresAt && (
                                            <span className="text-[10px] font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                                                Expires:{" "}
                                                {new Date(
                                                    selectedBooking.startJobOtp.expiresAt
                                                ).toLocaleTimeString([], {
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                })}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Payment Information */}
                        <div
                            className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2"
                            data-testid="booking-payment-info"
                        >
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C877E] flex items-center gap-1.5">
                                <CreditCard className="w-3.5 h-3.5 text-[#9E7F46]" />
                                Payment Information
                            </p>
                            <div className="flex justify-between">
                                <span className="text-[#8C877E]">Total Amount:</span>
                                <span className="font-extrabold text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                    ₹{selectedBooking.amount}
                                </span>
                            </div>
                            <div className="flex justify-between text-[11px]">
                                <span className="text-[#8C877E]">Payment Method:</span>
                                <span className="font-semibold">{selectedBooking.paymentMethod}</span>
                            </div>
                            <div className="flex justify-between text-[11px]">
                                <span className="text-[#8C877E]">Payment Status:</span>
                                <span
                                    className={`font-bold ${
                                        selectedBooking.paymentStatus === "PAID"
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : selectedBooking.paymentStatus === "REFUNDED"
                                              ? "text-blue-600 dark:text-blue-400"
                                              : "text-[#9E7F46] dark:text-[#E2B94B]"
                                    }`}
                                >
                                    {selectedBooking.paymentStatus}
                                </span>
                            </div>
                            {selectedBooking.settlementStatus && (
                                <div className="flex justify-between text-[11px]">
                                    <span className="text-[#8C877E]">Settlement:</span>
                                    <span className="font-semibold">
                                        {selectedBooking.settlementStatus}
                                    </span>
                                </div>
                            )}
                            {selectedBooking.paidAt && (
                                <div className="flex justify-between text-[11px]">
                                    <span className="text-[#8C877E]">Paid At:</span>
                                    <span className="font-semibold">
                                        {formatTimelineTimestamp(selectedBooking.paidAt)}
                                    </span>
                                </div>
                            )}
                            {selectedBooking.transactionRef && (
                                <div className="flex justify-between text-[11px]">
                                    <span className="text-[#8C877E]">Transaction Ref:</span>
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
                            <p className="font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                                <XCircle className="w-4 h-4" />
                                Cancellation Details
                            </p>
                            <p className="text-[#1C1B18] dark:text-[#F8FAFC]">
                                <strong>Reason:</strong> {selectedBooking.cancellationDetails.reason}
                            </p>
                            <p className="text-[#6B675E] dark:text-[#94A3B8]">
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
                        <h3 className="text-sm font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#9E7F46]" />
                            Booking Progress & Status Timeline
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Lifecycle Milestones */}
                            <div className="space-y-2">
                                <p className="text-[11px] font-bold uppercase text-[#8C877E]">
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
                                                        ? "border-[#B89A56] bg-[#FAF1DA] dark:bg-[#D4AF37]/15 font-bold"
                                                        : reached
                                                          ? "border-emerald-500/30 bg-emerald-500/5"
                                                          : "border-[#EAE6DC] dark:border-[#1E293B] opacity-60"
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
                                                <span className="text-[11px] text-[#8C877E] font-mono">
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
                                <p className="text-[11px] font-bold uppercase text-[#8C877E]">
                                    Transition Audit Log ({selectedBooking.timeline.length})
                                </p>
                                {selectedBooking.timeline.length === 0 ? (
                                    <p className="text-xs text-[#8C877E]">
                                        No status transitions recorded yet.
                                    </p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {selectedBooking.timeline.map((event, idx) => (
                                            <div
                                                key={`${event.status}-${idx}`}
                                                className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs space-y-1"
                                            >
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                        {event.status.replace(/_/g, " ")}
                                                    </span>
                                                    <span className="text-[11px] font-mono text-[#8C877E]">
                                                        {formatTimelineTimestamp(event.timestamp)}
                                                    </span>
                                                </div>
                                                {event.note && (
                                                    <p className="text-[#6B675E] dark:text-[#94A3B8]">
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
                    <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                        {selectedBooking.status === "SERVICE_COMPLETED" && (
                            <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() =>
                                    void handleConfirmCompleted(selectedBooking.bookingId)
                                }
                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center gap-1.5"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Confirm Service Completed</span>
                            </button>
                        )}

                        {selectedBooking.status === "PAYMENT_COMPLETED" &&
                            !selectedBooking.hasReview && (
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => setReviewModalBooking(selectedBooking)}
                                    className="px-4 py-2 rounded-xl bg-[#B89A56] hover:bg-[#2E2C27] disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center gap-1.5"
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
                                    className="px-3.5 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] text-white font-semibold text-xs flex items-center gap-1.5"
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
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Service Bookings
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        View all bookings, filter by status and date, inspect timelines, confirm completion, or cancel before arrival
                    </p>
                </div>

                <div className="px-4 py-1.5 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                    Total Bookings: <strong className="text-[#1C1B18] dark:text-[#E2B94B]">{bookings.length}</strong>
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
                        onClick={() => void loadBookings()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {/* Category Tabs + Exact Status & Date Filters */}
            <div className="space-y-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                    {TABS.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() =>
                                updateSearchParam({ tab: tab.key, status: "ALL" })
                            }
                            className={`px-4 py-2 rounded-full text-xs whitespace-nowrap transition-all ${
                                activeTab === tab.key && statusFilter === "ALL"
                                    ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] font-bold shadow-xs border border-[#B89A56]"
                                    : "bg-white dark:bg-[#131B29] text-[#2E2C27] dark:text-[#CBD5E1] font-semibold border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/60"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B]">
                    <div className="flex items-center gap-2 text-xs">
                        <Filter className="w-3.5 h-3.5 text-[#9E7F46]" />
                        <label
                            htmlFor="booking-status-filter"
                            className="font-bold text-[#6B675E] dark:text-[#94A3B8]"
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
                            className="px-3 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            {STATUS_FILTER_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                        <Calendar className="w-3.5 h-3.5 text-[#9E7F46]" />
                        <label
                            htmlFor="booking-date-filter"
                            className="font-bold text-[#6B675E] dark:text-[#94A3B8]"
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
                            className="px-3 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    {(statusFilter !== "ALL" || dateFilter) && (
                        <button
                            type="button"
                            onClick={() =>
                                updateSearchParam({ status: "ALL", date: "" })
                            }
                            className="ml-auto px-3 py-1.5 rounded-full text-xs font-bold text-[#9E7F46] hover:underline"
                        >
                            Clear Filters
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]">
                    Loading your bookings…
                </div>
            ) : bookings.length === 0 ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B]">
                    <CalendarCheck className="w-10 h-10 mx-auto mb-3 text-[#9E7F46]" />
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No bookings match the selected filters
                    </h3>
                    <p className="text-xs text-[#8C877E] mt-1 mb-4">
                        Discover local services and post a request to schedule verified professionals.
                    </p>
                    <Link
                        to="/customer/services"
                        className="inline-block px-5 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition"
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

                        const latestEvent =
                            booking.timeline.length > 0
                                ? booking.timeline[booking.timeline.length - 1]
                                : null;

                        const cancellable = isBookingCustomerCancellable(booking);
                        const adminOnlyCancel = requiresAdminCancelNotice(booking);
                        const isCancelled = booking.status === "CANCELLED";

                        const cardAccent = isCancelled
                            ? {
                                  leftBorder: "border-l-[#F43F5E] dark:border-l-[#FB7185]",
                                  pill: "bg-[#FEECEC] dark:bg-rose-500/15 text-[#E11D48] dark:text-rose-400 border border-[#FECDD3] dark:border-rose-500/30",
                                  dot: "bg-[#E11D48] dark:bg-rose-400",
                              }
                            : isCompleted
                              ? {
                                    leftBorder: "border-l-[#10B981] dark:border-l-[#34D399]",
                                    pill: "bg-[#E6F4EC] dark:bg-emerald-500/15 text-[#16A34A] dark:text-emerald-400 border border-[#CBEAD7] dark:border-emerald-500/30",
                                    dot: "bg-[#16A34A] dark:bg-emerald-400",
                                }
                              : {
                                    leftBorder: "border-l-[#D97706] dark:border-l-[#E2B94B]",
                                    pill: "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/30",
                                    dot: "bg-[#D97706] dark:bg-[#E2B94B]",
                                };

                        return (
                            <div
                                key={booking.id}
                                className={`rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] border-l-[3px] ${cardAccent.leftBorder} p-5 shadow-[0_2px_10px_-3px_rgba(28,27,24,0.06)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] space-y-4 hover:border-[#B89A56]/50 transition-all`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                                    <div className="flex items-center gap-2.5">
                                        <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-[#1C1B18] dark:bg-[#1C273A] text-white dark:text-[#E2B94B]">
                                            {booking.bookingId}
                                        </span>
                                        <span className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {booking.serviceName}
                                        </span>
                                    </div>

                                    <span
                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider ${cardAccent.pill}`}
                                    >
                                        <span className={`w-1.5 h-1.5 rounded-full ${cardAccent.dot}`} />
                                        {booking.status.replace(/_/g, " ")}
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                    <div className="space-y-1.5">
                                        <p className="text-[#8C877E] uppercase font-bold text-[10px]">
                                            Assigned Professional
                                        </p>
                                        <p className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {booking.providerName}
                                        </p>
                                        {booking.providerPhone && (
                                            <div className="flex items-center gap-2 text-[#6B675E] dark:text-[#94A3B8]">
                                                <Phone className="w-3.5 h-3.5 text-[#9E7F46]" />
                                                <a
                                                    href={`tel:${booking.providerPhone}`}
                                                    className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:text-[#9E7F46] underline decoration-[#E06236]/50"
                                                >
                                                    {booking.providerPhone}
                                                </a>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-1.5 text-[#6B675E] dark:text-[#94A3B8]">
                                            <MapPin className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                                            <span className="truncate">{booking.address}</span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <p className="text-[#8C877E] uppercase font-bold text-[10px]">
                                            Scheduled Slot
                                        </p>
                                        <div className="flex items-center gap-1.5 text-[#1C1B18] dark:text-[#F8FAFC] font-semibold">
                                            <Clock className="w-3.5 h-3.5 text-[#9E7F46]" />
                                            <span>
                                                {formatDisplayDate(booking.scheduledDate)} at{" "}
                                                {booking.scheduledTime}
                                            </span>
                                        </div>
                                        {booking.status === "PROVIDER_ARRIVED" && booking.serviceOtp && (
                                            <div className="p-2.5 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border border-[#EDE0C2] dark:border-[#D4AF37]/30 text-[#9E7F46] dark:text-[#E2B94B] space-y-0.5">
                                                <span className="text-[10px] uppercase font-bold block">
                                                    Provider Arrived — Start-Job OTP
                                                </span>
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-mono text-base font-extrabold tracking-widest text-[#9E7F46] dark:text-[#E2B94B]">
                                                        {booking.serviceOtp}
                                                    </span>
                                                    {booking.startJobOtp?.expiresAt && (
                                                        <span className="text-[10px] text-[#6B675E] dark:text-[#94A3B8]">
                                                            Expires{" "}
                                                            {new Date(
                                                                booking.startJobOtp.expiresAt
                                                            ).toLocaleTimeString([], {
                                                                hour: "2-digit",
                                                                minute: "2-digit",
                                                            })}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-1">
                                        <div className="flex justify-between">
                                            <span className="text-[#8C877E]">Total Payable:</span>
                                            <span className="font-extrabold text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                                ₹{booking.amount}
                                            </span>
                                        </div>
                                        <div className="flex justify-between text-[11px]">
                                            <span className="text-[#8C877E]">Payment Method:</span>
                                            <span className="font-semibold">{booking.paymentMethod}</span>
                                        </div>
                                        <div className="flex justify-between text-[11px]">
                                            <span className="text-[#8C877E]">Payment Status:</span>
                                            <span
                                                className={`font-bold ${
                                                    booking.paymentStatus === "PAID"
                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                        : "text-[#9E7F46] dark:text-[#E2B94B]"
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

                                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Link
                                            to={`/customer/bookings/${encodeURIComponent(
                                                booking.bookingId
                                            )}`}
                                            className="px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#B89A56] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A] font-semibold text-xs transition-all"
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
                                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Confirm Service Completed</span>
                                            </button>
                                        )}

                                        {booking.status === "PAYMENT_COMPLETED" &&
                                            !booking.hasReview && (
                                                <button
                                                    type="button"
                                                    disabled={actionBusy}
                                                    onClick={() => setReviewModalBooking(booking)}
                                                    className="px-4 py-2 rounded-xl bg-[#B89A56] hover:bg-[#2E2C27] disabled:opacity-50 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5"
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
                                                    className="px-3.5 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] font-semibold text-xs transition-all flex items-center gap-1.5"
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

                                    <div className="text-[11px] text-[#8C877E] font-mono">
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
