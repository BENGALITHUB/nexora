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
        <div className="space-y-6">
            {/* Top Welcome & Operational Status Hero */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#101F30] via-[#14263B] to-[#101F30] border border-[#1E344F] p-6 text-[#F8F6F1] shadow-lg">
                <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#C6A56B] text-[#0A1420]">
                                Certified Professional
                            </span>
                            <span className="text-xs text-[#83918D]">
                                Hub: {profile.location.city}, {profile.location.district}
                            </span>
                        </div>
                        <h2 className="text-2xl font-black tracking-tight">
                            Namaskar, {profile.fullName}!
                        </h2>
                        <p className="text-xs text-[#83918D] max-w-xl">
                            You are connected to the Dinhata local service grid. Currently providing{" "}
                            <span className="text-[#C6A56B] font-semibold">{profile.providerProfile.mainCategory}</span> services across a {profile.providerProfile.travelRadiusKm} km coverage radius.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0A1420]/80 border border-[#1E344F]">
                            <span
                                className={`w-3 h-3 rounded-full ${
                                    isAvailable ? "bg-emerald-500 animate-ping" : "bg-slate-500"
                                }`}
                            />
                            <div className="flex flex-col">
                                <span className="text-[10px] uppercase font-bold text-[#83918D]">Status</span>
                                <span className="text-xs font-bold text-[#F8F6F1]">
                                    {isAvailable ? "Active Dispatch" : "Offline / Paused"}
                                </span>
                            </div>
                        </div>

                        <Link
                            to="/provider/requests"
                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-bold transition-all shadow-md"
                        >
                            <Zap className="w-4 h-4 fill-[#0A1420]" />
                            <span>{pendingRequests.length} Incoming Jobs</span>
                        </Link>
                    </div>
                </div>

                {/* Subtle gold watermark ring */}
                <div className="absolute -right-10 -bottom-10 w-52 h-52 rounded-full border-8 border-[#C6A56B]/10 pointer-events-none" />
            </div>

            {/* 6 Key Performance Indicator Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                {/* 1. Today's Bookings */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Today's Jobs</span>
                        <CalendarCheck className="w-4 h-4 text-[#C6A56B]" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {profile.providerProfile.todayBookingsCount}
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                        {activeJobs.length} In Progress
                    </p>
                </div>

                {/* 2. Total Completed */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Completed</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {profile.providerProfile.completedJobsCount}
                    </div>
                    <p className="text-[11px] text-[#83918D] font-medium mt-1">100% Verified Finish</p>
                </div>

                {/* 3. Monthly Earnings */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider">This Month</span>
                        <IndianRupee className="w-4 h-4 text-[#C6A56B]" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {earnings.monthEarnings}
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 flex items-center gap-0.5">
                        <TrendingUp className="w-3 h-3" /> +14.2% vs Oct
                    </p>
                </div>

                {/* 4. Total Payouts */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Net Earnings</span>
                        <TrendingUp className="w-4 h-4 text-[#C6A56B]" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {earnings.totalEarnings}
                    </div>
                    <p className="text-[11px] text-[#83918D] font-medium mt-1">After 10% Flat Fee</p>
                </div>

                {/* 5. Rating Score */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider">CSAT Rating</span>
                        <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-1">
                        <span>{profile.providerProfile.averageRating}</span>
                        <span className="text-xs text-[#83918D] font-normal">/ 5.0</span>
                    </div>
                    <p className="text-[11px] text-amber-500 font-semibold mt-1">142 Local Reviews</p>
                </div>

                {/* 6. Pending Settlement */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Pending IMPS</span>
                        <Clock className="w-4 h-4 text-[#C6A56B]" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {earnings.pendingSettlements}
                    </div>
                    <p className="text-[11px] text-[#C6A56B] font-semibold mt-1">Next: Tuesday 5 PM</p>
                </div>
            </div>

            {/* Incoming Urgent Requests Live Preview */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                        <div className="p-2 rounded-lg bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400">
                            <Zap className="w-5 h-5 fill-amber-500" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Live Incoming Requests ({pendingRequests.length})
                            </h3>
                            <p className="text-xs text-[#83918D]">
                                Immediate algorithm dispatches around Dinhata & Cooch Behar
                            </p>
                        </div>
                    </div>
                    <Link
                        to="/provider/requests"
                        className="text-xs font-bold text-[#C6A56B] hover:text-[#9E7F46] flex items-center gap-1"
                    >
                        <span>View All Requests</span>
                        <ChevronRight className="w-4 h-4" />
                    </Link>
                </div>

                {pendingRequests.length === 0 ? (
                    <div className="py-8 text-center border-2 border-dashed border-[#E9E5DD] dark:border-[#1E344F] rounded-xl">
                        <p className="text-sm font-bold text-[#576561] dark:text-[#83918D]">
                            No pending dispatch requests right now.
                        </p>
                        <p className="text-xs text-[#83918D] mt-1">
                            Ensure your Master Availability status is set to ONLINE to receive instant jobs.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {pendingRequests.map((req) => (
                            <div
                                key={req.id}
                                className="relative flex flex-col justify-between p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/60 transition-all shadow-sm"
                            >
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span
                                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                                req.urgency === "EMERGENCY"
                                                    ? "bg-rose-500 text-white animate-pulse"
                                                    : req.urgency === "SAME_DAY"
                                                    ? "bg-amber-500 text-[#0A1420]"
                                                    : "bg-blue-600 text-white"
                                            }`}
                                        >
                                            {req.urgency}
                                        </span>
                                        <span className="text-xs font-black text-[#101F30] dark:text-[#F8F6F1]">
                                            {req.budget}
                                        </span>
                                    </div>

                                    <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1] line-clamp-2">
                                        {req.service}
                                    </h4>

                                    <div className="space-y-1 text-xs text-[#576561] dark:text-[#83918D]">
                                        <div className="flex items-center gap-1.5 truncate">
                                            <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                            <span className="truncate">{req.location}</span>
                                            <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                ({req.distance})
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5 text-[#83918D] shrink-0" />
                                            <span>
                                                {req.date} • {req.time}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 pt-4 mt-3 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                    <button
                                        type="button"
                                        onClick={() => handleQuickAccept(req.id)}
                                        className="flex-1 py-2 rounded-lg bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-bold transition-all shadow-sm"
                                    >
                                        Accept Job
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleQuickDecline(req.id)}
                                        className="px-3 py-2 rounded-lg text-xs font-semibold text-[#83918D] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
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
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Active Bookings (2 Cols) */}
                <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Today's Active Schedule & Bookings
                            </h3>
                            <p className="text-xs text-[#83918D]">Track your daily field work lifecycle</p>
                        </div>
                        <Link
                            to="/provider/bookings"
                            className="text-xs font-bold text-[#C6A56B] hover:text-[#9E7F46] flex items-center gap-1"
                        >
                            <span>Manage All</span>
                            <ArrowUpRight className="w-4 h-4" />
                        </Link>
                    </div>

                    <div className="space-y-3">
                        {bookings.slice(0, 3).map((booking) => (
                            <div
                                key={booking.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                            {booking.bookingId}
                                        </span>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                booking.status.includes("COMPLETED")
                                                    ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                                    : "bg-blue-500/20 text-blue-600 dark:text-blue-400"
                                            }`}
                                        >
                                            {booking.status.replace(/_/g, " ")}
                                        </span>
                                    </div>
                                    <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {booking.serviceName}
                                    </h4>
                                    <p className="text-xs text-[#576561] dark:text-[#83918D] flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-[#C6A56B]" /> {booking.address}
                                    </p>
                                </div>

                                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-2 sm:pt-0 border-[#E9E5DD] dark:border-[#1E344F]">
                                    <div className="text-right">
                                        <span className="text-xs text-[#83918D]">Net Payout: </span>
                                        <span className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                                            ₹{booking.providerNet}
                                        </span>
                                    </div>
                                    <Link
                                        to={`/provider/bookings?id=${booking.id}`}
                                        className="text-xs font-bold text-[#C6A56B] hover:underline"
                                    >
                                        Update Stage →
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Transparent 10% Platform Commission Summary Card (1 Col) */}
                <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                    <div className="flex items-center gap-2">
                        <div className="p-2 rounded-lg bg-[#C6A56B]/10 text-[#C6A56B]">
                            <IndianRupee className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Transparent Commission Model
                            </h3>
                            <p className="text-[11px] text-[#83918D]">No hidden charges or lead fees</p>
                        </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2 text-xs">
                        <div className="flex justify-between">
                            <span className="text-[#576561] dark:text-[#83918D]">Total Gross Revenue</span>
                            <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                {earnings.grossVolume}
                            </span>
                        </div>
                        <div className="flex justify-between text-rose-600 dark:text-rose-400">
                            <span>Platform Fee (Flat 10%)</span>
                            <span className="font-bold">- {earnings.platformCommission}</span>
                        </div>
                        <div className="pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F] flex justify-between font-black text-sm text-emerald-600 dark:text-emerald-400">
                            <span>Your Net Realized Earnings</span>
                            <span>{earnings.totalEarnings}</span>
                        </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#C6A56B]/10 border border-[#C6A56B]/30 text-[11px] text-[#576561] dark:text-[#B3C1BD] space-y-1">
                        <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Bank Disbursement Schedule:
                        </p>
                        <p>
                            Disbursed directly via IMPS to <strong>{earnings.bankDetails.bankName}</strong> (••••{" "}
                            {earnings.bankDetails.accountLast4}) twice every week.
                        </p>
                    </div>

                    <Link
                        to="/provider/earnings"
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-[#101F30] hover:bg-[#182C43] dark:bg-[#182C43] dark:hover:bg-[#1E344F] text-[#F8F6F1] text-xs font-bold transition-all"
                    >
                        <span>View Financial Statements</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>
            </div>
        </div>
    );
};
