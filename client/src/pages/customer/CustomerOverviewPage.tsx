import React, { useState, useEffect } from "react";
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
} from "lucide-react";
import {
    getCustomerBookings,
    getCustomerRequests,
    getServiceCategories,
    type CustomerProfileData,
    type CustomerBookingItem,
    type CustomerServiceRequestItem,
    type ServiceCategoryItem,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    selectedLocation: string;
    showToast: (msg: string) => void;
}

export const CustomerOverviewPage: React.FC = () => {
    const { profile, selectedLocation } = useOutletContext<OutletContextType>();
    const navigate = useNavigate();

    const [bookings, setBookings] = useState<CustomerBookingItem[]>([]);
    const [requests, setRequests] = useState<CustomerServiceRequestItem[]>([]);
    const [categories, setCategories] = useState<ServiceCategoryItem[]>([]);
    const [searchInput, setSearchInput] = useState("");

    useEffect(() => {
        getCustomerBookings("ALL").then(setBookings);
        getCustomerRequests().then(setRequests);
        getServiceCategories().then(setCategories);
    }, []);

    const activeBooking = bookings.find((b) =>
        ["PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED", "PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED", "SERVICE_STARTED"].includes(b.status)
    );

    const pendingRequest = requests.find((r) => r.status === "PENDING" || r.status === "MATCHING");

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
            navigate(`/customer/services?q=${encodeURIComponent(searchInput)}`);
        }
    };

    return (
        <div className="space-y-6">
            {/* Welcome Banner Hero with Search */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#101F30] via-[#162B44] to-[#101F30] border border-[#1E344F] p-6 sm:p-8 text-[#F8F6F1] shadow-xl">
                <div className="relative z-10 max-w-2xl space-y-3">
                    <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#C6A56B] text-[#0A1420]">
                            Local Services Marketplace
                        </span>
                        <span className="text-xs text-[#83918D] flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#C6A56B]" /> {selectedLocation}
                        </span>
                    </div>

                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#F8F6F1]">
                        Welcome back, {profile.fullName}!
                    </h2>

                    <p className="text-xs sm:text-sm text-[#83918D]">
                        What service do you need today? Book certified electricians, plumbers, carpenters, or general helpers in Dinhata.
                    </p>

                    {/* Prominent Search Bar */}
                    <form onSubmit={handleSearch} className="pt-2 flex items-center gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Search for Electrician, Leak repair, Inverter, AC wash…"
                                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] placeholder-[#83918D] focus:outline-none focus:border-[#C6A56B] shadow-inner"
                            />
                        </div>
                        <button
                            type="submit"
                            className="px-5 py-3 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md shrink-0"
                        >
                            Find Service
                        </button>
                    </form>
                </div>

                {/* Decorative background accents */}
                <div className="absolute -right-8 -bottom-8 w-60 h-60 rounded-full border-8 border-[#C6A56B]/10 pointer-events-none" />
            </div>

            {/* 4 Summary Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Total Bookings</span>
                        <CalendarCheck className="w-4 h-4 text-[#C6A56B]" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {profile.stats.totalBookings}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">Verified Orders</p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Active Bookings</span>
                        <Clock className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                        {profile.stats.activeBookings}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">In Progress or Scheduled</p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Completed</span>
                        <CheckCircle2 className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        {profile.stats.completedServices}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">100% Satisfactory</p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <div className="flex items-center justify-between text-[#83918D] mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider">Pending Requests</span>
                        <Zap className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="text-2xl font-black text-amber-500">
                        {profile.stats.pendingRequests}
                    </div>
                    <p className="text-[11px] text-[#83918D] mt-1">Matching Providers</p>
                </div>
            </div>

            {/* Popular Service Categories Grid */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Popular Services in {selectedLocation.split(" ")[0]}
                        </h3>
                        <p className="text-xs text-[#83918D]">Book certified local tradesmen with standard base visit pricing</p>
                    </div>
                    <Link
                        to="/customer/services"
                        className="text-xs font-bold text-[#C6A56B] hover:text-[#9E7F46] flex items-center gap-1"
                    >
                        <span>Explore All</span>
                        <ChevronRight className="w-4 h-4" />
                    </Link>
                </div>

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
                                From ₹{cat.startingPrice}
                            </span>
                        </Link>
                    ))}
                </div>
            </div>

            {/* Two-Column Grid: Active Booking & Recent Requests */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Active Booking Card */}
                <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Clock className="w-5 h-5 text-[#C6A56B]" />
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Upcoming Active Booking
                            </h3>
                        </div>
                        <Link
                            to="/customer/bookings"
                            className="text-xs font-bold text-[#C6A56B] hover:underline"
                        >
                            All Bookings →
                        </Link>
                    </div>

                    {activeBooking ? (
                        <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="font-mono text-xs font-black text-[#C6A56B]">
                                    {activeBooking.bookingId}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-600 dark:text-blue-400">
                                    {activeBooking.status.replace(/_/g, " ")}
                                </span>
                            </div>

                            <div>
                                <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {activeBooking.serviceName}
                                </h4>
                                <p className="text-xs text-[#576561] dark:text-[#83918D] mt-0.5">
                                    Scheduled: <strong>{activeBooking.scheduledDate}</strong> at <strong>{activeBooking.scheduledTime}</strong>
                                </p>
                            </div>

                            <div className="p-3 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between text-xs">
                                <div>
                                    <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {activeBooking.providerName}
                                    </p>
                                    <p className="text-[11px] text-[#C6A56B]">Assigned Certified Professional</p>
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] uppercase font-bold text-[#83918D] block">Start OTP</span>
                                    <span className="font-mono font-black text-sm text-[#C6A56B]">
                                        {activeBooking.serviceOtp}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                                <Link
                                    to={`/customer/bookings?id=${activeBooking.id}`}
                                    className="flex-1 py-2 text-center rounded-lg bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-bold transition-all"
                                >
                                    Track Booking Live
                                </Link>
                                <a
                                    href={`tel:${activeBooking.providerPhone}`}
                                    className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-300"
                                >
                                    <Phone className="w-3.5 h-3.5 inline mr-1" />
                                    Call
                                </a>
                            </div>
                        </div>
                    ) : (
                        <div className="py-8 text-center border-2 border-dashed border-[#E9E5DD] dark:border-[#1E344F] rounded-xl text-xs text-[#83918D]">
                            No active service booking today. Need help with electrical, plumbing, or carpenter repairs?
                        </div>
                    )}
                </div>

                {/* Recent Service Requests Card */}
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

                    {pendingRequest ? (
                        <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                    {pendingRequest.offerId}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-600 dark:text-amber-400">
                                    {pendingRequest.status}
                                </span>
                            </div>

                            <div>
                                <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {pendingRequest.serviceName}
                                </h4>
                                <p className="text-xs text-[#576561] dark:text-[#83918D] mt-0.5">
                                    {pendingRequest.description}
                                </p>
                            </div>

                            <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                <span className="text-[#83918D]">Budget: ₹{pendingRequest.budget}</span>
                                <Link
                                    to="/customer/requests"
                                    className="font-bold text-[#C6A56B] hover:underline"
                                >
                                    Check Matching Status →
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="py-8 text-center border-2 border-dashed border-[#E9E5DD] dark:border-[#1E344F] rounded-xl text-xs text-[#83918D]">
                            No pending service requests in queue.
                        </div>
                    )}

                    {/* Quick Shortcuts */}
                    <div className="pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F] grid grid-cols-2 gap-2 text-xs">
                        <Link
                            to="/customer/requests"
                            className="p-2.5 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] hover:bg-[#C6A56B]/10 font-bold text-[#101F30] dark:text-[#F8F6F1] text-center transition-colors"
                        >
                            + Post New Service Request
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
        </div>
    );
};
