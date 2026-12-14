import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import {
    ArrowLeft,
    ShieldCheck,
    Star,
    MapPin,
    Clock,
    Briefcase,
    CheckCircle2,
    XCircle,
    AlertCircle,
    RefreshCw,
    MessageSquare,
} from "lucide-react";
import {
    getServiceProfessionalById,
    getInitials,
    formatDisplayDate,
    type CustomerProfileData,
    type ProviderDetailData,
} from "../../features/customer/customerApi";

interface OptionalOutletContext {
    profile?: CustomerProfileData;
    selectedLocation?: string;
}

export const ProviderProfileDetailPage: React.FC = () => {
    const { providerId = "" } = useParams<{ providerId: string }>();
    const [searchParams] = useSearchParams();
    const outletContext = useOutletContext<OptionalOutletContext | null>();

    const [provider, setProvider] = useState<ProviderDetailData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const locationCtx = useMemo(() => {
        const location =
            searchParams.get("location") ||
            (outletContext?.selectedLocation &&
            outletContext.selectedLocation !== "Location not set"
                ? outletContext.selectedLocation
                : undefined);
        const city =
            searchParams.get("city") ||
            outletContext?.profile?.location?.city ||
            undefined;
        const pinCode =
            searchParams.get("pinCode") ||
            outletContext?.profile?.location?.pinCode ||
            undefined;
        return { location, city, pinCode };
    }, [
        searchParams,
        outletContext?.selectedLocation,
        outletContext?.profile?.location?.city,
        outletContext?.profile?.location?.pinCode,
    ]);

    const loadDetail = useCallback(async () => {
        if (!providerId) {
            setError("Provider ID is missing.");
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const data = await getServiceProfessionalById(providerId, locationCtx);
            setProvider(data);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load verified provider profile."
            );
        } finally {
            setLoading(false);
        }
    }, [providerId, locationCtx]);

    useEffect(() => {
        void loadDetail();
    }, [loadDetail]);

    if (loading) {
        return (
            <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]">
                Loading verified provider profile…
            </div>
        );
    }

    if (error || !provider) {
        return (
            <div className="space-y-4">
                <Link
                    to="/customer/professionals"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E7F46] hover:underline"
                >
                    <ArrowLeft className="w-4 h-4" /> Back to Professionals
                </Link>
                <div
                    role="alert"
                    className="p-6 rounded-[20px] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 space-y-3"
                >
                    <div className="flex items-center gap-2 text-sm font-bold">
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        <span>{error || "Provider profile could not be found."}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadDetail()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-[#131B29] border border-rose-300 dark:border-rose-800 text-xs font-bold"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            </div>
        );
    }

    const requestHref = `/customer/requests?${new URLSearchParams({
        cat: provider.mainCategory || "Electrician",
        service: `${provider.mainCategory || "Service"} Visit — ${provider.fullName}`,
        providerId: provider.id,
    }).toString()}`;

    return (
        <div className="space-y-6">
            <Link
                to="/customer/professionals"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E7F46] hover:underline"
            >
                <ArrowLeft className="w-4 h-4" /> Back to Verified Professionals
            </Link>

            {/* Hero Profile Card */}
            <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="flex items-start gap-4">
                        {provider.profilePhoto ? (
                            <img
                                src={provider.profilePhoto}
                                alt={provider.fullName}
                                className="w-20 h-20 rounded-2xl object-cover border-2 border-[#B89A56] bg-[#1C1B18] shrink-0"
                            />
                        ) : (
                            <div className="w-20 h-20 rounded-2xl border-2 border-[#EAE6DC] bg-[#1C1B18] text-white flex items-center justify-center text-xl font-extrabold shrink-0">
                                {getInitials(provider.fullName)}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl sm:text-2xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {provider.organizationName || provider.fullName}
                                </h1>
                                {provider.kycVerified && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] text-[11px] font-bold">
                                        <ShieldCheck className="w-3.5 h-3.5" /> Verified Organization
                                    </span>
                                )}
                                <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                        provider.isAvailable
                                            ? "bg-[#F2EFE9] dark:bg-[#1B2434] text-[#1C1B18] dark:text-[#E2B94B]"
                                            : "bg-[#F2EFE9] dark:bg-[#0B111A] text-[#8C877E]"
                                    }`}
                                >
                                    {provider.isAvailable ? (
                                        <>
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Available Now
                                        </>
                                    ) : (
                                        <>
                                            <XCircle className="w-3.5 h-3.5" /> Currently Offline
                                        </>
                                    )}
                                </span>
                            </div>

                            <p className="text-sm font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                {provider.mainCategory}
                                {provider.additionalCategories.length > 0
                                    ? ` • Also: ${provider.additionalCategories.join(", ")}`
                                    : ""}
                            </p>

                            <div className="flex flex-wrap items-center gap-4 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                <span className="flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-[#9E7F46]" />
                                    {provider.serviceArea ||
                                        [provider.location?.city, provider.location?.district]
                                            .filter(Boolean)
                                            .join(", ") ||
                                        "Service area active"}
                                    {typeof provider.distanceKm === "number"
                                        ? ` (${
                                              provider.distanceKm === 0
                                                  ? "Same area"
                                                  : `${provider.distanceKm} km away`
                                          })`
                                        : ""}
                                </span>
                                {(provider.workingStart || provider.workingEnd) && (
                                    <span className="flex items-center gap-1">
                                        <Clock className="w-3.5 h-3.5 text-[#9E7F46]" />
                                        {provider.workingStart || "08:00"} –{" "}
                                        {provider.workingEnd || "20:00"}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                        <div className="text-left sm:text-right">
                            <span className="block text-[10px] font-bold uppercase text-[#8C877E]">
                                Estimated Base Charge
                            </span>
                            <span className="text-xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                {provider.expectedCharges > 0
                                    ? `₹${provider.expectedCharges}`
                                    : "Quote on Inspection"}
                            </span>
                        </div>
                        <Link
                            to={requestHref}
                            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition shadow-xs"
                        >
                            Request Service
                        </Link>
                    </div>
                </div>

                {provider.bio && (
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] leading-relaxed pt-3 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                        {provider.bio}
                    </p>
                )}
            </div>

            {/* Summary Metrics Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                        Experience
                    </span>
                    <div className="text-xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] mt-1 flex items-center gap-1.5">
                        <Briefcase className="w-4 h-4 text-[#9E7F46]" />
                        {provider.yearsExperience} yrs
                    </div>
                </div>

                <div className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                        Completed Jobs
                    </span>
                    <div className="text-xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] mt-1">
                        {provider.completedJobsCount}
                    </div>
                </div>

                <div className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                        Average Rating
                    </span>
                    <div className="text-xl font-extrabold text-amber-500 mt-1 flex items-center gap-1">
                        <Star className="w-4 h-4 fill-amber-500" />
                        {provider.averageRating > 0 ? provider.averageRating.toFixed(1) : "New"}
                    </div>
                </div>

                <div className="p-4 rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <span className="text-[10px] font-bold uppercase text-[#8C877E] block">
                        Verified Reviews
                    </span>
                    <div className="text-xl font-extrabold text-[#9E7F46] mt-1">
                        {provider.reviewCount ?? provider.reviews.length}
                    </div>
                </div>
            </div>

            {/* Skills & Service Area */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-3">
                    <h2 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Skills &amp; Specializations
                    </h2>
                    {provider.skills.length === 0 ? (
                        <p className="text-xs text-[#8C877E]">
                            No individual skills listed yet. Core trade: {provider.mainCategory}.
                        </p>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {provider.skills.map((skill) => (
                                <span
                                    key={skill}
                                    className="px-3 py-1 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border border-[#EDE0C2] dark:border-[#D4AF37]/30 text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B]"
                                >
                                    {skill}
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-2.5 text-xs">
                    <h2 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Service Coverage &amp; Location
                    </h2>
                    <p className="text-[#6B675E] dark:text-[#94A3B8]">
                        <strong>Coverage Zone:</strong>{" "}
                        {provider.serviceArea || "Not specified"}
                    </p>
                    <p className="text-[#6B675E] dark:text-[#94A3B8]">
                        <strong>City / District:</strong>{" "}
                        {[
                            provider.location?.city,
                            provider.location?.district,
                            provider.location?.state,
                        ]
                            .filter(Boolean)
                            .join(", ") || "Active local region"}
                        {provider.location?.pinCode ? ` - ${provider.location.pinCode}` : ""}
                    </p>
                    {provider.joinedAt && (
                        <p className="text-[#8C877E]">
                            <strong>On NEXORA since:</strong>{" "}
                            {formatDisplayDate(provider.joinedAt)}
                        </p>
                    )}
                </div>
            </div>

            {/* Customer Reviews */}
            <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-[#9E7F46]" />
                        <h2 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Customer Reviews ({provider.reviews.length})
                        </h2>
                    </div>
                </div>

                {provider.reviews.length === 0 ? (
                    <div className="py-8 text-center border-2 border-dashed border-[#EAE6DC] dark:border-[#1E293B] rounded-2xl text-xs text-[#8C877E]">
                        No verified customer reviews submitted yet.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {provider.reviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <span className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {rev.customerName}
                                        </span>
                                        <span className="text-[11px] text-[#8C877E] ml-2">
                                            {rev.serviceName}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500">
                                            <Star className="w-3.5 h-3.5 fill-amber-500" />
                                            {rev.rating.toFixed(1)}
                                        </span>
                                        {rev.date && (
                                            <span className="text-[11px] text-[#8C877E]">
                                                {formatDisplayDate(rev.date)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    {rev.comment}
                                </p>
                                {rev.providerReply && (
                                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-[11px] text-[#8C877E]">
                                        <strong className="text-[#9E7F46]">Provider Reply:</strong>{" "}
                                        {rev.providerReply}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProviderProfileDetailPage;
