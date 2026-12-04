import React, { useState, useEffect } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useSearchParams, useOutletContext } from "react-router-dom";
import {
    CalendarCheck,
    MapPin,
    Clock,
    Phone,
    CheckCircle2,
    Truck,
    MapPinCheck,
    ShieldCheck,
    KeyRound,
} from "lucide-react";
import {
    getProviderBookings,
    updateBookingStatus,
    type ProviderBookingItem,
    type ProviderProfileData,
} from "../../features/provider/providerApi";
import {
    fetchProviderManpowerAssignments,
    recordProviderManpowerAttendance,
    downloadManpowerPdf,
    type ManpowerAssignmentRecord,
} from "../../features/manpower/manpowerApi";

interface OutletContextType {
    profile: ProviderProfileData;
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

export const MyBookingsPage: React.FC = () => {
    const { showToast, refreshData } = useOutletContext<OutletContextType>();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get("tab") || "ALL";

    const [bookings, setBookings] = useState<ProviderBookingItem[]>([]);
    const [manpowerAssignments, setManpowerAssignments] = useState<ManpowerAssignmentRecord[]>([]);
    const [otpModalBooking, setOtpModalBooking] = useState<ProviderBookingItem | null>(null);
    const [enteredOtp, setEnteredOtp] = useState("");
    const [selectedBookingDetails, setSelectedBookingDetails] = useState<ProviderBookingItem | null>(null);

    const loadBookings = async (filter: string) => {
        try {
            const [data, assignments] = await Promise.all([
                getProviderBookings(filter),
                fetchProviderManpowerAssignments().catch(() => []),
            ]);
            setBookings(data);
            setManpowerAssignments(assignments);
        } finally {
        }
    };

    useEffect(() => {
        loadBookings(activeTab);
    }, [activeTab]);

    const handleTabChange = (tab: string) => {
        setSearchParams({ tab });
    };

    // Progression Handlers
    const handleProgress = async (
        booking: ProviderBookingItem,
        nextStatus: ProviderBookingItem["status"]
    ) => {
        if (nextStatus === "SERVICE_STARTED") {
            setOtpModalBooking(booking);
            setEnteredOtp("");
            return;
        }

        const res = await updateBookingStatus(booking.bookingId, nextStatus);
        if (res.success) {
            showToast(res.message);
            await refreshData();
            await loadBookings(activeTab);
        } else {
            showToast(res.message);
        }
    };

    const handleVerifyOtpAndStart = async () => {
        if (!otpModalBooking) return;
        if (enteredOtp.length !== 4) {
            showToast("Please enter the complete 4-digit OTP provided by customer.");
            return;
        }

        const res = await updateBookingStatus(
            otpModalBooking.bookingId,
            "SERVICE_STARTED",
            enteredOtp,
            "Customer OTP verified on-site. Job in progress."
        );

        if (res.success) {
            showToast(res.message);
            setOtpModalBooking(null);
            await refreshData();
            await loadBookings(activeTab);
        } else {
            showToast(res.message);
        }
    };

    return (
        <div className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Bookings & Field Operations
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Manage full 10-stage lifecycle, verify start OTPs, and record job completions
                    </p>
                </div>

                <div className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8] tabular-nums">
                    Total Bookings: <strong className="text-[#9E7F46] dark:text-[#E2B94B]">{bookings.length}</strong>
                </div>
            </PortalHeaderBanner>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 p-1.5 rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] overflow-x-auto w-fit max-w-full">
                {TABS.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => handleTabChange(tab.key)}
                        className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                            activeTab === tab.key
                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-xs"
                                : "text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Bookings List */}
            {bookings.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B]">
                    <CalendarCheck className="w-10 h-10 mx-auto mb-3 text-[#9E7F46]" />
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No bookings found under "{activeTab.replace(/_/g, " ")}"
                    </h3>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1">
                        Accept incoming customer requests to schedule and dispatch active bookings.
                    </p>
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
                                className={`rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] border-l-[3px] ${cardAccent.leftBorder} p-5 shadow-[0_2px_10px_-3px_rgba(28,27,24,0.06)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] space-y-4 hover:border-[#B89A56]/60 transition-all`}
                            >
                                {/* Top Bar: Booking ID, Category, Date, Status */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                                    <div className="flex items-center gap-2.5">
                                        <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-[#1C1B18] dark:bg-[#1C273A] text-white dark:text-[#E2B94B] tracking-tight">
                                            {booking.bookingId}
                                        </span>
                                        <span className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {booking.serviceName}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider ${cardAccent.pill}`}
                                        >
                                            <span className={`w-1.5 h-1.5 rounded-full ${cardAccent.dot}`} />
                                            {booking.status.replace(/_/g, " ")}
                                        </span>
                                    </div>
                                </div>

                                {/* Body Information */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                    {/* Customer & Location */}
                                    <div className="space-y-1.5">
                                        <p className="text-[#8C877E] dark:text-[#94A3B8] uppercase font-bold text-[10px] tracking-wider">Customer Details</p>
                                        <p className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {booking.customerName}
                                        </p>
                                        <div className="flex items-center gap-1.5 text-[#6B675E] dark:text-[#94A3B8]">
                                            <Phone className="w-3.5 h-3.5 text-[#9E7F46]" />
                                            <span>{booking.customerPhone}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[#6B675E] dark:text-[#94A3B8]">
                                            <MapPin className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                                            <span className="truncate">{booking.address}</span>
                                        </div>
                                    </div>

                                    {/* Schedule & Notes */}
                                    <div className="space-y-1.5">
                                        <p className="text-[#8C877E] dark:text-[#94A3B8] uppercase font-bold text-[10px] tracking-wider">Schedule Window</p>
                                        <div className="flex items-center gap-1.5 text-[#1C1B18] dark:text-[#F8FAFC] font-semibold">
                                            <Clock className="w-3.5 h-3.5 text-[#9E7F46]" />
                                            <span>
                                                {booking.scheduledDate} at {booking.scheduledTime}
                                            </span>
                                        </div>
                                        {booking.notes && (
                                            <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] italic line-clamp-2">
                                                Note: {booking.notes}
                                            </p>
                                        )}
                                        <div className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                            Start OTP Required:{" "}
                                            <span className="font-mono font-bold text-[#9E7F46]">
                                                {booking.serviceOtp}
                                            </span>{" "}
                                            (Ask Customer)
                                        </div>
                                    </div>

                                    {/* Financial Breakdown */}
                                    <div className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-1 tabular-nums">
                                        <div className="flex justify-between">
                                            <span className="text-[#6B675E] dark:text-[#94A3B8]">Service Total:</span>
                                            <span className="font-bold">₹{booking.amount}</span>
                                        </div>
                                        <div className="flex justify-between text-rose-500">
                                            <span>NEXORA Fee (10%):</span>
                                            <span>- ₹{booking.commission}</span>
                                        </div>
                                        <div className="flex justify-between pt-1 border-t border-[#EAE6DC] dark:border-[#1E293B] font-bold text-emerald-600 dark:text-emerald-400">
                                            <span>Your Payout:</span>
                                            <span>₹{booking.providerNet}</span>
                                        </div>
                                        <div className="text-[10px] text-[#6B675E] dark:text-[#94A3B8] pt-0.5">
                                            Payment: <strong>{booking.paymentMethod}</strong> (
                                            {booking.paymentStatus})
                                        </div>
                                    </div>
                                </div>

                                {/* Interactive Lifecycle Action Controls */}
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {booking.status === "PROVIDER_ACCEPTED" && (
                                            <button
                                                type="button"
                                                onClick={() => handleProgress(booking, "PROVIDER_EN_ROUTE")}
                                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#245E42] text-white text-xs font-semibold transition-all shadow-xs"
                                            >
                                                <Truck className="w-3.5 h-3.5 text-[#9E7F46]" />
                                                <span>I am En Route</span>
                                            </button>
                                        )}

                                        {booking.status === "PROVIDER_EN_ROUTE" && (
                                            <button
                                                type="button"
                                                onClick={() => handleProgress(booking, "PROVIDER_ARRIVED")}
                                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#22563E] text-white text-xs font-semibold transition-all shadow-xs"
                                            >
                                                <MapPinCheck className="w-3.5 h-3.5 text-[#9E7F46]" />
                                                <span>Arrived at Customer Site</span>
                                            </button>
                                        )}

                                        {booking.status === "PROVIDER_ARRIVED" && (
                                            <button
                                                type="button"
                                                onClick={() => handleProgress(booking, "SERVICE_STARTED")}
                                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                                            >
                                                <KeyRound className="w-3.5 h-3.5" />
                                                <span>Enter 4-Digit OTP to Start Job</span>
                                            </button>
                                        )}

                                        {booking.status === "SERVICE_STARTED" && (
                                            <button
                                                type="button"
                                                onClick={() => handleProgress(booking, "SERVICE_COMPLETED")}
                                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Finish Job & Collect ₹{booking.amount}</span>
                                            </button>
                                        )}

                                        {isCompleted && (
                                            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                                <ShieldCheck className="w-4 h-4" />
                                                <span>Service successfully executed and logged.</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Timeline Inspection Drawer Trigger */}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedBookingDetails(booking)}
                                        className="text-xs font-semibold text-[#9E7F46] hover:underline"
                                    >
                                        View Timeline History ({booking.timeline.length} logs) →
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* OTP Verification Modal */}
            {otpModalBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D14]/75 backdrop-blur-sm">
                    <div className="w-full max-w-sm p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <KeyRound className="w-5 h-5 text-[#9E7F46]" />
                                <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    Verify Start-Job OTP
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOtpModalBooking(null)}
                                className="text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Ask customer <strong>{otpModalBooking.customerName}</strong> for the 4-digit code sent to
                            their SMS / NEXORA app:
                        </p>

                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-[#6B675E] dark:text-[#94A3B8]">
                                Customer 4-Digit Security Code
                            </label>
                            <input
                                type="text"
                                maxLength={4}
                                autoFocus
                                value={enteredOtp}
                                onChange={(e) => setEnteredOtp(e.target.value.replace(/[^0-9]/g, ""))}
                                placeholder="e.g. 4921"
                                className="w-full px-4 py-3 text-center font-mono text-2xl font-bold tracking-widest rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            />
                            <p className="text-[10px] text-[#6B675E] dark:text-[#94A3B8] text-center">
                                (Demo OTP for testing: <span className="font-bold text-[#9E7F46]">{otpModalBooking.serviceOtp}</span>)
                            </p>
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                            <button
                                type="button"
                                onClick={handleVerifyOtpAndStart}
                                className="flex-1 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] font-bold text-xs transition-all shadow-xs"
                            >
                                Verify & Begin Work
                            </button>
                            <button
                                type="button"
                                onClick={() => setOtpModalBooking(null)}
                                className="py-2.5 px-4 rounded-xl bg-[#F2EFE9] dark:bg-[#1C273A] text-[#6B675E] dark:text-[#CBD5E1] font-semibold text-xs"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Timeline History Modal */}
            {selectedBookingDetails && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D14]/75 backdrop-blur-sm">
                    <div className="w-full max-w-lg p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                            <div>
                                <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    Booking Timeline Audit
                                </h3>
                                <p className="text-xs text-[#9E7F46] font-semibold">
                                    {selectedBookingDetails.bookingId} • {selectedBookingDetails.serviceName}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedBookingDetails(null)}
                                className="text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4 max-h-80 overflow-y-auto pr-2 custom-scrollbar">
                            {selectedBookingDetails.timeline.map((item: any, idx: number) => (
                                <div key={idx} className="flex gap-3 text-xs">
                                    <div className="flex flex-col items-center">
                                        <div className="w-2.5 h-2.5 rounded-full bg-[#B89A56]" />
                                        {idx !== selectedBookingDetails.timeline.length - 1 && (
                                            <div className="w-0.5 flex-1 bg-[#E7E5DE] dark:bg-[#1F4231] my-1" />
                                        )}
                                    </div>
                                    <div className="flex-1 pb-2">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {item.status.replace(/_/g, " ")}
                                            </span>
                                            <span className="text-[10px] text-[#6B675E] dark:text-[#94A3B8]">{item.timestamp}</span>
                                        </div>
                                        <p className="text-[#6B675E] dark:text-[#94A3B8] mt-0.5">{item.note}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => setSelectedBookingDetails(null)}
                            className="w-full py-2.5 rounded-xl bg-[#F2EFE9] dark:bg-[#1C273A] text-[#1C1B18] dark:text-[#F8FAFC] text-xs font-semibold"
                        >
                            Close Audit
                        </button>
                    </div>
                </div>
            )}

            {/* Assigned Manpower Contracts Section */}
            <div className="pt-6 border-t border-[#EAE6DC] dark:border-[#1E293B] space-y-4">
                <div>
                    <h3 className="text-base font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Assigned Manpower Contracts ({manpowerAssignments.length})
                    </h3>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Confirm arrival, start work, log daily attendance, and submit completion
                    </p>
                </div>

                {manpowerAssignments.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#6B675E] dark:text-[#94A3B8] text-center">
                        No active manpower crew assignments yet.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {manpowerAssignments.map((a) => (
                            <div
                                key={a.assignmentId}
                                className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-3"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-[#9E7F46] tracking-tight">
                                        {a.requirementId} • {a.assignmentId}
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B]">
                                        {a.status}
                                    </span>
                                </div>
                                <div className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {a.requirement?.workTitle || a.category}
                                </div>
                                <div className="text-xs text-[#6B675E] dark:text-[#94A3B8] space-y-1">
                                    <div>Site: {a.requirement?.address || "Assigned Site"}, {a.requirement?.city || ""}</div>
                                    <div>
                                        Dates: {a.startDate} to {a.endDate} • {a.workingHours}
                                    </div>
                                    <div className="font-semibold text-[#9E7F46] dark:text-[#E2B94B] tabular-nums">
                                        Daily Wage: ₹{a.dailyWage}/day
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2 pt-2">
                                    {a.status === "DISPATCHED" || a.status === "CONFIRMED" ? (
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    await recordProviderManpowerAttendance(a.assignmentId, "ARRIVED", "Arrived at work site.");
                                                    showToast("Arrival confirmed.");
                                                    await loadBookings(activeTab);
                                                } catch (e) {
                                                    showToast(e instanceof Error ? e.message : "Failed");
                                                }
                                            }}
                                            className="px-3.5 py-2 rounded-xl bg-[#1C1B18] dark:bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] text-xs font-semibold"
                                        >
                                            Confirm Arrival
                                        </button>
                                    ) : null}
                                    {a.status === "ARRIVED" ? (
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    await recordProviderManpowerAttendance(a.assignmentId, "START_WORK", "Work started on-site.");
                                                    showToast("Work started.");
                                                    await loadBookings(activeTab);
                                                } catch (e) {
                                                    showToast(e instanceof Error ? e.message : "Failed");
                                                }
                                            }}
                                            className="px-3.5 py-2 rounded-xl bg-[#1C1B18] text-white text-xs font-semibold"
                                        >
                                            Start Work
                                        </button>
                                    ) : null}
                                    {a.status === "IN_PROGRESS" ? (
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    await recordProviderManpowerAttendance(a.assignmentId, "COMPLETE_WORK", "Assigned manpower work completed.");
                                                    showToast("Work marked completed.");
                                                    await loadBookings(activeTab);
                                                } catch (e) {
                                                    showToast(e instanceof Error ? e.message : "Failed");
                                                }
                                            }}
                                            className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                                        >
                                            Mark Work Completed
                                        </button>
                                    ) : null}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            downloadManpowerPdf(a.requirementId, "wage-slip").catch((e) =>
                                                showToast(e.message)
                                            )
                                        }
                                        className="px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#9E7F46] dark:text-[#E2B94B]"
                                    >
                                        Wage Slip PDF
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
