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
    Droplet,
    Wrench,
    Wind,
    SwatchBook,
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

const OVERVIEW_ICON_MAP: Record<
    string,
    { Icon: React.ComponentType<{ className?: string }>; tone: "warm" | "sage" }
> = {
    electrician: { Icon: Zap, tone: "warm" },
    plumber: { Icon: Droplet, tone: "sage" },
    carpenter: { Icon: Wrench, tone: "warm" },
    "ac-technician": { Icon: Wind, tone: "sage" },
    "home-cleaning": { Icon: Sparkles, tone: "sage" },
    painter: { Icon: SwatchBook, tone: "warm" },
    "general-labour": { Icon: Users, tone: "sage" },
};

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

    const renderCategoryIconBox = (slug: string) => {
        const entry = OVERVIEW_ICON_MAP[slug.toLowerCase()] ?? {
            Icon: Users,
            tone: "sage" as const,
        };
        const { Icon, tone } = entry;
        const toneClass =
            tone === "warm"
                ? "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border-[#EDE0C2] dark:border-[#D4AF37]/30 text-[#9E7F46] dark:text-[#E2B94B]"
                : "bg-[#F2EFE9] dark:bg-[#1B2434] border-[#EAE6DC] dark:border-[#293548] text-[#1C1B18] dark:text-[#E2B94B]";

        return (
            <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center group-hover:scale-110 transition-transform mb-2.5 ${toneClass}`}
            >
                <Icon className="w-[18px] h-[18px]" />
            </div>
        );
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
            <div className="relative">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-2 -bottom-4 top-4 rounded-3xl bg-gradient-to-b from-[#EDE2C4]/85 via-[#F6EFE0]/55 to-transparent dark:from-[#E2B94B]/22 dark:via-[#1D2430]/55 dark:to-transparent blur-xl"
                />
                <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-white via-[#FAF8F4] to-[#F2EFE9] dark:from-[#162032] dark:via-[#192336] dark:to-[#0F1622] border border-[#E5E0D3] dark:border-[#243044] ring-1 ring-[#1C1B18]/[0.03] dark:ring-white/[0.04] p-6 sm:p-8 text-[#1C1B18] dark:text-[#F8FAFC] shadow-[0_6px_20px_-6px_rgba(28,27,24,0.08)] dark:shadow-[0_10px_28px_-8px_rgba(0,0,0,0.65)]">
                <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="max-w-2xl space-y-3 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-3 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/35">
                                Customer Home
                            </span>
                            <span
                                className="text-xs text-[#6B675E] dark:text-[#CBD5E1] flex items-center gap-1 font-semibold"
                                data-testid="dashboard-current-location"
                            >
                                <MapPin className="w-3.5 h-3.5 text-[#B69348] dark:text-[#E2B94B]" />{" "}
                                {currentLocationDisplay}
                            </span>
                        </div>

                        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                            Welcome back, {profile.fullName}!
                        </h2>

                        <p className="text-xs sm:text-sm text-[#6B675E] dark:text-[#94A3B8]">
                            Find and book verified electricians, plumbers, carpenters, technicians, and helpers in {locationAreaName}.
                        </p>

                        <form onSubmit={handleSearch} className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C877E]" />
                                <input
                                    type="text"
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                    placeholder="Search for Electrician, Leak repair, Inverter, AC wash…"
                                    aria-label="Search services"
                                    className="w-full pl-10 pr-4 py-3 rounded-full bg-white dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] placeholder-[#8C877E] focus:outline-none focus:border-[#B89A56] shadow-xs"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-5 py-3 rounded-full bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm shrink-0"
                            >
                                Search Services
                            </button>
                        </form>
                    </div>

                    {/* Prominent Post Your Requirement Shortcut */}
                    <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                        <Link
                            to="/customer/requests"
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                        >
                            <Plus className="w-4 h-4 text-[#E0C797] dark:text-[#0B111A]" />
                            <span>Post Your Requirement</span>
                        </Link>
                        <Link
                            to="/customer/manpower"
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] text-xs font-semibold transition-all shadow-2xs"
                        >
                            <Users className="w-4 h-4 text-[#9E7F46] dark:text-[#E2B94B]" />
                            <span>Request Manpower Team</span>
                        </Link>
                    </div>
                </div>

                    <div className="absolute -right-8 -bottom-8 w-60 h-60 rounded-full border-8 border-[#B89A56]/15 dark:border-[#D4AF37]/15 pointer-events-none" />
                </div>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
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
                <div className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <div className="flex items-center justify-between text-[#8C877E] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Total Bookings</span>
                        <CalendarCheck className="w-4 h-4 text-[#9E7F46]" />
                    </div>
                    <div className="text-2xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                        {stats.totalBookings}
                    </div>
                    <p className="text-[11px] text-[#8C877E] mt-1">All Recorded Orders</p>
                </div>

                <div className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <div className="flex items-center justify-between text-[#8C877E] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Active / Upcoming</span>
                        <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                        {stats.activeBookings}
                    </div>
                    <p className="text-[11px] text-[#8C877E] mt-1">Scheduled or In Progress</p>
                </div>

                <div className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <div className="flex items-center justify-between text-[#8C877E] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Completed</span>
                        <CheckCircle2 className="w-4 h-4 text-[#1C1B18] dark:text-[#E2B94B]" />
                    </div>
                    <div className="text-2xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                        {stats.completedServices}
                    </div>
                    <p className="text-[11px] text-[#8C877E] mt-1">Finished Services</p>
                </div>

                <div className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <div className="flex items-center justify-between text-[#8C877E] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Pending Requests</span>
                        <Zap className="w-4 h-4 text-[#9E7F46]" />
                    </div>
                    <div className="text-2xl font-extrabold text-[#9E7F46]">
                        {stats.pendingRequests}
                    </div>
                    <p className="text-[11px] text-[#8C877E] mt-1">Awaiting Provider Match</p>
                </div>
            </div>

            {/* Popular Services Grid */}
            <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Popular Services
                        </h3>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Book verified local tradespeople with transparent base inspection fees
                        </p>
                    </div>
                    <Link
                        to="/customer/services"
                        className="text-xs font-bold text-[#9E7F46] hover:text-[#CA5329] flex items-center gap-1"
                    >
                        <span>View All Services</span>
                        <ChevronRight className="w-4 h-4" />
                    </Link>
                </div>

                {loading && categories.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#8C877E]">
                        Loading popular services…
                    </div>
                ) : categories.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#8C877E]">
                        No service categories available right now.
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
                        {categories.map((cat) => (
                            <Link
                                key={cat.id}
                                to={`/customer/services?cat=${cat.slug}`}
                                className="group flex flex-col items-center p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/60 text-center transition-all shadow-xs hover:shadow-sm"
                            >
                                {renderCategoryIconBox(cat.slug)}
                                <span className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] leading-tight line-clamp-1">
                                    {cat.name}
                                </span>
                                <span className="text-[10px] text-[#9E7F46] dark:text-[#E2B94B] mt-1 font-semibold">
                                    From ₹{cat.startingPrice}
                                </span>
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {/* Two-Column Grid: Upcoming Bookings & Recent Service Requests */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Upcoming Bookings */}
                <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Clock className="w-5 h-5 text-[#9E7F46]" />
                            <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Upcoming Bookings
                            </h3>
                        </div>
                        <Link
                            to="/customer/bookings"
                            className="text-xs font-bold text-[#9E7F46] hover:underline"
                        >
                            All Bookings →
                        </Link>
                    </div>

                    {loading ? (
                        <div className="py-8 text-center text-xs text-[#8C877E]">
                            Loading upcoming bookings…
                        </div>
                    ) : upcomingBookings.length > 0 ? (
                        <div className="space-y-3">
                            {upcomingBookings.map((booking) => (
                                <div
                                    key={booking.id}
                                    className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-3"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                            {booking.bookingId}
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#F2EFE9] dark:bg-[#1B2434] text-[#1C1B18] dark:text-[#E2B94B]">
                                            {booking.status.replace(/_/g, " ")}
                                        </span>
                                    </div>

                                    <div>
                                        <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {booking.serviceName}
                                        </h4>
                                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                                            Scheduled:{" "}
                                            <strong>{formatDisplayDate(booking.scheduledDate)}</strong> at{" "}
                                            <strong>{booking.scheduledTime}</strong>
                                        </p>
                                    </div>

                                    <div className="p-3 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between text-xs">
                                        <div>
                                            <p className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {booking.providerName}
                                            </p>
                                            <p className="text-[11px] text-[#9E7F46] dark:text-[#E2B94B]">
                                                Assigned Certified Professional
                                            </p>
                                        </div>
                                        {booking.status === "PROVIDER_ARRIVED" && booking.serviceOtp && (
                                            <div className="text-right">
                                                <span className="text-[10px] uppercase font-bold text-[#8C877E] block">
                                                    Start OTP
                                                </span>
                                                <span className="font-mono font-extrabold text-sm text-[#9E7F46]">
                                                    {booking.serviceOtp}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 pt-1">
                                        <Link
                                            to={`/customer/bookings?id=${booking.bookingId}`}
                                            className="flex-1 py-2 text-center rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] text-white text-xs font-semibold transition-all"
                                        >
                                            View Booking
                                        </Link>
                                        {booking.providerPhone && (
                                            <a
                                                href={`tel:${booking.providerPhone}`}
                                                className="px-3.5 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold transition-all"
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
                        <div className="py-8 text-center border-2 border-dashed border-[#EAE6DC] dark:border-[#1E293B] rounded-2xl text-xs text-[#8C877E]">
                            No active service booking currently scheduled.
                        </div>
                    )}
                </div>

                {/* Recent Service Requests */}
                <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Zap className="w-5 h-5 text-[#9E7F46]" />
                            <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Recent Service Requests
                            </h3>
                        </div>
                        <Link
                            to="/customer/requests"
                            className="text-xs font-bold text-[#9E7F46] hover:underline"
                        >
                            View All Requests →
                        </Link>
                    </div>

                    {loading ? (
                        <div className="py-8 text-center text-xs text-[#8C877E]">
                            Loading service requests…
                        </div>
                    ) : recentRequests.length > 0 ? (
                        <div className="space-y-3">
                            {recentRequests.map((req) => (
                                <div
                                    key={req.id}
                                    className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2.5"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                            {req.offerId}
                                        </span>
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                req.status === "ACCEPTED"
                                                    ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                                                    : "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B]"
                                            }`}
                                        >
                                            {req.status}
                                        </span>
                                    </div>

                                    <div>
                                        <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {req.serviceName}
                                        </h4>
                                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5 line-clamp-2">
                                            {req.description}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between text-xs pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                        <span className="text-[#8C877E]">
                                            Budget: ₹{req.budget} • {req.requestedDate}
                                        </span>
                                        <Link
                                            to="/customer/requests"
                                            className="font-bold text-[#9E7F46] hover:underline"
                                        >
                                            View Details →
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-8 text-center border-2 border-dashed border-[#EAE6DC] dark:border-[#1E293B] rounded-2xl text-xs text-[#8C877E]">
                            No service requests submitted yet.
                        </div>
                    )}

                    <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B] grid grid-cols-2 gap-2.5 text-xs">
                        <Link
                            to="/customer/requests"
                            className="p-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] hover:bg-[#FAF1DA] dark:hover:bg-[#B89A56]/15 font-bold text-[#1C1B18] dark:text-[#F8FAFC] text-center transition-colors border border-[#EAE6DC] dark:border-[#1E293B]"
                        >
                            + Post Your Requirement
                        </Link>
                        <Link
                            to="/customer/manpower"
                            className="p-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] font-bold text-[#1C1B18] dark:text-[#F8FAFC] text-center transition-colors border border-[#EAE6DC] dark:border-[#1E293B]"
                        >
                            + Request Manpower / Helpers
                        </Link>
                    </div>
                </div>
            </div>

            {/* Booking History Summary */}
            <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <History className="w-5 h-5 text-[#9E7F46]" />
                        <div>
                            <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Booking History Summary
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Latest bookings recorded on your account ({stats.totalBookings} total,{" "}
                                {stats.completedServices} completed)
                            </p>
                        </div>
                    </div>
                    <Link
                        to="/customer/bookings"
                        className="text-xs font-bold text-[#9E7F46] hover:underline"
                    >
                        View Full History →
                    </Link>
                </div>

                {loading ? (
                    <div className="py-6 text-center text-xs text-[#8C877E]">
                        Loading booking history…
                    </div>
                ) : recentBookings.length === 0 ? (
                    <div className="py-6 text-center border-2 border-dashed border-[#EAE6DC] dark:border-[#1E293B] rounded-2xl text-xs text-[#8C877E]">
                        No booking history recorded yet. Once you book a service, your activity summary will appear here.
                    </div>
                ) : (
                    <div className="divide-y divide-[#E7E5DE] dark:divide-[#1E293B]">
                        {recentBookings.map((b) => (
                            <div
                                key={b.id}
                                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                            >
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                            {b.bookingId}
                                        </span>
                                        <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {b.serviceName}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-[#8C877E]">
                                        {b.providerName} • {formatDisplayDate(b.scheduledDate)} ({b.scheduledTime})
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 sm:justify-end">
                                    <span className="font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        ₹{b.amount}
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F2EFE9] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#2E2C27] dark:text-[#CBD5E1]">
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
