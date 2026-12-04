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
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#83918D]">
                Loading verified provider profile…
            </div>
        );
    }

    if (error || !provider) {
        return (
            <div className="space-y-4">
                <Link
                    to="/customer/professionals"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C6A56B] hover:underline"
                >
                    <ArrowLeft className="w-4 h-4" /> Back to Professionals
                </Link>
                <div
                    role="alert"
                    className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 space-y-3"
                >
                    <div className="flex items-center gap-2 text-sm font-bold">
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        <span>{error || "Provider profile could not be found."}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadDetail()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-[#101F30] border border-rose-300 dark:border-rose-800 text-xs font-bold"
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
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C6A56B] hover:underline"
            >
                <ArrowLeft className="w-4 h-4" /> Back to Verified Professionals
            </Link>

            {/* Hero Profile Card */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-6 shadow-sm space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="flex items-start gap-4">
                        {provider.profilePhoto ? (
                            <img
                                src={provider.profilePhoto}
                                alt={provider.fullName}
                                className="w-20 h-20 rounded-2xl object-cover border-2 border-[#C6A56B] bg-[#182C43] shrink-0"
                            />
                        ) : (
                            <div className="w-20 h-20 rounded-2xl border-2 border-[#C6A56B] bg-[#182C43] text-[#C6A56B] flex items-center justify-center text-xl font-black shrink-0">
                                {getInitials(provider.fullName)}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                                    {provider.fullName}
                                </h1>
                                {provider.kycVerified && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#C6A56B] text-[11px] font-bold">
                                        <ShieldCheck className="w-3.5 h-3.5" /> KYC Verified
                                    </span>
                                )}
                                <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                        provider.isAvailable
                                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                            : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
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

                            <p className="text-sm font-bold text-[#C6A56B]">
                                {provider.mainCategory}
                                {provider.additionalCategories.length > 0
                                    ? ` • Also: ${provider.additionalCategories.join(", ")}`
                                    : ""}
                            </p>

                            <div className="flex flex-wrap items-center gap-4 text-xs text-[#576561] dark:text-[#83918D]">
                                <span className="flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-[#C6A56B]" />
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
                                        <Clock className="w-3.5 h-3.5 text-[#C6A56B]" />
                                        {provider.workingStart || "08:00"} –{" "}
                                        {provider.workingEnd || "20:00"}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                        <div className="text-left sm:text-right">
                            <span className="block text-[10px] font-bold uppercase text-[#83918D]">
                                Estimated Base Charge
                            </span>
                            <span className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                                {provider.expectedCharges > 0
                                    ? `₹${provider.expectedCharges}`
                                    : "Quote on Inspection"}
                            </span>
                        </div>
                        <Link
                            to={requestHref}
                            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition shadow-sm"
                        >
                            Request Service
                        </Link>
                    </div>
                </div>

                {provider.bio && (
                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] leading-relaxed pt-3 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                        {provider.bio}
                    </p>
                )}
            </div>

            {/* Summary Metrics Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-[10px] font-bold uppercase text-[#83918D] block">
                        Experience
                    </span>
                    <div className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1] mt-1 flex items-center gap-1.5">
                        <Briefcase className="w-4 h-4 text-[#C6A56B]" />
                        {provider.yearsExperience} yrs
                    </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-[10px] font-bold uppercase text-[#83918D] block">
                        Completed Jobs
                    </span>
                    <div className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1] mt-1">
                        {provider.completedJobsCount}
                    </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-[10px] font-bold uppercase text-[#83918D] block">
                        Average Rating
                    </span>
                    <div className="text-xl font-black text-amber-500 mt-1 flex items-center gap-1">
                        <Star className="w-4 h-4 fill-amber-500" />
                        {provider.averageRating > 0 ? provider.averageRating.toFixed(1) : "New"}
                    </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                    <span className="text-[10px] font-bold uppercase text-[#83918D] block">
                        Verified Reviews
                    </span>
                    <div className="text-xl font-black text-[#C6A56B] mt-1">
                        {provider.reviewCount ?? provider.reviews.length}
                    </div>
                </div>
            </div>

            {/* Skills & Service Area */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-3">
                    <h2 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Skills &amp; Specializations
                    </h2>
                    {provider.skills.length === 0 ? (
                        <p className="text-xs text-[#83918D]">
                            No individual skills listed yet. Core trade: {provider.mainCategory}.
                        </p>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {provider.skills.map((skill) => (
                                <span
                                    key={skill}
                                    className="px-3 py-1 rounded-lg bg-[#C6A56B]/10 border border-[#C6A56B]/25 text-xs font-bold text-[#9E7F46] dark:text-[#C6A56B]"
                                >
                                    {skill}
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-2.5 text-xs">
                    <h2 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Service Coverage &amp; Location
                    </h2>
                    <p className="text-[#576561] dark:text-[#B3C1BD]">
                        <strong>Coverage Zone:</strong>{" "}
                        {provider.serviceArea || "Not specified"}
                    </p>
                    <p className="text-[#576561] dark:text-[#B3C1BD]">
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
                        <p className="text-[#83918D]">
                            <strong>On NEXORA since:</strong>{" "}
                            {formatDisplayDate(provider.joinedAt)}
                        </p>
                    )}
                </div>
            </div>

            {/* Customer Reviews */}
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-[#C6A56B]" />
                        <h2 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Customer Reviews ({provider.reviewCount ?? provider.reviews.length})
                        </h2>
                    </div>
                </div>

                {provider.ratingDistribution && (provider.reviewCount ?? 0) > 0 && (
                    <div className="p-3.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-1.5">
                        {([5, 4, 3, 2, 1] as const).map((star) => {
                            const count = provider.ratingDistribution?.[star] ?? 0;
                            const total = provider.reviewCount || 1;
                            const pct = Math.round((count / total) * 100);
                            return (
                                <div key={star} className="flex items-center gap-2.5 text-[11px]">
                                    <span className="w-12 font-semibold text-[#83918D]">{star} ★</span>
                                    <div className="flex-1 h-1.5 rounded-full bg-[#E9E5DD] dark:bg-[#1E344F] overflow-hidden">
                                        <div
                                            className="h-full bg-[#C6A56B] rounded-full"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                    <span className="w-12 text-right font-mono text-[#83918D]">
                                        {count} ({pct}%)
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}

                {provider.reviews.length === 0 ? (
                    <div className="py-8 text-center border-2 border-dashed border-[#E9E5DD] dark:border-[#1E344F] rounded-xl text-xs text-[#83918D]">
                        No verified customer reviews submitted yet.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {provider.reviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {rev.customerName}
                                        </span>
                                        <span className="text-[11px] text-[#83918D]">
                                            {rev.serviceName}
                                        </span>
                                        {rev.verifiedBooking && (
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                                Verified Booking
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="inline-flex items-center gap-1 text-xs font-black text-amber-500">
                                            <Star className="w-3.5 h-3.5 fill-amber-500" />
                                            {rev.rating.toFixed(1)}
                                        </span>
                                        {rev.date && (
                                            <span className="text-[11px] text-[#83918D]">
                                                {formatDisplayDate(rev.date)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                    {rev.comment}
                                </p>
                                {rev.providerReply && (
                                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-[11px] text-[#83918D]">
                                        <strong className="text-[#C6A56B]">Provider Reply:</strong>{" "}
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
