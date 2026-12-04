import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    AlertTriangle,
    CheckCircle2,
    ExternalLink,
    Loader2,
    MapPin,
    Navigation,
    Radar,
    UserCheck,
    X,
} from "lucide-react";
import { env } from "../../config/environment";
import { getGoogleMaps, loadGoogleMapsApi } from "../../utils/googleMapsLoader";
import type {
    DispatchFeedItem,
    EligibleProviderCandidate,
    MatchingSettings,
    RoundCounts,
} from "../../features/admin/matchingApi";

export type MarkerVisualState =
    | "eligible"
    | "offer_sent"
    | "accepted"
    | "declined"
    | "unavailable";

interface AdminMatchingMapProps {
    requests: DispatchFeedItem[];
    selectedOfferId: string;
    onSelectOfferId: (offerId: string) => void;
    candidates: EligibleProviderCandidate[];
    roundCounts: RoundCounts | null;
    missingCoordinates: boolean;
    loadingCandidates: boolean;
    settings: MatchingSettings;
    onScanSelected: () => void;
    scanning: boolean;
    onManualAction: (offerId: string, providerId: string, mode: "OFFER" | "ASSIGN") => void;
    busyOfferId: string | null;
}

const STATE_META: Record<
    MarkerVisualState,
    { label: string; color: string; badgeClass: string }
> = {
    eligible: {
        label: "Eligible",
        color: "#16A34A",
        badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    },
    offer_sent: {
        label: "Offer Sent",
        color: "#D97706",
        badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
    },
    accepted: {
        label: "Accepted",
        color: "#2563EB",
        badgeClass: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
    },
    declined: {
        label: "Declined",
        color: "#DC2626",
        badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-400",
    },
    unavailable: {
        label: "Unavailable",
        color: "#64748B",
        badgeClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
    },
};

function resolveProviderVisualState(
    cand: EligibleProviderCandidate,
    selectedFeed?: DispatchFeedItem
): { state: MarkerVisualState; offerStatus?: string } {
    const notified = selectedFeed?.providersNotified?.find(
        (p) => p.providerId === cand.id
    );
    if (notified) {
        if (notified.status === "ACCEPTED") {
            return { state: "accepted", offerStatus: "ACCEPTED" };
        }
        if (notified.status === "PENDING") {
            return { state: "offer_sent", offerStatus: "PENDING" };
        }
        if (notified.status === "DECLINED" || notified.status === "EXPIRED") {
            return { state: "declined", offerStatus: notified.status };
        }
    }
    if (!cand.isAvailable || cand.hasConflict || !cand.withinWorkingHours || !cand.categoryMatch) {
        return { state: "unavailable", offerStatus: notified?.status };
    }
    return { state: "eligible", offerStatus: notified?.status };
}

