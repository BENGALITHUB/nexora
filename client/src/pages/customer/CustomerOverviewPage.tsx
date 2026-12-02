import React, { useState, useEffect, useCallback } from "react";
import { Link, useOutletContext, useNavigate } from "react-router-dom";
import {
    Search,
    CalendarCheck,
    Clock,
    CheckCircle2,
    Zap,
    MapPin,
    Users,
    ChevronRight,
    Sparkles,
    Droplets,
    Hammer,
    Wind,
    Paintbrush,
    Phone,
    Plus,
    History,
    AlertCircle,
    RefreshCw,
} from "lucide-react";
import {
    getCustomerOverview,
    getServiceCategories,
    formatDisplayDate,
    type CustomerProfileData,
    type CustomerBookingItem,
    type CustomerServiceRequestItem,
    type ServiceCategoryItem,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    setProfile: React.Dispatch<React.SetStateAction<CustomerProfileData | null>>;
    selectedLocation: string;
    showToast: (msg: string) => void;
}

export const CustomerOverviewPage: React.FC = () => {
    const { profile, setProfile, selectedLocation } =
        useOutletContext<OutletContextType>();
    const navigate = useNavigate();

    const [stats, setStats] = useState(profile.stats);
    const [upcomingBookings, setUpcomingBookings] = useState<CustomerBookingItem[]>([]);
    const [recentBookings, setRecentBookings] = useState<CustomerBookingItem[]>([]);
    const [recentRequests, setRecentRequests] = useState<CustomerServiceRequestItem[]>([]);
    const [categories, setCategories] = useState<ServiceCategoryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchInput, setSearchInput] = useState("");

    const loadOverviewData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [overview, cats] = await Promise.all([
                getCustomerOverview(),
                getServiceCategories(),
            ]);
            setProfile(overview.customer);
            setStats(overview.stats);
            setUpcomingBookings(overview.upcomingBookings || []);
            setRecentBookings(overview.recentBookings || overview.upcomingBookings || []);
            setRecentRequests(overview.recentRequests || []);
            setCategories(cats);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load dashboard overview."
            );
        } finally {
            setLoading(false);
        }
    }, [setProfile]);

    useEffect(() => {
        void loadOverviewData();
    }, [loadOverviewData]);

    const getCategoryIcon = (slug: string) => {
        switch (slug) {
            case "electrician":
                return <Zap className="w-5 h-5 text-amber-500" />;
            case "plumber":
                return <Droplets className="w-5 h-5 text-blue-500" />;
            case "carpenter":
                return <Hammer className="w-5 h-5 text-amber-700" />;
            case "ac-technician":
                return <Wind className="w-5 h-5 text-cyan-500" />;
            case "home-cleaning":
                return <Sparkles className="w-5 h-5 text-emerald-500" />;
            case "painter":
                return <Paintbrush className="w-5 h-5 text-purple-500" />;
            default:
                return <Users className="w-5 h-5 text-[#C6A56B]" />;
        }
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchInput.trim()) {
            navigate(`/customer/services?q=${encodeURIComponent(searchInput.trim())}`);
        } else {
            navigate("/customer/services");
        }
    };

    const currentLocationDisplay =
        (selectedLocation && selectedLocation !== "Location not set"
            ? selectedLocation
            : [profile.location.city, profile.location.pinCode]
                  .filter(Boolean)
                  .join(" • ")) || "Location not set";

    const locationAreaName =
        selectedLocation && selectedLocation !== "Location not set"
            ? selectedLocation.split(" (")[0]
            : profile.location.city || "your area";

    return (
        <div className="space-y-6">
            {/* Welcome Banner Hero with Service Location, Search Bar & Post Requirement Shortcut */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#101F30] via-[#162B44] to-[#101F30] border border-[#1E344F] p-6 sm:p-8 text-[#F8F6F1] shadow-xl">
                <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="max-w-2xl space-y-3 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#C6A56B] text-[#0A1420]">
                                Customer Home
                            </span>
                            <span
                                className="text-xs text-[#F8F6F1]/90 flex items-center gap-1 font-semibold"
                                data-testid="dashboard-current-location"
                            >
                                <MapPin className="w-3.5 h-3.5 text-[#C6A56B]" />{" "}
                                {currentLocationDisplay}
                            </span>
                        </div>

                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#F8F6F1]">
                            Welcome back, {profile.fullName}!
                        </h2>

                        <p className="text-xs sm:text-sm text-[#83918D]">
                            Find and book verified electricians, plumbers, carpenters, technicians, and helpers in {locationAreaName}.
                        </p>

                        <form onSubmit={handleSearch} className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                <input
                                    type="text"
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                    placeholder="Search for Electrician, Leak repair, Inverter, AC wash…"
                                    aria-label="Search services"
                                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-white dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] placeholder-[#83918D] focus:outline-none focus:border-[#C6A56B] shadow-inner"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-5 py-3 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md shrink-0"
                            >
                                Search Services
                            </button>
                        </form>
                    </div>

                    {/* Prominent Post Your Requirement Shortcut */}
                    <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                        <Link
                            to="/customer/requests"
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-[#101F30] hover:bg-[#F8F6F1] text-xs font-black transition-all shadow-md"
                        >
                            <Plus className="w-4 h-4 text-[#9E7F46]" />
                            <span>Post Your Requirement</span>
                        </Link>
                        <Link
                            to="/customer/manpower"
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A1420]/70 border border-[#C6A56B]/40 text-[#C6A56B] hover:bg-[#0A1420] text-xs font-bold transition-all"
                        >
                            <Users className="w-4 h-4" />
                            <span>Request Manpower Team</span>
                        </Link>
                    </div>
                </div>

                <div className="absolute -right-8 -bottom-8 w-60 h-60 rounded-full border-8 border-[#C6A56B]/10 pointer-events-none" />
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadOverviewData()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {/* 4 Booking & Request Summary Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Total Bookings</span>
                        <CalendarCheck className="w-4 h-4 text-[#C6A56B]" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {stats.totalBookings}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">All Recorded Orders</p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Active / Upcoming</span>
                        <Clock className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                        {stats.activeBookings}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">Scheduled or In Progress</p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Completed</span>
                        <CheckCircle2 className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {stats.completedServices}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">Finished Services</p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Pending Requests</span>
                        <Zap className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="text-2xl font-black text-amber-500">
                        {stats.pendingRequests}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">Awaiting Provider Match</p>
                </div>
            </div>

            {/* Popular Services Grid */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Popular Services
                        </h3>
                        <p className="text-xs text-[#83918D]">
                            Book verified local tradespeople with transparent base inspection fees
                        </p>
                    </div>
                    <Link
                        to="/customer/services"
                        className="text-xs font-bold text-[#C6A56B] hover:text-[#9E7F46] flex items-center gap-1"
                    >
                        <span>View All Services</span>
                        <ChevronRight className="w-4 h-4" />
                    </Link>
                </div>

                {loading && categories.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#83918D]">
                        Loading popular services…
                    </div>
                ) : categories.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#83918D]">
                        No service categories available right now.
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
                        {categories.map((cat) => (
                            <Link
                                key={cat.id}
                                to={`/customer/services?cat=${cat.slug}`}
                                className="group flex flex-col items-center p-3.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B] text-center transition-all shadow-sm hover:shadow-md"
                            >
                                <div className="p-3 rounded-xl bg-white dark:bg-[#101F30] shadow-sm group-hover:scale-110 transition-transform mb-2">
                                    {getCategoryIcon(cat.slug)}
                                </div>
                                <span className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] leading-tight line-clamp-1">
                                    {cat.name}
                                </span>
                                <span className="text-[10px] text-[#83918D] mt-1 font-semibold">
                                    {cat.startingPrice > 0
                                        ? `From ₹${cat.startingPrice.toLocaleString("en-IN")}`
                                        : "Price on request"}
                                </span>
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {/* Two-Column Grid: Upcoming Bookings & Recent Service Requests */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Upcoming Bookings */}
                <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Clock className="w-5 h-5 text-[#C6A56B]" />
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Upcoming Bookings
                            </h3>
                        </div>
                        <Link
                            to="/customer/bookings"
                            className="text-xs font-bold text-[#C6A56B] hover:underline"
                        >
                            All Bookings →
                        </Link>
                    </div>

                    {loading ? (
                        <div className="py-8 text-center text-xs text-[#83918D]">
                            Loading upcoming bookings…
                        </div>
                    ) : upcomingBookings.length > 0 ? (
                        <div className="space-y-3">
                            {upcomingBookings.map((booking) => (
                                <div
                                    key={booking.id}
                                    className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-3"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono text-xs font-black text-[#C6A56B]">
                                            {booking.bookingId}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-600 dark:text-blue-400">
                                            {booking.status.replace(/_/g, " ")}
                                        </span>
                                    </div>

                                    <div>
                                        <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {booking.serviceName}
                                        </h4>
                                        <p className="text-xs text-[#576561] dark:text-[#83918D] mt-0.5">
                                            Scheduled:{" "}
                                            <strong>{formatDisplayDate(booking.scheduledDate)}</strong> at{" "}
                                            <strong>{booking.scheduledTime}</strong>
                                        </p>
                                    </div>

                                    <div className="p-3 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between text-xs">
                                        <div>
                                            <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                {booking.providerName}
                                            </p>
                                            <p className="text-[11px] text-[#C6A56B]">
                                                Assigned Certified Professional
                                            </p>
                                        </div>
                                        {booking.serviceOtp && (
                                            <div className="text-right">
                                                <span className="text-[10px] uppercase font-bold text-[#83918D] block">
                                                    Start OTP
                                                </span>
                                                <span className="font-mono font-black text-sm text-[#C6A56B]">
                                                    {booking.serviceOtp}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 pt-1">
                                        <Link
                                            to={`/customer/bookings?id=${booking.bookingId}`}
                                            className="flex-1 py-2 text-center rounded-lg bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-bold transition-all"
                                        >
                                            View Booking
                                        </Link>
                                        {booking.providerPhone && (
                                            <a
                                                href={`tel:${booking.providerPhone}`}
                                                className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-300"
                                            >
                                                <Phone className="w-3.5 h-3.5 inline mr-1" />
                                                Call
                                            </a>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-8 text-center border-2 border-dashed border-[#E9E5DD] dark:border-[#1E344F] rounded-xl text-xs text-[#83918D]">
                            No active service booking currently scheduled.
                        </div>
                    )}
                </div>

                {/* Recent Service Requests */}
                <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Zap className="w-5 h-5 text-amber-500" />
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Recent Service Requests
                            </h3>
                        </div>
                        <Link
                            to="/customer/requests"
                            className="text-xs font-bold text-[#C6A56B] hover:underline"
                        >
                            View All Requests →
                        </Link>
                    </div>

                    {loading ? (
                        <div className="py-8 text-center text-xs text-[#83918D]">
                            Loading service requests…
                        </div>
                    ) : recentRequests.length > 0 ? (
                        <div className="space-y-3">
                            {recentRequests.map((req) => (
                                <div
                                    key={req.id}
                                    className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2.5"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                            {req.offerId}
                                        </span>
                                        <span
                                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                                req.status === "ACCEPTED"
                                                    ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                                    : "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                                            }`}
                                        >
                                            {req.status}
                                        </span>
                                    </div>

                                    <div>
                                        <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {req.serviceName}
                                        </h4>
                                        <p className="text-xs text-[#576561] dark:text-[#83918D] mt-0.5 line-clamp-2">
                                            {req.description}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                        <span className="text-[#83918D]">
                                            Budget: ₹{req.budget} • {req.requestedDate}
                                        </span>
                                        <Link
                                            to="/customer/requests"
                                            className="font-bold text-[#C6A56B] hover:underline"
                                        >
                                            View Details →
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-8 text-center border-2 border-dashed border-[#E9E5DD] dark:border-[#1E344F] rounded-xl text-xs text-[#83918D]">
                            No service requests submitted yet.
                        </div>
                    )}

                    <div className="pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F] grid grid-cols-2 gap-2 text-xs">
                        <Link
                            to="/customer/requests"
                            className="p-2.5 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] hover:bg-[#C6A56B]/10 font-bold text-[#101F30] dark:text-[#F8F6F1] text-center transition-colors"
                        >
                            + Post Your Requirement
                        </Link>
                        <Link
                            to="/customer/manpower"
                            className="p-2.5 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] hover:bg-[#C6A56B]/10 font-bold text-[#101F30] dark:text-[#F8F6F1] text-center transition-colors"
                        >
                            + Request Manpower / Helpers
                        </Link>
                    </div>
                </div>
            </div>

            {/* Booking History Summary */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <History className="w-5 h-5 text-[#C6A56B]" />
                        <div>
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Booking History Summary
                            </h3>
                            <p className="text-xs text-[#83918D]">
                                Latest bookings recorded on your account ({stats.totalBookings} total,{" "}
                                {stats.completedServices} completed)
                            </p>
                        </div>
                    </div>
                    <Link
                        to="/customer/bookings"
                        className="text-xs font-bold text-[#C6A56B] hover:underline"
                    >
                        View Full History →
                    </Link>
                </div>

                {loading ? (
                    <div className="py-6 text-center text-xs text-[#83918D]">
                        Loading booking history…
                    </div>
                ) : recentBookings.length === 0 ? (
                    <div className="py-6 text-center border-2 border-dashed border-[#E9E5DD] dark:border-[#1E344F] rounded-xl text-xs text-[#83918D]">
                        No booking history recorded yet. Once you book a service, your activity summary will appear here.
                    </div>
                ) : (
                    <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                        {recentBookings.map((b) => (
                            <div
                                key={b.id}
                                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                            >
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono font-bold text-[#C6A56B]">
                                            {b.bookingId}
                                        </span>
                                        <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {b.serviceName}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-[#83918D]">
                                        {b.providerName} • {formatDisplayDate(b.scheduledDate)} ({b.scheduledTime})
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 sm:justify-end">
                                    <span className="font-black text-[#101F30] dark:text-[#F8F6F1]">
                                        ₹{b.amount}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        {b.status.replace(/_/g, " ")}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
