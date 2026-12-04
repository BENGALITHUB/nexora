import React, { useState, useEffect } from "react";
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
    const [detailReq, setDetailReq] = useState<IncomingRequestItem | null>(null);
    const [nowMs, setNowMs] = useState(Date.now());
    const [actionError, setActionError] = useState<string | null>(null);

    const loadRequests = async () => {
        try {
            const [data, offers] = await Promise.all([
                getIncomingRequests().catch(() => []),
                fetchProviderManpowerOffers().catch(() => []),
            ]);
            setRequests(data);
            setManpowerOffers(offers);
        } finally {
        }
    };

    useEffect(() => {
        loadRequests();
        const pollId = setInterval(loadRequests, 5000);
        const tickId = setInterval(() => setNowMs(Date.now()), 1000);
        return () => {
            clearInterval(pollId);
            clearInterval(tickId);
        };
    }, []);

    const isKycVerified = profile.providerProfile.kycStatus === "verified";
    const isOnline = profile.providerProfile.isAvailable;

    const handleAccept = async (offerId: string) => {
        setActionError(null);
        if (!isKycVerified) {
            showToast("Cannot accept customer jobs: Your KYC verification is pending review.");
            return;
        }

        try {
            const res = await respondToRequest(offerId, "accept");
            showToast(res.message);
            await refreshData();
            await loadRequests();
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : "Could not accept service offer.";
            setActionError(msg);
            showToast(msg);
        }
    };

    const handleDeclineConfirm = async () => {
        if (!decliningId) return;
        setActionError(null);
        try {
            const res = await respondToRequest(decliningId, "reject", declineReason);
            showToast(res.message);
            setDecliningId(null);
            setDeclineReason("");
            await refreshData();
            await loadRequests();
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : "Could not decline service offer.";
            setActionError(msg);
            showToast(msg);
        }
    };

    return (
        <div className="space-y-6">
            {actionError && (
                <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                    {actionError}
                </div>
            )}
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Incoming Service Requests
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Real-time match queue dispatched by NEXORA geo-routing for Dinhata & Cooch Behar
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-[#83918D]">Queue Status:</span>
                    <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                            isOnline
                                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : "bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                        }`}
                    >
                        {isOnline ? "Receiving Jobs" : "Dispatch Paused"}
                    </span>
                </div>
            </div>

            {/* Offline or KYC Warning if applicable */}
            {!isOnline && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                    <div>
                        <strong>Your Dispatch Status is Offline.</strong> Toggle your Master Availability switch in
                        the top header to go ONLINE and receive new customer dispatches.
                    </div>
                </div>
            )}

            {!isKycVerified && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs flex items-center justify-between gap-3">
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
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs shrink-0 hover:bg-rose-700"
                    >
                        Complete KYC
                    </a>
                </div>
            )}

            {/* Requests List */}
            {requests.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#C6A56B]/10 flex items-center justify-center text-[#C6A56B]">
                        <Zap className="w-8 h-8" />
                    </div>
                    <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        No Pending Requests in Your Radius
                    </h3>
                    <p className="text-xs text-[#83918D] max-w-md mx-auto mt-1">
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
                                className="flex flex-col justify-between rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm hover:border-[#C6A56B] transition-all"
                            >
                                <div className="space-y-3">
                                    {/* Header: Urgency & Budget */}
                                    <div className="flex items-center justify-between">
                                        <span
                                            className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                                                req.urgency === "EMERGENCY"
                                                    ? "bg-rose-500 text-white animate-pulse"
                                                    : req.urgency === "SAME_DAY"
                                                    ? "bg-amber-500 text-[#0A1420]"
                                                    : "bg-blue-600 text-white"
                                            }`}
                                        >
                                            {req.urgency}
                                        </span>
                                        <div className="text-right">
                                            <span className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                                                {req.budget}
                                            </span>
                                            <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                                                Net: ₹{netEarnings}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Service Title & Category */}
                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold text-[#C6A56B] uppercase tracking-wider">
                                                {req.category} · {req.id}
                                            </span>
                                            <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                                {(() => {
                                                    const rem = Math.max(
                                                        0,
                                                        Math.floor(
                                                            (new Date(req.expiresAt).getTime() - nowMs) / 1000
                                                        )
                                                    );
                                                    const m = Math.floor(rem / 60);
                                                    const s = rem % 60;
                                                    return rem > 0
                                                        ? `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} left`
                                                        : "Expired";
                                                })()}
                                            </span>
                                        </div>
                                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1] line-clamp-2">
                                            {req.service}
                                        </h3>
                                    </div>

                                    {/* Description */}
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] bg-[#F8F6F1] dark:bg-[#0A1420] p-3 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                                        "{req.description}"
                                    </p>

                                    {/* Location & Time */}
                                    <div className="space-y-1.5 text-xs text-[#576561] dark:text-[#83918D]">
                                        <div className="flex items-center gap-2">
                                            <Navigation className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                            <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                {req.distance}
                                            </span>
                                            <span className="truncate">• {req.location}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Clock className="w-3.5 h-3.5 text-[#83918D] shrink-0" />
                                            <span>
                                                Requested: <strong>{req.date}</strong> at <strong>{req.time}</strong>
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <PhoneCall className="w-3.5 h-3.5 text-[#83918D] shrink-0" />
                                            <span>Customer: {req.customer}</span>
                                        </div>
                                    </div>

                                    {/* Commission Transparency Box */}
                                    <div className="flex justify-between items-center text-[11px] pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F] text-[#83918D]">
                                        <span>Fee: ₹{commission} (10%)</span>
                                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                            You Earn: ₹{netEarnings}
                                        </span>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex items-center gap-2 pt-4 mt-4 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                    <button
                                        type="button"
                                        onClick={() => handleAccept(req.id)}
                                        disabled={!isKycVerified}
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm ${
                                            isKycVerified
                                                ? "bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420]"
                                                : "bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed"
                                        }`}
                                    >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>Accept Booking</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setDetailReq(req)}
                                        className="px-3 py-2.5 rounded-xl text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43] transition-colors"
                                    >
                                        View Details
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setDecliningId(req.id)}
                                        className="px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
                                    >
                                        Decline
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Offer Details Modal */}
            {detailReq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                    {detailReq.id}
                                </span>
                                <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {detailReq.service}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailReq(null)}
                                className="text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="space-y-2 text-xs text-[#576561] dark:text-[#B3C1BD]">
                            <p><strong>Category:</strong> {detailReq.category}</p>
                            <p><strong>Customer:</strong> {detailReq.customer}</p>
                            <p><strong>Location:</strong> {detailReq.location} ({detailReq.distance})</p>
                            <p><strong>Scheduled:</strong> {detailReq.date} at {detailReq.time}</p>
                            <p><strong>Budget:</strong> {detailReq.budget}</p>
                            <p><strong>Description:</strong> {detailReq.description}</p>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setDetailReq(null)}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#101F30] text-white"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Decline Reason Confirmation Modal */}
            {decliningId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/70 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Pass Service Request?
                            </h3>
                            <button
                                type="button"
                                onClick={() => setDecliningId(null)}
                                className="text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#576561] dark:text-[#83918D]">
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
                                    className={`w-full text-left p-2.5 rounded-lg text-xs border transition-all ${
                                        declineReason === reason
                                            ? "border-[#C6A56B] bg-[#C6A56B]/10 font-bold text-[#101F30] dark:text-[#F8F6F1]"
                                            : "border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#83918D]"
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
                                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
                            >
                                Confirm Pass
                            </button>
                            <button
                                type="button"
                                onClick={() => setDecliningId(null)}
                                className="flex-1 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Manpower Crew Offers Section */}
            <div className="pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                <div>
                    <h3 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Manpower Crew Assignment Offers ({manpowerOffers.length})
                    </h3>
                    <p className="text-xs text-[#83918D]">
                        Group labour and commercial site offers dispatched by NEXORA Operations
                    </p>
                </div>

                {manpowerOffers.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#83918D] text-center">
                        No manpower crew offers pending right now.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {manpowerOffers.map((offer) => (
                            <div
                                key={offer.offerId}
                                className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-3"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                        {offer.requirementId} • {offer.offerId}
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797]">
                                        {offer.status}
                                    </span>
                                </div>
                                <div>
                                    <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {offer.workTitle} ({offer.category})
                                    </h4>
                                    {offer.description && (
                                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                            {offer.description}
                                        </p>
                                    )}
                                </div>
                                <div className="text-xs text-[#576561] dark:text-[#83918D] space-y-1">
                                    <div>Location: {offer.workLocation}</div>
                                    <div>
                                        Schedule: {offer.startDate} ({offer.durationDays}d) • {offer.workingHours}
                                    </div>
                                    <div className="font-bold text-[#9E7F46] dark:text-[#E0C797]">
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
                                            className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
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
                                            className="flex-1 py-2 rounded-xl border border-rose-500/40 text-rose-600 font-bold text-xs hover:bg-rose-500/10"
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
