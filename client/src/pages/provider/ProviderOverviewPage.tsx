import React, { useState, useEffect } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
    CalendarCheck,
    IndianRupee,
    Star,
    Clock,
    Zap,
    CheckCircle2,
    ArrowUpRight,
    MapPin,
    ChevronRight,
    TrendingUp,
} from "lucide-react";
import {
    getIncomingRequests,
    getProviderBookings,
    getProviderEarnings,
    respondToRequest,
    type ProviderProfileData,
    type IncomingRequestItem,
    type ProviderBookingItem,
    type EarningsSummary,
} from "../../features/provider/providerApi";
import {
    INITIAL_EARNINGS,
} from "../../features/provider/mockProviderData";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData>>;
    refreshData: () => Promise<void>;
    showToast: (msg: string) => void;
}

export const ProviderOverviewPage: React.FC = () => {
    const { profile, showToast, refreshData } = useOutletContext<OutletContextType>();
    const [requests, setRequests] = useState<IncomingRequestItem[]>([]);
    const [bookings, setBookings] = useState<ProviderBookingItem[]>([]);
    const [earnings, setEarnings] = useState<EarningsSummary>(INITIAL_EARNINGS);

    useEffect(() => {
        const load = async () => {
            try {
                const [r, b, e] = await Promise.all([
                    getIncomingRequests(),
                    getProviderBookings("ALL"),
                    getProviderEarnings(),
                ]);
                setRequests(r);
                setBookings(b);
                setEarnings(e);
            } finally {
            }
        };
        load();
    }, []);

    const isAvailable = profile.providerProfile.isAvailable;
    const pendingRequests = requests.filter((r) => r.status === "PENDING");
    const activeJobs = bookings.filter((b) =>
        ["PROVIDER_ACCEPTED", "PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED", "SERVICE_STARTED"].includes(b.status)
    );

    const handleQuickAccept = async (offerId: string) => {
        const res = await respondToRequest(offerId, "accept");
        if (res.success) {
            showToast(res.message);
            await refreshData();
            const updatedR = await getIncomingRequests();
            const updatedB = await getProviderBookings("ALL");
            setRequests(updatedR);
            setBookings(updatedB);
        } else {
            showToast(res.message);
        }
    };

    const handleQuickDecline = async (offerId: string) => {
        const res = await respondToRequest(offerId, "reject");
        showToast(res.message);
        const updatedR = await getIncomingRequests();
        setRequests(updatedR);
    };

    return (
        <div className="space-y-5 w-full">
            {/* Top Welcome & Operational Status Hero */}
            <div className="relative">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-2 -bottom-4 top-4 rounded-3xl bg-gradient-to-b from-[#EDE2C4]/85 via-[#F6EFE0]/55 to-transparent dark:from-[#E2B94B]/22 dark:via-[#1D2430]/55 dark:to-transparent blur-xl"
                />
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-[#FAF8F4] to-[#F2EFE9] dark:from-[#162032] dark:via-[#192336] dark:to-[#0F1622] border border-[#E5E0D3] dark:border-[#243044] ring-1 ring-[#1C1B18]/[0.03] dark:ring-white/[0.04] p-6 sm:px-7 sm:py-6 text-[#1C1B18] dark:text-[#F8FAFC] shadow-[0_6px_20px_-6px_rgba(28,27,24,0.08)] dark:shadow-[0_10px_28px_-8px_rgba(0,0,0,0.65)]">
                <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/35">
                                Verified Service Organization
                            </span>
                            <span className="text-xs text-[#6B675E] dark:text-[#CBD5E1] font-medium">
                                Hub: {profile.location.city}, {profile.location.district}
                            </span>
                        </div>
                        <h2 className="text-[22px] sm:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                            Welcome back, {profile.providerProfile.organizationName || profile.fullName}!
                        </h2>
                        <p className="text-[13px] text-[#6B675E] dark:text-[#94A3B8] max-w-xl leading-relaxed">
                            Providing{" "}
                            <span className="text-[#9E7F46] dark:text-[#E2B94B] font-semibold">
                                {[
                                    profile.providerProfile.mainCategory,
                                    ...(profile.providerProfile.additionalCategories || []),
                                ]
                                    .filter(Boolean)
                                    .join(", ") || "Service"}
                            </span>{" "}
                            services across a {profile.providerProfile.travelRadiusKm} km coverage radius.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-2xs">
                            <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                    isAvailable ? "bg-emerald-500" : "bg-slate-400"
                                }`}
                            />
                            <div className="flex flex-col">
                                <span className="text-[9.5px] uppercase font-semibold tracking-wider text-[#8C877E] dark:text-[#64748B]">Status</span>
                                <span className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {isAvailable ? "Active Dispatch" : "Offline / Paused"}
                                </span>
                            </div>
                        </div>

                        <Link
                            to="/provider/requests"
                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-xs"
                        >
                            <Zap className="w-3.5 h-3.5" />
                            <span>{pendingRequests.length} Incoming Jobs</span>
                        </Link>
                    </div>
                </div>

                    {/* Subtle watermark circle */}
                    <div className="absolute -right-8 -bottom-10 w-52 h-52 rounded-full bg-white/[0.03] border border-white/[0.05] pointer-events-none" />
                </div>
            </div>

            {/* 6 Key Performance Indicator Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {/* 1. Today's Bookings */}
                <div className="p-5 md:p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#8C877E] dark:text-[#94A3B8]">Today's Jobs</span>
                        <div className="w-7 h-7 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <CalendarCheck className="w-3.5 h-3.5" />
                        </div>
                    </div>
                    <div className="text-[22px] font-bold tracking-tight tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                        {profile.providerProfile.todayBookingsCount}
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                        {activeJobs.length} In Progress
                    </p>
                </div>

                {/* 2. Total Completed */}
                <div className="p-5 md:p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#8C877E] dark:text-[#94A3B8]">Completed</span>
                        <div className="w-7 h-7 rounded-lg bg-[#EDF5F0] dark:bg-emerald-500/15 text-[#18864F] dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                        </div>
                    </div>
                    <div className="text-[22px] font-bold tracking-tight tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                        {profile.providerProfile.completedJobsCount}
                    </div>
                    <p className="text-[11px] text-[#8C877E] dark:text-[#94A3B8] font-medium mt-1">100% Verified Finish</p>
                </div>

                {/* 3. Monthly Earnings */}
                <div className="p-5 md:p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#8C877E] dark:text-[#94A3B8]">This Month</span>
                        <div className="w-7 h-7 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <IndianRupee className="w-3.5 h-3.5" />
                        </div>
                    </div>
                    <div className="text-[22px] font-bold tracking-tight tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                        {earnings.monthEarnings}
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" /> +14.2% vs Oct
                    </p>
                </div>

                {/* 4. Total Payouts */}
                <div className="p-5 md:p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#8C877E] dark:text-[#94A3B8]">Net Earnings</span>
                        <div className="w-7 h-7 rounded-lg bg-[#EEF2F0] dark:bg-[#1B2434] text-[#455E52] dark:text-[#E2B94B] flex items-center justify-center shrink-0">
                            <TrendingUp className="w-3.5 h-3.5" />
                        </div>
                    </div>
                    <div className="text-[22px] font-bold tracking-tight tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                        {earnings.totalEarnings}
                    </div>
                    <p className="text-[11px] text-[#8C877E] dark:text-[#94A3B8] font-medium mt-1">After 10% Flat Fee</p>
                </div>

                {/* 5. Rating Score */}
                <div className="p-5 md:p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#8C877E] dark:text-[#94A3B8]">CSAT Rating</span>
                        <div className="w-7 h-7 rounded-lg bg-[#FEF6E6] dark:bg-amber-500/15 text-[#E59D1C] flex items-center justify-center shrink-0">
                            <Star className="w-3.5 h-3.5 fill-current" />
                        </div>
                    </div>
                    <div className="text-[22px] font-bold tracking-tight tabular-nums text-[#1C1B18] dark:text-[#F8FAFC] flex items-baseline gap-1">
                        <span>{profile.providerProfile.averageRating}</span>
                        <span className="text-xs text-[#8C877E] dark:text-[#94A3B8] font-medium">/ 5.0</span>
                    </div>
                    <p className="text-[11px] text-[#D97706] dark:text-amber-400 font-semibold mt-1">142 Local Reviews</p>
                </div>

                {/* 6. Pending Settlement */}
                <div className="p-5 md:p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#8C877E] dark:text-[#94A3B8]">Pending IMPS</span>
                        <div className="w-7 h-7 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <Clock className="w-3.5 h-3.5" />
                        </div>
                    </div>
                    <div className="text-[22px] font-bold tracking-tight tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                        {earnings.pendingSettlements}
                    </div>
                    <p className="text-[11px] text-[#9E7F46] font-semibold mt-1">Next: Tuesday 5 PM</p>
                </div>
            </div>

            {/* Incoming Urgent Requests Live Preview */}
            <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_1px_2px_rgba(17,49,34,0.03)]">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <Zap className="w-4 h-4" />
                        </div>
                        <div>
                            <h3 className="text-[15px] font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                                Live Incoming Requests ({pendingRequests.length})
                            </h3>
                            <p className="text-xs text-[#8C877E] dark:text-[#94A3B8]">
                                Immediate algorithm dispatches around Dinhata & Cooch Behar
                            </p>
                        </div>
                    </div>
                    <Link
                        to="/provider/requests"
                        className="text-xs font-semibold text-[#9E7F46] hover:text-[#CA5329] flex items-center gap-1"
                    >
                        <span>View All Requests</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                {pendingRequests.length === 0 ? (
                    <div className="py-8 text-center border-2 border-dashed border-[#EAE6DC] dark:border-[#1E293B] rounded-2xl">
                        <p className="text-sm font-bold text-[#6B675E] dark:text-[#94A3B8]">
                            No pending dispatch requests right now.
                        </p>
                        <p className="text-xs text-[#8C877E] dark:text-[#94A3B8] mt-1">
                            Ensure your Master Availability status is set to ONLINE to receive instant jobs.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {pendingRequests.map((req) => (
                            <div
                                key={req.id}
                                className="relative flex flex-col justify-between p-4 rounded-2xl bg-white dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/60 transition-all shadow-[0_1px_2px_rgba(17,49,34,0.02)]"
                            >
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                req.urgency === "EMERGENCY"
                                                    ? "bg-[#E11D48] text-white"
                                                    : req.urgency === "SAME_DAY"
                                                    ? "bg-[#F59E0B] text-white"
                                                    : "bg-[#E6F4EC] dark:bg-[#1B2434] text-[#177A4D] dark:text-[#E2B94B] border border-[#CBE7D6] dark:border-[#243044]"
                                            }`}
                                        >
                                            {req.urgency}
                                        </span>
                                        <span className="text-sm font-bold tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {req.budget}
                                        </span>
                                    </div>

                                    <h4 className="text-[13.5px] font-bold leading-snug text-[#1C1B18] dark:text-[#F8FAFC] line-clamp-2">
                                        {req.service}
                                    </h4>

                                    <div className="space-y-1.5 text-[11.5px] text-[#6B675E] dark:text-[#94A3B8]">
                                        <div className="flex items-start gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-[#9E7F46] shrink-0 mt-0.5" />
                                            <span className="leading-snug">
                                                {req.location}{" "}
                                                <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                    ({req.distance})
                                                </span>
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5 text-[#8C877E] shrink-0" />
                                            <span>
                                                {req.date} • {req.time}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 pt-3.5 mt-2">
                                    <button
                                        type="button"
                                        onClick={() => handleQuickAccept(req.id)}
                                        className="flex-1 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold transition-all shadow-xs"
                                    >
                                        Accept Job
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleQuickDecline(req.id)}
                                        className="px-4 py-2.5 rounded-xl text-xs font-medium text-[#6B675E] dark:text-[#94A3B8] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
                                    >
                                        Pass
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Two-Column Grid: Active Bookings & Financial Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Active Bookings (2 Cols) */}
                <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_1px_2px_rgba(17,49,34,0.03)]">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="text-[15px] font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                                Today's Active Schedule & Bookings
                            </h3>
                            <p className="text-xs text-[#8C877E] dark:text-[#94A3B8]">Track your daily field work lifecycle</p>
                        </div>
                        <Link
                            to="/provider/bookings"
                            className="text-xs font-semibold text-[#9E7F46] hover:text-[#CA5329] flex items-center gap-1"
                        >
                            <span>Manage All</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <div className="space-y-3">
                        {bookings.slice(0, 3).map((booking) => (
                            <div
                                key={booking.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FCFCFA] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B]"
                            >
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-bold tracking-tight text-[#9E7F46]">
                                            {booking.bookingId}
                                        </span>
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                booking.status.includes("COMPLETED")
                                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25"
                                                    : "bg-[#E6F4EC] dark:bg-[#1B2434] text-[#177A4D] dark:text-[#E2B94B] border border-[#CBE7D6] dark:border-[#243044]"
                                            }`}
                                        >
                                            {booking.status.replace(/_/g, " ")}
                                        </span>
                                    </div>
                                    <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {booking.serviceName}
                                    </h4>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-[#9E7F46]" /> {booking.address}
                                    </p>
                                </div>

                                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-2 sm:pt-0 border-[#EAE6DC] dark:border-[#1E293B]">
                                    <div className="text-right tabular-nums">
                                        <span className="text-xs text-[#8C877E] dark:text-[#94A3B8]">Net Payout </span>
                                        <span className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            ₹{booking.providerNet}
                                        </span>
                                    </div>
                                    <Link
                                        to={`/provider/bookings?id=${booking.id}`}
                                        className="text-xs font-semibold text-[#9E7F46] hover:underline"
                                    >
                                        Update Stage →
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Transparent 10% Platform Commission Summary Card (1 Col) */}
                <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <IndianRupee className="w-4 h-4" />
                        </div>
                        <div>
                            <h3 className="text-[15px] font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                                Transparent Commission Model
                            </h3>
                            <p className="text-[11px] text-[#8C877E] dark:text-[#94A3B8]">No hidden charges or lead fees</p>
                        </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FCFCFA] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2.5 text-xs tabular-nums">
                        <div className="flex justify-between">
                            <span className="text-[#6B675E] dark:text-[#94A3B8]">Total Gross Revenue</span>
                            <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                {earnings.grossVolume}
                            </span>
                        </div>
                        <div className="flex justify-between text-rose-600 dark:text-rose-400">
                            <span>Platform Fee (Flat 10%)</span>
                            <span className="font-semibold">- {earnings.platformCommission} (10%)</span>
                        </div>
                        <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B] flex justify-between font-bold text-sm text-emerald-600 dark:text-emerald-400">
                            <span>Your Net Realized Earnings</span>
                            <span>{earnings.totalEarnings}</span>
                        </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FAF1DA] dark:bg-[#B89A56]/10 border border-[#EDE0C2] dark:border-[#D4AF37]/30 text-[11px] text-[#6B675E] dark:text-[#CBD5E1] space-y-1">
                        <p className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Bank Disbursement Schedule:
                        </p>
                        <p>
                            Disbursed directly via IMPS to <strong>{earnings.bankDetails.bankName}</strong> (••••{" "}
                            {earnings.bankDetails.accountLast4}) twice every week.
                        </p>
                    </div>

                    <Link
                        to="/provider/earnings"
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#245E42] text-white text-xs font-semibold transition-all"
                    >
                        <span>View Financial Statements</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>
            </div>
        </div>
    );
};
