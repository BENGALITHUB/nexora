import React, { useState, useEffect } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import {
    Zap,
    Clock,
    PhoneCall,
    CheckCircle2,
    AlertTriangle,
    ShieldAlert,
    Navigation,
} from "lucide-react";
import {
    getIncomingRequests,
    respondToRequest,
    type IncomingRequestItem,
    type ProviderProfileData,
} from "../../features/provider/providerApi";
import {
    fetchProviderManpowerOffers,
    respondToManpowerOffer,
    type ManpowerOfferRecord,
} from "../../features/manpower/manpowerApi";

interface OutletContextType {
    profile: ProviderProfileData;
    showToast: (msg: string) => void;
    refreshData: () => Promise<void>;
}

export const IncomingRequestsPage: React.FC = () => {
    const { profile, showToast, refreshData } = useOutletContext<OutletContextType>();
    const [requests, setRequests] = useState<IncomingRequestItem[]>([]);
    const [manpowerOffers, setManpowerOffers] = useState<ManpowerOfferRecord[]>([]);
    const [decliningId, setDecliningId] = useState<string | null>(null);
    const [declineReason, setDeclineReason] = useState("");

    const loadRequests = async () => {
        try {
            const [data, offers] = await Promise.all([
                getIncomingRequests(),
                fetchProviderManpowerOffers().catch(() => []),
            ]);
            setRequests(data);
            setManpowerOffers(offers);
        } finally {
        }
    };

    useEffect(() => {
        loadRequests();
    }, []);

    const isKycVerified = profile.providerProfile.kycStatus === "verified";
    const isOnline = profile.providerProfile.isAvailable;

    const handleAccept = async (offerId: string) => {
        if (!isKycVerified) {
            showToast("Cannot accept customer jobs: Your KYC verification is pending review.");
            return;
        }

        const res = await respondToRequest(offerId, "accept");
        if (res.success) {
            showToast(res.message);
            await refreshData();
            await loadRequests();
        } else {
            showToast(res.message);
        }
    };

    const handleDeclineConfirm = async () => {
        if (!decliningId) return;
        const res = await respondToRequest(decliningId, "reject", declineReason);
        showToast(res.message);
        setDecliningId(null);
        setDeclineReason("");
        await loadRequests();
    };

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#14231C] dark:text-[#F8FAFC]">
                        Incoming Service Requests
                    </h2>
                    <p className="text-xs text-[#68736D] dark:text-[#94A3B8]">
                        Real-time match queue dispatched by NEXORA geo-routing for Dinhata & Cooch Behar
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#68736D] dark:text-[#94A3B8]">Queue Status:</span>
                    <span
                        className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                            isOnline
                                ? "bg-[#E6F4EC] dark:bg-emerald-500/20 text-[#177A4D] dark:text-emerald-400 border border-[#CBE7D6] dark:border-emerald-500/30"
                                : "bg-[#EFECE4] dark:bg-[#1C273A] text-[#45524B] dark:text-[#CBD5E1]"
                        }`}
                    >
                        {isOnline ? "Receiving Jobs" : "Dispatch Paused"}
                    </span>
                </div>
            </PortalHeaderBanner>

            {/* Offline or KYC Warning if applicable */}
            {!isOnline && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                    <div>
                        <strong>Your Dispatch Status is Offline.</strong> Toggle your Master Availability switch in
                        the top header to go ONLINE and receive new customer dispatches.
                    </div>
                </div>
            )}

            {!isKycVerified && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0" />
                        <div>
                            <strong>KYC Verification Required:</strong> You can preview incoming requests, but you
                            cannot accept customer jobs until your identity documents are approved by the Cooch Behar
                            Operations Desk.
                        </div>
                    </div>
                    <a
                        href="/provider/kyc"
                        className="px-3.5 py-1.5 rounded-full bg-rose-600 text-white font-bold text-xs shrink-0 hover:bg-rose-700"
                    >
                        Complete KYC
                    </a>
                </div>
            )}

            {/* Requests List */}
            {requests.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B]">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#FDF1EC] dark:bg-[#D4AF37]/15 flex items-center justify-center text-[#E06236]">
                        <Zap className="w-8 h-8" />
                    </div>
                    <h3 className="text-base font-bold text-[#14231C] dark:text-[#F8FAFC]">
                        No Pending Requests in Your Radius
                    </h3>
                    <p className="text-xs text-[#68736D] dark:text-[#94A3B8] max-w-md mx-auto mt-1">
                        When customers in Dinhata book services matching your trade ({profile.providerProfile.mainCategory}),
                        they will appear here instantly with countdown timers.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {requests.map((req) => {
                        const budgetNum = parseInt(req.budget.replace(/[^0-9]/g, "")) || 500;
                        const commission = Math.round(budgetNum * 0.1);
                        const netEarnings = budgetNum - commission;

                        return (
                            <div
                                key={req.id}
                                className="flex flex-col justify-between rounded-2xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] p-5 shadow-[0_1px_2px_rgba(17,49,34,0.03)] hover:border-[#E06236] transition-all"
                            >
                                <div className="space-y-3">
                                    {/* Header: Urgency & Budget */}
                                    <div className="flex items-center justify-between">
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
                                        <div className="text-right tabular-nums">
                                            <span className="text-base font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                                {req.budget}
                                            </span>
                                            <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                                Net: ₹{netEarnings}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Service Title & Category */}
                                    <div>
                                        <span className="text-[11px] font-bold text-[#E06236] uppercase tracking-wider">
                                            {req.category}
                                        </span>
                                        <h3 className="text-sm font-bold text-[#14231C] dark:text-[#F8FAFC] line-clamp-2">
                                            {req.service}
                                        </h3>
                                    </div>

                                    {/* Description */}
                                    <p className="text-xs text-[#5F6D66] dark:text-[#CBD5E1] bg-[#FAF9F5] dark:bg-[#0B111A] p-3 rounded-xl border border-[#E7E5DE] dark:border-[#1E293B]">
                                        "{req.description}"
                                    </p>

                                    {/* Location & Time */}
                                    <div className="space-y-1.5 text-xs text-[#5F6D66] dark:text-[#94A3B8]">
                                        <div className="flex items-center gap-2">
                                            <Navigation className="w-3.5 h-3.5 text-[#E06236] shrink-0" />
                                            <span className="font-semibold text-[#14231C] dark:text-[#F8FAFC]">
                                                {req.distance}
                                            </span>
                                            <span className="truncate">• {req.location}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Clock className="w-3.5 h-3.5 text-[#7A857F] shrink-0" />
                                            <span>
                                                Requested: <strong>{req.date}</strong> at <strong>{req.time}</strong>
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <PhoneCall className="w-3.5 h-3.5 text-[#7A857F] shrink-0" />
                                            <span>Customer: {req.customer}</span>
                                        </div>
                                    </div>

                                    {/* Commission Transparency Box */}
                                    <div className="flex justify-between items-center text-[11px] pt-2 border-t border-[#E7E5DE] dark:border-[#1E293B] text-[#68736D] dark:text-[#94A3B8] tabular-nums">
                                        <span>Fee: ₹{commission} (10%)</span>
                                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                            You Earn: ₹{netEarnings}
                                        </span>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex items-center gap-2 pt-4 mt-4 border-t border-[#E7E5DE] dark:border-[#1E293B]">
                                    <button
                                        type="button"
                                        onClick={() => handleAccept(req.id)}
                                        disabled={!isKycVerified}
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-semibold text-xs transition-all shadow-xs ${
                                            isKycVerified
                                                ? "bg-[#E06236] hover:bg-[#CA5329] text-white"
                                                : "bg-[#EFECE4] dark:bg-[#1C273A] text-[#7A857F] dark:text-[#6E8579] cursor-not-allowed"
                                        }`}
                                    >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>Accept Booking</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setDecliningId(req.id)}
                                        className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
                                    >
                                        Decline
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Decline Reason Confirmation Modal */}
            {decliningId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D14]/70 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                Pass Service Request?
                            </h3>
                            <button
                                type="button"
                                onClick={() => setDecliningId(null)}
                                className="text-[#68736D] dark:text-[#94A3B8] hover:text-[#14231C] dark:hover:text-[#F8FAFC]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#5F6D66] dark:text-[#94A3B8]">
                            Passing this request will immediately route it to the next certified technician in
                            Dinhata. Please indicate reason:
                        </p>

                        <div className="space-y-2">
                            {[
                                "Busy with ongoing customer job",
                                "Outside my preferred travel radius",
                                "Special tools or high ladder required",
                                "Emergency timing not suitable",
                            ].map((reason) => (
                                <button
                                    key={reason}
                                    type="button"
                                    onClick={() => setDeclineReason(reason)}
                                    className={`w-full text-left p-2.5 rounded-xl text-xs border transition-all ${
                                        declineReason === reason
                                            ? "border-[#E06236] bg-[#FDF1EC] dark:bg-[#D4AF37]/15 font-semibold text-[#14231C] dark:text-[#F8FAFC]"
                                            : "border-[#E7E5DE] dark:border-[#1E293B] text-[#5F6D66] dark:text-[#94A3B8]"
                                    }`}
                                >
                                    {reason}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-3 pt-3">
                            <button
                                type="button"
                                onClick={handleDeclineConfirm}
                                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs"
                            >
                                Confirm Pass
                            </button>
                            <button
                                type="button"
                                onClick={() => setDecliningId(null)}
                                className="flex-1 py-2.5 rounded-xl bg-[#F4F3EF] dark:bg-[#1C273A] text-[#45524B] dark:text-[#CBD5E1] font-semibold text-xs"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Manpower Crew Offers Section */}
            <div className="pt-4 border-t border-[#E7E5DE] dark:border-[#1E293B] space-y-4">
                <div>
                    <h3 className="text-base font-bold tracking-tight text-[#14231C] dark:text-[#F8FAFC]">
                        Manpower Crew Assignment Offers ({manpowerOffers.length})
                    </h3>
                    <p className="text-xs text-[#68736D] dark:text-[#94A3B8]">
                        Group labour and commercial site offers dispatched by NEXORA Operations
                    </p>
                </div>

                {manpowerOffers.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] text-xs text-[#68736D] dark:text-[#94A3B8] text-center">
                        No manpower crew offers pending right now.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {manpowerOffers.map((offer) => (
                            <div
                                key={offer.offerId}
                                className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-3"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-[#E06236] tracking-tight">
                                        {offer.requirementId} • {offer.offerId}
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FDF1EC] dark:bg-[#D4AF37]/15 text-[#D6582D] dark:text-[#E2B94B]">
                                        {offer.status}
                                    </span>
                                </div>
                                <div>
                                    <h4 className="text-sm font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                        {offer.workTitle} ({offer.category})
                                    </h4>
                                    {offer.description && (
                                        <p className="text-xs text-[#5F6D66] dark:text-[#CBD5E1] mt-1">
                                            {offer.description}
                                        </p>
                                    )}
                                </div>
                                <div className="text-xs text-[#5F6D66] dark:text-[#94A3B8] space-y-1">
                                    <div>Location: {offer.workLocation}</div>
                                    <div>
                                        Schedule: {offer.startDate} ({offer.durationDays}d) • {offer.workingHours}
                                    </div>
                                    <div className="font-semibold text-[#D6582D] dark:text-[#E2B94B] tabular-nums">
                                        Offered Daily Wage: ₹{offer.offeredDailyWage}/day
                                    </div>
                                </div>
                                {offer.status === "PENDING" && (
                                    <div className="flex items-center gap-2 pt-2">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    await respondToManpowerOffer(offer.offerId, "accept");
                                                    showToast(`Accepted manpower offer ${offer.offerId}!`);
                                                    await loadRequests();
                                                } catch (e) {
                                                    showToast(e instanceof Error ? e.message : "Accept failed");
                                                }
                                            }}
                                            className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs"
                                        >
                                            Accept Offer
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    await respondToManpowerOffer(offer.offerId, "decline", "Unavailable on requested dates");
                                                    showToast(`Declined offer ${offer.offerId}.`);
                                                    await loadRequests();
                                                } catch (e) {
                                                    showToast(e instanceof Error ? e.message : "Decline failed");
                                                }
                                            }}
                                            className="flex-1 py-2 rounded-xl border border-rose-500/40 text-rose-600 font-semibold text-xs hover:bg-rose-500/10"
                                        >
                                            Decline
                                        </button>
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
