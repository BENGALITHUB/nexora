import React, { useState, useEffect, useCallback, useMemo } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import {
    Search,
    Star,
    MapPin,
    ShieldCheck,
    Users,
    AlertCircle,
    RefreshCw,
    Clock,
    Briefcase,
    Filter,
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    XCircle,
} from "lucide-react";
import {
    getServiceCategories,
    getServiceProfessionals,
    getInitials,
    type CustomerProfileData,
    type ProfessionalsPagination,
    type ServiceProfessionalItem,
} from "../../features/customer/customerApi";

interface OptionalOutletContext {
    profile?: CustomerProfileData;
    selectedLocation?: string;
}

const DEFAULT_PAGE_SIZE = 9;

export const FindProfessionalsPage: React.FC = () => {
    const outletContext = useOutletContext<OptionalOutletContext | null>();
    const [searchParams] = useSearchParams();
    const initialCat = searchParams.get("cat") || "All";
    const initialSearch = searchParams.get("q") || "";

    const [professionals, setProfessionals] = useState<ServiceProfessionalItem[]>([]);
    const [pagination, setPagination] = useState<ProfessionalsPagination>({
        page: 1,
        limit: DEFAULT_PAGE_SIZE,
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
    });
    const [categoryTabs, setCategoryTabs] = useState<string[]>(["All"]);

    // 6 Batch 3 Filters + Search + Sort + Pagination
    const [selectedCategory, setSelectedCategory] = useState(initialCat);
    const [search, setSearch] = useState(initialSearch);
    const [maxDistanceKm, setMaxDistanceKm] = useState<string>("");
    const [minRating, setMinRating] = useState<string>("");
    const [minExperience, setMinExperience] = useState<string>("");
    const [availability, setAvailability] = useState<"all" | "available" | "unavailable">("all");
    const [maxPrice, setMaxPrice] = useState<string>("");
    const [sortBy, setSortBy] = useState<"distance" | "rating" | "experience" | "charges">(
        outletContext?.selectedLocation && outletContext.selectedLocation !== "Location not set"
            ? "distance"
            : "rating"
    );
    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const locationContext = useMemo(() => {
        const selectedLoc =
            outletContext?.selectedLocation &&
            outletContext.selectedLocation !== "Location not set"
                ? outletContext.selectedLocation
                : undefined;
        const city = outletContext?.profile?.location?.city || undefined;
        const pinCode = outletContext?.profile?.location?.pinCode || undefined;
        return { location: selectedLoc, city, pinCode };
    }, [
        outletContext?.selectedLocation,
        outletContext?.profile?.location?.city,
        outletContext?.profile?.location?.pinCode,
    ]);

    useEffect(() => {
        getServiceCategories()
            .then((cats) => {
                setCategoryTabs(["All", ...cats.map((c) => c.name)]);
            })
            .catch(() => {
                setCategoryTabs(["All"]);
            });
    }, []);

    const loadProfessionals = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await getServiceProfessionals({
                serviceType: selectedCategory,
                search,
                maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
                minRating: minRating ? Number(minRating) : undefined,
                minExperience: minExperience ? Number(minExperience) : undefined,
                availability,
                maxPrice: maxPrice ? Number(maxPrice) : undefined,
                sortBy,
                page,
                limit: DEFAULT_PAGE_SIZE,
                ...locationContext,
            });

            if (Array.isArray(res)) {
                setProfessionals(res);
                setPagination({
                    page: 1,
                    limit: DEFAULT_PAGE_SIZE,
                    total: res.length,
                    totalPages: 1,
                    hasNextPage: false,
                    hasPrevPage: false,
                });
            } else {
                setProfessionals(res.items || []);
                setPagination(
                    res.pagination || {
                        page: 1,
                        limit: DEFAULT_PAGE_SIZE,
                        total: (res.items || []).length,
                        totalPages: 1,
                        hasNextPage: false,
                        hasPrevPage: false,
                    }
                );
            }
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load verified service professionals."
            );
        } finally {
            setLoading(false);
        }
    }, [
        selectedCategory,
        search,
        maxDistanceKm,
        minRating,
        minExperience,
        availability,
        maxPrice,
        sortBy,
        page,
        locationContext,
    ]);

    useEffect(() => {
        void loadProfessionals();
    }, [loadProfessionals]);

    const resetFilters = () => {
        setSelectedCategory("All");
        setSearch("");
        setMaxDistanceKm("");
        setMinRating("");
        setMinExperience("");
        setAvailability("all");
        setMaxPrice("");
        setPage(1);
    };

    const hasActiveFilters = Boolean(
        selectedCategory !== "All" ||
            search.trim() ||
            maxDistanceKm ||
            minRating ||
            minExperience ||
            availability !== "all" ||
            maxPrice
    );

    const buildProfileLink = (proId: string) => {
        const params = new URLSearchParams();
        if (locationContext.location) params.set("location", locationContext.location);
        if (locationContext.city) params.set("city", locationContext.city);
        if (locationContext.pinCode) params.set("pinCode", locationContext.pinCode);
        const qs = params.toString();
        return `/customer/professionals/${encodeURIComponent(proId)}${qs ? `?${qs}` : ""}`;
    };

    const buildRequestLink = (pro: ServiceProfessionalItem) => {
        const params = new URLSearchParams({
            cat: pro.mainCategory || "Electrician",
            service: `${pro.mainCategory || "Service"} Visit — ${pro.fullName}`,
            providerId: pro.id,
        });
        return `/customer/requests?${params.toString()}`;
    };

    const startEntry = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
    const endEntry = Math.min(pagination.total, pagination.page * pagination.limit);

    return (
        <div className="space-y-6">
            {/* Header & Sort */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Verified Service Professionals
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        KYC-verified, active professionals near{" "}
                        <span className="font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                            {locationContext.location || locationContext.city || "your area"}
                        </span>
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-xs text-[#8C877E]">Sort By:</span>
                    <select
                        aria-label="Sort professionals"
                        value={sortBy}
                        onChange={(e) => {
                            setSortBy(
                                e.target.value as "distance" | "rating" | "experience" | "charges"
                            );
                            setPage(1);
                        }}
                        className="px-3.5 py-2 rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                    >
                        <option value="distance">Nearest Distance</option>
                        <option value="rating">Highest Rated</option>
                        <option value="experience">Most Experienced</option>
                        <option value="charges">Lowest Estimated Charge</option>
                    </select>
                </div>
            </PortalHeaderBanner>

            {error && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs"
                >
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadProfessionals()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {/* Service Type Quick Tabs + Search */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 custom-scrollbar">
                    {categoryTabs.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => {
                                setSelectedCategory(cat);
                                setPage(1);
                            }}
                            className={`px-4 py-2 rounded-full text-xs whitespace-nowrap transition-all ${
                                selectedCategory === cat
                                    ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] font-bold shadow-xs border border-[#B89A56]"
                                    : "bg-white dark:bg-[#131B29] text-[#2E2C27] dark:text-[#CBD5E1] font-semibold border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/60"
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C877E]" />
                    <input
                        type="text"
                        aria-label="Search providers"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Search name, skill, or area…"
                        className="w-full pl-9 pr-4 py-2 text-xs rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] placeholder-[#7A857F] focus:outline-none focus:border-[#B89A56]"
                    />
                </div>
            </div>

            {/* 6-Criterion Filter Panel: Distance, Rating, Experience, Availability, Service Type, Price */}
            <div
                data-testid="provider-filters-panel"
                className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-3"
            >
                <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        <Filter className="w-3.5 h-3.5 text-[#9E7F46]" />
                        Filter Verified Professionals
                    </span>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="text-xs font-bold text-[#9E7F46] hover:underline"
                        >
                            Reset Filters
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div>
                        <label
                            htmlFor="filter-service-type"
                            className="block text-[10px] font-bold uppercase text-[#8C877E] mb-1"
                        >
                            Service Type
                        </label>
                        <select
                            id="filter-service-type"
                            value={selectedCategory}
                            onChange={(e) => {
                                setSelectedCategory(e.target.value);
                                setPage(1);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            {categoryTabs.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat === "All" ? "All Services" : cat}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label
                            htmlFor="filter-distance"
                            className="block text-[10px] font-bold uppercase text-[#8C877E] mb-1"
                        >
                            Distance
                        </label>
                        <select
                            id="filter-distance"
                            value={maxDistanceKm}
                            onChange={(e) => {
                                setMaxDistanceKm(e.target.value);
                                setPage(1);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            <option value="">Any Distance</option>
                            <option value="5">Within 5 km</option>
                            <option value="10">Within 10 km</option>
                            <option value="20">Within 20 km</option>
                            <option value="35">Within 35 km</option>
                        </select>
                    </div>

                    <div>
                        <label
                            htmlFor="filter-rating"
                            className="block text-[10px] font-bold uppercase text-[#8C877E] mb-1"
                        >
                            Minimum Rating
                        </label>
                        <select
                            id="filter-rating"
                            value={minRating}
                            onChange={(e) => {
                                setMinRating(e.target.value);
                                setPage(1);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            <option value="">Any Rating</option>
                            <option value="4.5">4.5★ &amp; above</option>
                            <option value="4">4.0★ &amp; above</option>
                            <option value="3.5">3.5★ &amp; above</option>
                            <option value="3">3.0★ &amp; above</option>
                        </select>
                    </div>

                    <div>
                        <label
                            htmlFor="filter-experience"
                            className="block text-[10px] font-bold uppercase text-[#8C877E] mb-1"
                        >
                            Experience
                        </label>
                        <select
                            id="filter-experience"
                            value={minExperience}
                            onChange={(e) => {
                                setMinExperience(e.target.value);
                                setPage(1);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            <option value="">Any Experience</option>
                            <option value="1">1+ Years</option>
                            <option value="3">3+ Years</option>
                            <option value="5">5+ Years</option>
                            <option value="8">8+ Years</option>
                        </select>
                    </div>

                    <div>
                        <label
                            htmlFor="filter-availability"
                            className="block text-[10px] font-bold uppercase text-[#8C877E] mb-1"
                        >
                            Availability
                        </label>
                        <select
                            id="filter-availability"
                            value={availability}
                            onChange={(e) => {
                                setAvailability(
                                    e.target.value as "all" | "available" | "unavailable"
                                );
                                setPage(1);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            <option value="all">All Statuses</option>
                            <option value="available">Available Now</option>
                            <option value="unavailable">Currently Offline</option>
                        </select>
                    </div>

                    <div>
                        <label
                            htmlFor="filter-price"
                            className="block text-[10px] font-bold uppercase text-[#8C877E] mb-1"
                        >
                            Max Base Charge
                        </label>
                        <select
                            id="filter-price"
                            value={maxPrice}
                            onChange={(e) => {
                                setMaxPrice(e.target.value);
                                setPage(1);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            <option value="">Any Price</option>
                            <option value="350">Up to ₹350</option>
                            <option value="500">Up to ₹500</option>
                            <option value="750">Up to ₹750</option>
                            <option value="1000">Up to ₹1,000</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Professionals Grid */}
            {loading ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]">
                    Loading verified professionals…
                </div>
            ) : professionals.length === 0 ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-3">
                    <Users className="w-10 h-10 mx-auto text-[#9E7F46] opacity-75" />
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No verified service organizations found
                    </h3>
                    <p className="text-xs text-[#8C877E] max-w-md mx-auto">
                        {hasActiveFilters
                            ? "No verified, active service organizations match all your selected filters. Try widening distance, price, or rating filters."
                            : "Verified and active service organizations will appear here once approved and onboarded."}
                    </p>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition"
                        >
                            Clear All Filters
                        </button>
                    )}
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {professionals.map((pro) => (
                            <div
                                key={pro.id}
                                className="flex flex-col justify-between rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] hover:border-[#B89A56]/50 hover:shadow-[0_6px_18px_rgba(17,49,34,0.06)] transition-all"
                            >
                                <div className="space-y-3.5">
                                    <div className="flex items-start gap-3">
                                        {pro.profilePhoto ? (
                                            <img
                                                src={pro.profilePhoto}
                                                alt={pro.fullName}
                                                className="w-12 h-12 rounded-xl object-cover border border-[#EAE6DC] bg-[#1C1B18] shrink-0"
                                            />
                                        ) : (
                                            <div className="w-12 h-12 rounded-xl bg-[#1C1B18] text-white flex items-center justify-center text-sm font-extrabold shrink-0">
                                                {getInitials(pro.fullName)}
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-1.5">
                                                <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                                    {pro.organizationName || pro.fullName}
                                                </h3>
                                                {pro.kycVerified && (
                                                    <span
                                                        title="Verified Service Organization"
                                                        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] text-[10px] font-bold shrink-0"
                                                    >
                                                        <ShieldCheck className="w-3 h-3" />
                                                        Verified Org
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-xs font-semibold text-[#9E7F46] dark:text-[#E2B94B] truncate">
                                                {[pro.mainCategory, ...(pro.additionalCategories || [])]
                                                    .filter(Boolean)
                                                    .join(", ") || "General Service"}
                                            </p>

                                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#8C877E]">
                                                <span className="flex items-center gap-1 text-amber-500 font-bold">
                                                    <Star className="w-3.5 h-3.5 fill-amber-500" />
                                                    {pro.averageRating > 0
                                                        ? pro.averageRating.toFixed(1)
                                                        : "New"}
                                                </span>
                                                <span>
                                                    ({pro.reviewCount ?? 0} reviews • {pro.completedJobsCount} jobs)
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 text-xs text-[#6B675E] dark:text-[#94A3B8] pt-3 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 truncate">
                                                <MapPin className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                                                <span className="truncate">
                                                    {pro.serviceArea || "Area not specified"}
                                                </span>
                                            </span>
                                            <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC] shrink-0">
                                                {typeof pro.distanceKm === "number"
                                                    ? pro.distanceKm === 0
                                                        ? "Same area"
                                                        : `${pro.distanceKm} km away`
                                                    : "Distance N/A"}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5">
                                                <Briefcase className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                                                {pro.yearsExperience} yrs experience
                                            </span>
                                            <span
                                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                                    pro.isAvailable
                                                        ? "bg-[#F2EFE9] dark:bg-[#1B2434] text-[#1C1B18] dark:text-[#E2B94B]"
                                                        : "bg-[#F2EFE9] dark:bg-[#0B111A] text-[#8C877E]"
                                                }`}
                                            >
                                                {pro.isAvailable ? (
                                                    <>
                                                        <CheckCircle2 className="w-3 h-3" /> Available
                                                    </>
                                                ) : (
                                                    <>
                                                        <XCircle className="w-3 h-3" /> Offline
                                                    </>
                                                )}
                                            </span>
                                        </div>

                                        <div className="flex justify-between items-center pt-0.5">
                                            <span className="flex items-center gap-1.5">
                                                <Clock className="w-3.5 h-3.5 text-[#9E7F46]" />
                                                Estimated Charge:
                                            </span>
                                            <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {pro.expectedCharges > 0
                                                    ? `₹${pro.expectedCharges}`
                                                    : "On Inspection"}
                                            </span>
                                        </div>
                                    </div>

                                    {pro.skills.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {pro.skills.slice(0, 3).map((sk) => (
                                                <span
                                                    key={sk}
                                                    className="px-2.5 py-0.5 rounded-lg text-[10.5px] font-medium bg-[#F2EFE9] dark:bg-[#0B111A] text-[#2E2C27] dark:text-[#CBD5E1]"
                                                >
                                                    {sk}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center gap-2.5 pt-4 mt-4">
                                    <Link
                                        to={buildProfileLink(pro.id)}
                                        className="flex-1 py-2.5 text-center rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] text-xs font-semibold text-white transition"
                                    >
                                        View Profile
                                    </Link>
                                    <Link
                                        to={buildRequestLink(pro)}
                                        className="px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold transition-all shadow-xs"
                                    >
                                        Request Service
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Pagination Controls */}
                    <div
                        data-testid="professionals-pagination"
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs"
                    >
                        <span className="text-[#8C877E] font-semibold">
                            Showing {startEntry}–{endEntry} of {pagination.total} verified professional
                            {pagination.total === 1 ? "" : "s"} (Page {pagination.page} of{" "}
                            {pagination.totalPages})
                        </span>

                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                disabled={!pagination.hasPrevPage}
                                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] font-bold disabled:opacity-40 hover:border-[#B89A56]"
                            >
                                <ChevronLeft className="w-3.5 h-3.5" /> Previous
                            </button>
                            <button
                                type="button"
                                disabled={!pagination.hasNextPage}
                                onClick={() =>
                                    setPage((prev) => Math.min(pagination.totalPages, prev + 1))
                                }
                                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] font-bold disabled:opacity-40 hover:border-[#B89A56]"
                            >
                                Next <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};
