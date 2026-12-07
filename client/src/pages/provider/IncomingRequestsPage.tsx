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
    const [detailReq, setDetailReq] = useState<IncomingRequestItem | null>(null);
    const [busyOfferId, setBusyOfferId] = useState<string | null>(null);
    const [requestErrors, setRequestErrors] = useState<Record<string, string>>({});
    const [nowMs, setNowMs] = useState(Date.now());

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
        if (!isKycVerified) {
            showToast("Cannot accept customer jobs: Your KYC verification is pending review.");
            return;
        }
        if (busyOfferId === offerId) return;

        setBusyOfferId(offerId);
        setRequestErrors((prev) => {
            if (!prev[offerId]) return prev;
            const next = { ...prev };
            delete next[offerId];
            return next;
        });

        try {
            const res = await respondToRequest(offerId, "accept");
            if (res.success) {
                showToast(res.message);
                await refreshData();
                await loadRequests();
            } else {
                const msg = res.message || "Unable to accept booking.";
                setRequestErrors((prev) => ({ ...prev, [offerId]: msg }));
                showToast(msg);
            }
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Unable to accept booking due to a schedule or server conflict.";
            setRequestErrors((prev) => ({ ...prev, [offerId]: msg }));
            showToast(msg);
            await loadRequests();
        } finally {
            setBusyOfferId(null);
        }
    };

    const handleDeclineConfirm = async () => {
        if (!decliningId || busyOfferId === decliningId) return;
        setBusyOfferId(decliningId);
        try {
            const res = await respondToRequest(decliningId, "reject", declineReason);
            showToast(res.message);
            setDecliningId(null);
            setDeclineReason("");
            await loadRequests();
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : "Failed to decline request.";
            showToast(msg);
        } finally {
            setBusyOfferId(null);
        }
    };

    return (
        <div className="space-y-5 w-full">
            {/* Page Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Incoming Service Requests
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Real-time match queue dispatched by NEXORA geo-routing for Dinhata & Cooch Behar
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8]">Queue Status:</span>
                    <span
                        className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                            isOnline
                                ? "bg-[#E6F4EC] dark:bg-emerald-500/20 text-[#177A4D] dark:text-emerald-400 border border-[#CBE7D6] dark:border-emerald-500/30"
                                : "bg-[#F2EFE9] dark:bg-[#1C273A] text-[#6B675E] dark:text-[#CBD5E1]"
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
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B]">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 flex items-center justify-center text-[#9E7F46]">
                        <Zap className="w-8 h-8" />
                    </div>
                    <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No Pending Requests in Your Radius
                    </h3>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] max-w-md mx-auto mt-1">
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
                                className={`flex flex-col justify-between rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] border-l-[3px] ${
                                    req.urgency === "EMERGENCY"
                                        ? "border-l-[#F43F5E] dark:border-l-[#FB7185]"
                                        : req.urgency === "SAME_DAY"
                                        ? "border-l-[#D97706] dark:border-l-[#E2B94B]"
                                        : "border-l-[#10B981] dark:border-l-[#34D399]"
                                } p-5 shadow-[0_2px_10px_-3px_rgba(28,27,24,0.06)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] hover:border-[#B89A56]/60 transition-all`}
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
                                            <span className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {req.budget}
                                            </span>
                                            <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                                Net: ₹{netEarnings}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Service Title & Category */}
                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold text-[#9E7F46] dark:text-[#E2B94B] uppercase tracking-wider">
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
                                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC] line-clamp-2">
                                            {req.service}
                                        </h3>
                                    </div>

                                    {/* Description */}
                                    <p className="text-xs text-[#6B675E] dark:text-[#CBD5E1] bg-[#FAF8F4] dark:bg-[#0B111A] p-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B]">
                                        "{req.description}"
                                    </p>

                                    {/* Location & Time */}
                                    <div className="space-y-1.5 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        <div className="flex items-center gap-2">
                                            <Navigation className="w-3.5 h-3.5 text-[#9E7F46] shrink-0" />
                                            <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {req.distance}
                                            </span>
                                            <span className="truncate">• {req.location}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Clock className="w-3.5 h-3.5 text-[#8C877E] shrink-0" />
                                            <span>
                                                Requested: <strong>{req.date}</strong> at <strong>{req.time}</strong>
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <PhoneCall className="w-3.5 h-3.5 text-[#8C877E] shrink-0" />
                                            <span>Customer: {req.customer}</span>
                                        </div>
                                    </div>

                                    {/* Commission Transparency Box */}
                                    <div className="flex justify-between items-center text-[11px] pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] tabular-nums">
                                        <span>Fee: ₹{commission} (10%)</span>
                                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                            You Earn: ₹{netEarnings}
                                        </span>
                                    </div>

                                    {(req.scheduleConflict || requestErrors[req.id]) && (
                                        <div
                                            role="alert"
                                            className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-[11px] flex items-start gap-2"
                                        >
                                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                                            <span>
                                                {requestErrors[req.id] || req.scheduleConflict?.message}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                <div className="flex items-center gap-2 pt-4 mt-4 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                    <button
                                        type="button"
                                        onClick={() => handleAccept(req.id)}
                                        disabled={
                                            !isKycVerified ||
                                            busyOfferId === req.id ||
                                            Boolean(req.scheduleConflict)
                                        }
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-semibold text-xs transition-all shadow-xs ${
                                            isKycVerified &&
                                            busyOfferId !== req.id &&
                                            !req.scheduleConflict
                                                ? "bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A]"
                                                : "bg-[#F2EFE9] dark:bg-[#1C273A] text-[#8C877E] dark:text-[#6E8579] cursor-not-allowed"
                                        }`}
                                    >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>
                                            {busyOfferId === req.id
                                                ? "Accepting..."
                                                : req.scheduleConflict
                                                ? "Slot Conflict"
                                                : "Accept Booking"}
                                        </span>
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

            {/* Offer Details Modal */}
            {detailReq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18] dark:bg-[#D4AF37]/70 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <span className="font-mono text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B]">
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D14]/70 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Pass Service Request?
                            </h3>
                            <button
                                type="button"
                                onClick={() => setDecliningId(null)}
                                className="text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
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
                                            ? "border-[#B89A56] bg-[#FAF1DA] dark:bg-[#D4AF37]/15 font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                                            : "border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8]"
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
                                className="flex-1 py-2.5 rounded-xl bg-[#F2EFE9] dark:bg-[#1C273A] text-[#6B675E] dark:text-[#CBD5E1] font-semibold text-xs"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Manpower Crew Offers Section */}
            <div className="pt-4 border-t border-[#EAE6DC] dark:border-[#1E293B] space-y-4">
                <div>
                    <h3 className="text-base font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Manpower Crew Assignment Offers ({manpowerOffers.length})
                    </h3>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Group labour and commercial site offers dispatched by NEXORA Operations
                    </p>
                </div>

                {manpowerOffers.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#6B675E] dark:text-[#94A3B8] text-center">
                        No manpower crew offers pending right now.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {manpowerOffers.map((offer) => (
                            <div
                                key={offer.offerId}
                                className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-3"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-[#9E7F46] tracking-tight">
                                        {offer.requirementId} • {offer.offerId}
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B]">
                                        {offer.status}
                                    </span>
                                </div>
                                <div>
                                    <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {offer.workTitle} ({offer.category})
                                    </h4>
                                    {offer.description && (
                                        <p className="text-xs text-[#6B675E] dark:text-[#CBD5E1] mt-1">
                                            {offer.description}
                                        </p>
                                    )}
                                </div>
                                <div className="text-xs text-[#6B675E] dark:text-[#94A3B8] space-y-1">
                                    <div>Location: {offer.workLocation}</div>
                                    <div>
                                        Schedule: {offer.startDate} ({offer.durationDays}d) • {offer.workingHours}
                                    </div>
                                    <div className="font-semibold text-[#9E7F46] dark:text-[#E2B94B] tabular-nums">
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