export const AdminMatchingMap: React.FC<AdminMatchingMapProps> = ({
    requests,
    selectedOfferId,
    onSelectOfferId,
    candidates,
    roundCounts,
    missingCoordinates,
    loadingCandidates,
    settings,
    onScanSelected,
    scanning,
    onManualAction,
    busyOfferId,
}) => {
    const navigate = useNavigate();
    const apiKey = env.VITE_GOOGLE_MAPS_API_KEY?.trim() || "";
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<any>(null);
    const customerMarkerRef = useRef<any>(null);
    const providerMarkersRef = useRef<any[]>([]);
    const roundCirclesRef = useRef<any[]>([]);
    const providerRadiusCircleRef = useRef<any>(null);

    const [mapsStatus, setMapsStatus] = useState<"loading" | "ready" | "error">(
        apiKey ? "loading" : "error"
    );
    const [mapsError, setMapsError] = useState<string | null>(
        apiKey
            ? null
            : "Google Maps API key (VITE_GOOGLE_MAPS_API_KEY) is not configured."
    );
    const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);

    const selectedRequest = useMemo(
        () => requests.find((r) => r.offerId === selectedOfferId) || requests[0] || null,
        [requests, selectedOfferId]
    );

    const selectedCandidate = useMemo(
        () => candidates.find((c) => c.id === selectedProviderId) || null,
        [candidates, selectedProviderId]
    );

    useEffect(() => {
        setSelectedProviderId(null);
    }, [selectedOfferId]);

    useEffect(() => {
        if (!apiKey) return;
        let cancelled = false;

        async function initMap() {
            try {
                await loadGoogleMapsApi(apiKey);
                if (cancelled || !mapContainerRef.current) return;
                const gmaps = getGoogleMaps();
                if (!gmaps) throw new Error("Google Maps failed to initialize.");
                const mapsLib = gmaps.importLibrary
                    ? await gmaps.importLibrary("maps")
                    : gmaps;
                if (cancelled || !mapContainerRef.current) return;

                if (!mapInstanceRef.current) {
                    mapInstanceRef.current = new mapsLib.Map(mapContainerRef.current, {
                        center: { lat: 22.5726, lng: 88.3639 },
                        zoom: 12,
                        mapTypeControl: false,
                        streetViewControl: false,
                        fullscreenControl: true,
                    });
                }
                setMapsStatus("ready");
                setMapsError(null);
            } catch (err: any) {
                if (!cancelled) {
                    setMapsStatus("error");
                    setMapsError(err?.message || "Unable to load Google Maps.");
                }
            }
        }

        void initMap();
        return () => {
            cancelled = true;
        };
    }, [apiKey]);

    // Sync customer marker, 3 geographic round circles, and provider markers
    useEffect(() => {
        if (mapsStatus !== "ready") return;
        const map = mapInstanceRef.current;
        const gmaps = getGoogleMaps();
        if (!map || !gmaps) return;

        // Clear existing overlays
        if (customerMarkerRef.current) {
            customerMarkerRef.current.setMap(null);
            customerMarkerRef.current = null;
        }
        providerMarkersRef.current.forEach((m) => m.setMap(null));
        providerMarkersRef.current = [];
        roundCirclesRef.current.forEach((c) => c.setMap(null));
        roundCirclesRef.current = [];
        if (providerRadiusCircleRef.current) {
            providerRadiusCircleRef.current.setMap(null);
            providerRadiusCircleRef.current = null;
        }

        const hasReqCoords =
            selectedRequest &&
            typeof selectedRequest.latitude === "number" &&
            typeof selectedRequest.longitude === "number" &&
            !(selectedRequest.latitude === 0 && selectedRequest.longitude === 0);

        if (!hasReqCoords) return;

        const center = {
            lat: selectedRequest.latitude as number,
            lng: selectedRequest.longitude as number,
        };
        map.panTo(center);
        map.setZoom(12);

        // Customer Service Request pin
        customerMarkerRef.current = new gmaps.Marker({
            map,
            position: center,
            title: `${selectedRequest.offerId} — ${selectedRequest.serviceName}`,
            zIndex: 50,
            icon: gmaps.SymbolPath
                ? {
                      path: gmaps.SymbolPath.CIRCLE,
                      scale: 10,
                      fillColor: "#101F30",
                      fillOpacity: 1,
                      strokeColor: "#C6A56B",
                      strokeWeight: 3,
                  }
                : undefined,
        });

        // 3 Concentric Geographic Radius Circles (meters)
        if (gmaps.Circle) {
            const activeRound = selectedRequest.currentRound || 1;
            const bands = [
                { round: 1, km: settings.round1Km, color: "#16A34A" },
                { round: 2, km: settings.round2Km, color: "#D97706" },
                { round: 3, km: settings.round3Km, color: "#C6A56B" },
            ];
            for (const band of bands) {
                const isCurrent = activeRound === band.round;
                const circle = new gmaps.Circle({
                    map,
                    center,
                    radius: band.km * 1000,
                    strokeColor: band.color,
                    strokeOpacity: isCurrent ? 0.95 : 0.45,
                    strokeWeight: isCurrent ? 2.5 : 1.5,
                    fillColor: band.color,
                    fillOpacity: isCurrent ? 0.09 : 0.02,
                    clickable: false,
                });
                roundCirclesRef.current.push(circle);
            }
        }

        // Provider markers from Phase 3 API
        for (const cand of candidates) {
            if (
                typeof cand.latitude !== "number" ||
                typeof cand.longitude !== "number" ||
                (cand.latitude === 0 && cand.longitude === 0)
            ) {
                continue;
            }
            const { state } = resolveProviderVisualState(cand, selectedRequest);
            const meta = STATE_META[state];
            const isSelected = cand.id === selectedProviderId;

            const marker = new gmaps.Marker({
                map,
                position: { lat: cand.latitude, lng: cand.longitude },
                title: `${cand.name} (${cand.distanceKm ?? "?"} km) — ${meta.label}`,
                zIndex: isSelected ? 40 : 20,
                icon: gmaps.SymbolPath
                    ? {
                          path: gmaps.SymbolPath.CIRCLE,
                          scale: isSelected ? 10 : 8,
                          fillColor: meta.color,
                          fillOpacity: 0.95,
                          strokeColor: isSelected ? "#101F30" : "#FFFFFF",
                          strokeWeight: isSelected ? 3 : 2,
                      }
                    : undefined,
            });
            marker.addListener("click", () => {
                setSelectedProviderId(cand.id);
            });
            providerMarkersRef.current.push(marker);
        }

        // Highlight selected provider's coverage radius
        if (
            selectedCandidate &&
            typeof selectedCandidate.latitude === "number" &&
            typeof selectedCandidate.longitude === "number" &&
            typeof selectedCandidate.travelRadiusKm === "number" &&
            selectedCandidate.travelRadiusKm > 0 &&
            gmaps.Circle
        ) {
            providerRadiusCircleRef.current = new gmaps.Circle({
                map,
                center: {
                    lat: selectedCandidate.latitude,
                    lng: selectedCandidate.longitude,
                },
                radius: selectedCandidate.travelRadiusKm * 1000,
                strokeColor: "#2563EB",
                strokeOpacity: 0.75,
                strokeWeight: 1.5,
                fillColor: "#2563EB",
                fillOpacity: 0.06,
                clickable: false,
            });
        }
    }, [
        mapsStatus,
        selectedRequest,
        candidates,
        settings.round1Km,
        settings.round2Km,
        settings.round3Km,
        selectedProviderId,
        selectedCandidate,
    ]);

    const selectedProviderMeta = selectedCandidate
        ? resolveProviderVisualState(selectedCandidate, selectedRequest || undefined)
        : null;

    return (
        <div className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4">
            {/* Header & Service Request Selector */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                <div>
                    <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-[#C6A56B]" />
                        Geospatial Provider Matching Map
                    </h2>
                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Inspect customer service location, concentric {settings.round1Km}/{settings.round2Km}/{settings.round3Km} km bands, and eligible providers
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        aria-label="Select service request for matching map"
                        value={selectedRequest?.offerId || ""}
                        onChange={(e) => onSelectOfferId(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] min-w-[240px]"
                    >
                        {requests.length === 0 ? (
                            <option value="">No matchable requests</option>
                        ) : (
                            requests.map((r) => (
                                <option key={r.offerId} value={r.offerId}>
                                    {r.offerId} · {r.category} · {r.dispatchStatus}
                                </option>
                            ))
                        )}
                    </select>
                    <button
                        type="button"
                        onClick={onScanSelected}
                        disabled={scanning || !selectedRequest}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] dark:bg-[#C6A56B] dark:text-[#101F30] text-white text-xs font-bold disabled:opacity-50"
                    >
                        {scanning || loadingCandidates ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <Radar className="w-3.5 h-3.5" />
                        )}
                        <span>Scan Selected Request</span>
                    </button>
                </div>
            </div>

            {/* Selected Request Summary Bar */}
            {selectedRequest && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs">
                    <div>
                        <span className="text-[10px] uppercase font-bold text-[#83918D] block">
                            Request
                        </span>
                        <span className="font-mono font-bold text-[#9E7F46] dark:text-[#E0C797]">
                            {selectedRequest.offerId}
                        </span>
                    </div>
                    <div>
                        <span className="text-[10px] uppercase font-bold text-[#83918D] block">
                            Category
                        </span>
                        <span className="font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                            {selectedRequest.category}
                        </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                        <span className="text-[10px] uppercase font-bold text-[#83918D] block">
                            Customer Location
                        </span>
                        <span className="font-medium text-[#101F30] dark:text-[#F8F6F1] truncate block">
                            {selectedRequest.address}
                        </span>
                    </div>
                    <div>
                        <span className="text-[10px] uppercase font-bold text-[#83918D] block">
                            Schedule
                        </span>
                        <span className="font-medium text-[#101F30] dark:text-[#F8F6F1]">
                            {selectedRequest.requestedDate} · {selectedRequest.preferredTime}
                        </span>
                    </div>
                    <div>
                        <span className="text-[10px] uppercase font-bold text-[#83918D] block">
                            Round / Status
                        </span>
                        <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            R{selectedRequest.currentRound} · {selectedRequest.dispatchStatus}
                        </span>
                    </div>
                </div>
            )}

            {(mapsError || missingCoordinates || selectedRequest?.missingCoordinates) && (
                <div
                    role="alert"
                    className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2"
                >
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>
                        {mapsError ||
                            "This service request does not have valid GPS coordinates saved. Distance bands cannot be plotted until coordinates are updated."}
                    </span>
                </div>
            )}

            {/* Map + Matching Details Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-2.5">
                    <div className="relative rounded-xl overflow-hidden border border-[#E9E5DD] dark:border-[#1E344F] bg-[#F8F6F1] dark:bg-[#0A1420] h-80 sm:h-96">
                        <div ref={mapContainerRef} className="w-full h-full" />
                        {(mapsStatus === "loading" || loadingCandidates) && (
                            <div className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-white/90 dark:bg-[#101F30]/90 border border-[#E9E5DD] dark:border-[#1E344F] text-[11px] font-semibold text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-1.5 shadow-sm">
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6A56B]" />
                                <span>
                                    {mapsStatus === "loading"
                                        ? "Loading Google Map..."
                                        : "Refreshing providers..."}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Legend & Round Counts */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                        <div className="flex flex-wrap items-center gap-3">
                            {(Object.keys(STATE_META) as MarkerVisualState[]).map((key) => (
                                <span key={key} className="inline-flex items-center gap-1.5">
                                    <span
                                        className="w-2.5 h-2.5 rounded-full inline-block"
                                        style={{ backgroundColor: STATE_META[key].color }}
                                    />
                                    <span>{STATE_META[key].label}</span>
                                </span>
                            ))}
                        </div>
                        {roundCounts && (
                            <span className="font-mono font-semibold">
                                R1 ({settings.round1Km}km): {roundCounts.round1} · R2 ({settings.round2Km}km):{" "}
                                {roundCounts.round2} · R3 ({settings.round3Km}km): {roundCounts.round3}
                            </span>
                        )}
                    </div>
                </div>

                {/* Matching Details Panel */}
                <div className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex flex-col justify-between space-y-4">
                    {selectedCandidate && selectedProviderMeta ? (
                        <>
                            <div className="space-y-3">
                                <div className="flex items-start justify-between gap-2 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-2.5">
                                    <div>
                                        <span className="text-[10px] font-mono uppercase text-[#83918D] block">
                                            Provider #{selectedCandidate.id.slice(-6)}
                                        </span>
                                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {selectedCandidate.name}
                                        </h3>
                                        <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                            {selectedCandidate.category} · {selectedCandidate.area}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedProviderId(null)}
                                        className="p-1 rounded text-[#83918D] hover:text-[#101F30] dark:hover:text-white"
                                        aria-label="Close provider details"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${STATE_META[selectedProviderMeta.state].badgeClass}`}
                                    >
                                        {STATE_META[selectedProviderMeta.state].label}
                                    </span>
                                    {selectedCandidate.roundBand && (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797]">
                                            Round {selectedCandidate.roundBand}
                                        </span>
                                    )}
                                </div>

                                <dl className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="p-2 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <dt className="text-[10px] text-[#83918D]">Distance</dt>
                                        <dd className="font-mono font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {selectedCandidate.distanceKm !== null
                                                ? `${selectedCandidate.distanceKm} km`
                                                : "N/A"}
                                        </dd>
                                    </div>
                                    <div className="p-2 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <dt className="text-[10px] text-[#83918D]">Coverage Radius</dt>
                                        <dd className="font-mono font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {typeof selectedCandidate.travelRadiusKm === "number"
                                                ? `${selectedCandidate.travelRadiusKm} km`
                                                : "Default"}
                                        </dd>
                                    </div>
                                    <div className="p-2 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <dt className="text-[10px] text-[#83918D]">Skill Match</dt>
                                        <dd className="font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                            {selectedCandidate.skillScore > 0
                                                ? `${selectedCandidate.skillScore} matched`
                                                : selectedCandidate.categoryMatch
                                                ? "Category match"
                                                : "No match"}
                                        </dd>
                                    </div>
                                    <div className="p-2 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <dt className="text-[10px] text-[#83918D]">Workload</dt>
                                        <dd className="font-mono font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                            {selectedCandidate.activeWorkloadCount ?? 0} job(s)
                                        </dd>
                                    </div>
                                </dl>

                                <div className="p-2.5 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-[11px] space-y-1">
                                    <span className="font-bold text-[#83918D] uppercase text-[10px] block">
                                        Eligibility Reason
                                    </span>
                                    <span className="text-[#101F30] dark:text-[#F8F6F1] font-medium flex items-center gap-1.5">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                        {selectedCandidate.eligibilityReason || "Eligible for dispatch"}
                                    </span>
                                    {selectedProviderMeta.offerStatus && (
                                        <span className="block text-[#576561] dark:text-[#B3C1BD]">
                                            Dispatch Offer State: <strong>{selectedProviderMeta.offerStatus}</strong>
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                {selectedRequest &&
                                    selectedRequest.dispatchStatus !== "PROVIDER_ACCEPTED" &&
                                    selectedRequest.dispatchStatus !== "ASSIGNED" && (
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                disabled={
                                                    busyOfferId === selectedRequest.offerId ||
                                                    !selectedCandidate.isAvailable ||
                                                    selectedCandidate.hasConflict
                                                }
                                                onClick={() =>
                                                    onManualAction(
                                                        selectedRequest.offerId,
                                                        selectedCandidate.id,
                                                        "OFFER"
                                                    )
                                                }
                                                className="flex-1 px-3 py-2 rounded-lg bg-[#182C43] text-white text-xs font-semibold disabled:opacity-40"
                                            >
                                                Send Offer
                                            </button>
                                            <button
                                                type="button"
                                                disabled={
                                                    busyOfferId === selectedRequest.offerId ||
                                                    !selectedCandidate.isAvailable ||
                                                    selectedCandidate.hasConflict
                                                }
                                                onClick={() =>
                                                    onManualAction(
                                                        selectedRequest.offerId,
                                                        selectedCandidate.id,
                                                        "ASSIGN"
                                                    )
                                                }
                                                className="flex-1 px-3 py-2 rounded-lg bg-[#C6A56B] text-[#101F30] text-xs font-bold disabled:opacity-40"
                                            >
                                                Assign
                                            </button>
                                        </div>
                                    )}
                                <button
                                    type="button"
                                    onClick={() => navigate("/admin/providers")}
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B]"
                                >
                                    <UserCheck className="w-3.5 h-3.5 text-[#C6A56B]" />
                                    <span>View Provider Profile</span>
                                    <ExternalLink className="w-3 h-3" />
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-2">
                            <Navigation className="w-8 h-8 text-[#C6A56B]/70" />
                            <h3 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Select a Provider Marker
                            </h3>
                            <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD] max-w-[220px]">
                                {candidates.length > 0
                                    ? `Click any of the ${candidates.length} provider markers on the map to inspect distance, coverage radius, and dispatch actions.`
                                    : selectedRequest
                                    ? "No eligible providers found within the configured bands for this request."
                                    : "Select a service request above to load nearby verified providers."}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AdminMatchingMap;
