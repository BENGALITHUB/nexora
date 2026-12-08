import React, { useEffect, useState, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import { StatCard } from "../../components/admin/StatCard";
import AdminMatchingMap from "../../components/admin/AdminMatchingMap";
import {
    Radar,
    Radio,
    Sliders,
    RefreshCw,
    Pause,
    XCircle,
    Play,
    UserPlus,
    AlertTriangle,
    History,
    Search,
    X,
} from "lucide-react";
import {
    getMatchingOverview,
    updateMatchingSettings,
    scanProximity,
    startOrRetryDispatch,
    pauseDispatch,
    cancelDispatch,
    searchEligibleProviders,
    manualOfferOrAssign,
    type MatchingSettings,
    type MatchingEngineHealth,
    type DispatchFeedItem,
    type ProximityScanPreview,
    type EligibleProviderCandidate,
    type RoundCounts,
} from "../../features/admin/matchingApi";

const DEFAULT_SETTINGS: MatchingSettings = {
    batchSize: 3,
    responseTimeoutSeconds: 180,
    autoReassign: true,
    round1Km: 5,
    round2Km: 10,
    round3Km: 20,
};

function formatRemaining(expiresAt: string | null, nowMs: number, status: string, isPaused: boolean): string {
    if (status === "PROVIDER_ACCEPTED" || status === "ASSIGNED") return "Accepted";
    if (status === "NO_MATCH") return "No Match";
    if (status === "EXPIRED") return "Expired";
    if (status === "CANCELLED") return "Cancelled";
    if (isPaused) return "Paused";
    if (!expiresAt || status !== "OFFER_SENT") return "Standby";
    const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
    const m = Math.floor(diffSec / 60);
    const s = diffSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const MatchingPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [settings, setSettings] = useState<MatchingSettings>(DEFAULT_SETTINGS);
    const [engineHealth, setEngineHealth] = useState<MatchingEngineHealth | null>(null);
    const [feeds, setFeeds] = useState<DispatchFeedItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [savingSetting, setSavingSetting] = useState(false);

    const [isScanning, setIsScanning] = useState(false);
    const [scanResult, setScanResult] = useState<ProximityScanPreview | null>(null);
    const [nowMs, setNowMs] = useState(Date.now());
    const [busyOfferId, setBusyOfferId] = useState<string | null>(null);

    // Interactive Matching Map state
    const [mapOfferId, setMapOfferId] = useState<string>("");
    const [mapCandidates, setMapCandidates] = useState<EligibleProviderCandidate[]>([]);
    const [mapRoundCounts, setMapRoundCounts] = useState<RoundCounts | null>(null);
    const [mapMissingCoords, setMapMissingCoords] = useState(false);
    const [loadingMapCandidates, setLoadingMapCandidates] = useState(false);

    // Manual intervention / inspection modal
    const [selectedFeed, setSelectedFeed] = useState<DispatchFeedItem | null>(null);
    const [providerSearch, setProviderSearch] = useState("");
    const [selectedRoundFilter, setSelectedRoundFilter] = useState<1 | 2 | 3 | undefined>(undefined);
    const [candidateRoundCounts, setCandidateRoundCounts] = useState<RoundCounts | null>(null);
    const [candidatesMissingCoords, setCandidatesMissingCoords] = useState(false);
    const [eligibleCandidates, setEligibleCandidates] = useState<EligibleProviderCandidate[]>([]);
    const [loadingCandidates, setLoadingCandidates] = useState(false);

    const loadMapCandidates = useCallback(async (offerId: string, silent = false) => {
        if (!offerId) {
            setMapCandidates([]);
            setMapRoundCounts(null);
            setMapMissingCoords(false);
            return;
        }
        if (!silent) setLoadingMapCandidates(true);
        try {
            const res = await searchEligibleProviders(offerId, "", false);
            setMapCandidates(res.candidates);
            setMapRoundCounts(res.roundCounts || null);
            setMapMissingCoords(Boolean(res.missingCoordinates));
        } catch {
            if (!silent) {
                setMapCandidates([]);
                setMapRoundCounts(null);
            }
        } finally {
            if (!silent) setLoadingMapCandidates(false);
        }
    }, []);

    const loadOverview = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const data = await getMatchingOverview();
            setSettings(data.settings);
            setEngineHealth(data.engineHealth);
            setFeeds(data.feeds);
            setMapOfferId((prev) => {
                if (prev && data.feeds.some((f) => f.offerId === prev)) return prev;
                return data.feeds[0]?.offerId || "";
            });
            setLoadError(null);
        } catch (err: any) {
            if (!silent) {
                setLoadError(err?.message || "Failed to load matching engine state.");
            }
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (mapOfferId) {
            void loadMapCandidates(mapOfferId);
        }
    }, [mapOfferId, loadMapCandidates]);

    useEffect(() => {
        loadOverview();
        const pollId = setInterval(() => {
            void loadOverview(true);
            if (mapOfferId) {
                void loadMapCandidates(mapOfferId, true);
            }
        }, 5000);
        const tickId = setInterval(() => setNowMs(Date.now()), 1000);
        return () => {
            clearInterval(pollId);
            clearInterval(tickId);
        };
    }, [loadOverview, loadMapCandidates, mapOfferId]);

    const handleScanProximity = async () => {
        setIsScanning(true);
        try {
            const preview = await scanProximity();
            setScanResult(preview);
            if (mapOfferId) {
                await loadMapCandidates(mapOfferId);
            }
            showToast(
                `Proximity scan complete: ${preview.matchableCount} matchable request(s) evaluated.`,
                "success"
            );
        } catch (err: any) {
            showToast(err?.message || "Failed to run proximity scan.", "error");
        } finally {
            setIsScanning(false);
        }
    };

    const handleUpdateBatchSize = async (delta: number) => {
        const next = Math.max(1, Math.min(10, settings.batchSize + delta));
        if (next === settings.batchSize) return;
        setSavingSetting(true);
        try {
            const updated = await updateMatchingSettings({ batchSize: next });
            setSettings(updated);
            showToast(
                `Matching broadcast batch size updated to ${updated.batchSize} providers.`,
                "info"
            );
        } catch (err: any) {
            showToast(err?.message || "Failed to update batch size.", "error");
        } finally {
            setSavingSetting(false);
        }
    };

    const handleUpdateTimeout = async (deltaSeconds: number) => {
        const next = Math.max(30, Math.min(1800, settings.responseTimeoutSeconds + deltaSeconds));
        if (next === settings.responseTimeoutSeconds) return;
        setSavingSetting(true);
        try {
            const updated = await updateMatchingSettings({ responseTimeoutSeconds: next });
            setSettings(updated);
            showToast(
                `Acceptance timeout updated to ${updated.responseTimeoutSeconds} seconds.`,
                "info"
            );
        } catch (err: any) {
            showToast(err?.message || "Failed to update timeout.", "error");
        } finally {
            setSavingSetting(false);
        }
    };

    const handleToggleAutoReassign = async () => {
        setSavingSetting(true);
        try {
            const updated = await updateMatchingSettings({
                autoReassign: !settings.autoReassign,
            });
            setSettings(updated);
            showToast(
                `Auto-reassign on timeout is now ${updated.autoReassign ? "ENABLED" : "DISABLED"}.`,
                updated.autoReassign ? "success" : "info"
            );
        } catch (err: any) {
            showToast(err?.message || "Failed to toggle auto-reassign.", "error");
        } finally {
            setSavingSetting(false);
        }
    };

    const handleStartOrRetry = async (offerId: string, forceRetry = false) => {
        setBusyOfferId(offerId);
        try {
            await startOrRetryDispatch(offerId, { forceRetry });
            showToast(`Dispatch started for ${offerId}.`, "success");
            await loadOverview(true);
            if (scanResult) {
                const refreshed = await scanProximity().catch(() => null);
                if (refreshed) setScanResult(refreshed);
            }
        } catch (err: any) {
            showToast(err?.message || `Failed to start dispatch for ${offerId}.`, "error");
        } finally {
            setBusyOfferId(null);
        }
    };

    const handlePauseDispatch = async (offerId: string) => {
        setBusyOfferId(offerId);
        try {
            await pauseDispatch(offerId, "Paused by Admin from Matching Engine");
            showToast(`Dispatch paused for ${offerId}.`, "info");
            await loadOverview(true);
        } catch (err: any) {
            showToast(err?.message || `Failed to pause ${offerId}.`, "error");
        } finally {
            setBusyOfferId(null);
        }
    };

    const handleCancelDispatch = async (offerId: string) => {
        setBusyOfferId(offerId);
        try {
            await cancelDispatch(offerId, "Cancelled by Admin from Matching Engine");
            showToast(`Dispatch cancelled for ${offerId}.`, "info");
            await loadOverview(true);
            if (selectedFeed?.offerId === offerId) setSelectedFeed(null);
        } catch (err: any) {
            showToast(err?.message || `Failed to cancel ${offerId}.`, "error");
        } finally {
            setBusyOfferId(null);
        }
    };

    const openInterventionModal = async (feed: DispatchFeedItem) => {
        setSelectedFeed(feed);
        setProviderSearch("");
        setSelectedRoundFilter(undefined);
        setLoadingCandidates(true);
        try {
            const res = await searchEligibleProviders(feed.offerId, "", true);
            setEligibleCandidates(res.candidates);
            setCandidateRoundCounts(res.roundCounts || null);
            setCandidatesMissingCoords(Boolean(res.missingCoordinates));
        } catch {
            setEligibleCandidates([]);
            setCandidateRoundCounts(null);
            setCandidatesMissingCoords(false);
        } finally {
            setLoadingCandidates(false);
        }
    };

    const handleSearchCandidates = async (roundOverride?: 1 | 2 | 3 | undefined) => {
        if (!selectedFeed) return;
        const activeRound = roundOverride !== undefined ? roundOverride : selectedRoundFilter;
        setLoadingCandidates(true);
        try {
            const res = await searchEligibleProviders(
                selectedFeed.offerId,
                providerSearch,
                false,
                activeRound
            );
            setEligibleCandidates(res.candidates);
            if (res.roundCounts) setCandidateRoundCounts(res.roundCounts);
            setCandidatesMissingCoords(Boolean(res.missingCoordinates));
        } catch {
            setEligibleCandidates([]);
        } finally {
            setLoadingCandidates(false);
        }
    };

    const handleManualActionForOffer = async (
        offerId: string,
        providerId: string,
        mode: "OFFER" | "ASSIGN"
    ) => {
        setBusyOfferId(offerId);
        try {
            await manualOfferOrAssign(offerId, providerId, mode);
            showToast(
                mode === "OFFER"
                    ? "Manual offer sent to selected provider."
                    : "Provider manually assigned.",
                "success"
            );
            if (selectedFeed?.offerId === offerId) setSelectedFeed(null);
            await loadOverview(true);
            if (mapOfferId === offerId) {
                await loadMapCandidates(offerId, true);
            }
        } catch (err: any) {
            showToast(err?.message || "Manual intervention failed.", "error");
        } finally {
            setBusyOfferId(null);
        }
    };

    const handleManualAction = async (providerId: string, mode: "OFFER" | "ASSIGN") => {
        if (!selectedFeed) return;
        await handleManualActionForOffer(selectedFeed.offerId, providerId, mode);
    };

    const timeoutMinutes = Math.round((settings.responseTimeoutSeconds / 60) * 10) / 10;

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Provider Matching Engine
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Algorithmic radius broadcasting, SLA response timers, and auto-dispatch rules
                    </p>
                </div>

                <button
                    onClick={handleScanProximity}
                    disabled={isScanning}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors disabled:opacity-60"
                >
                    <RefreshCw className={`w-4 h-4 ${isScanning ? "animate-spin" : ""}`} />
                    <span>{isScanning ? "Scanning Nodes..." : "Scan Proximity"}</span>
                </button>
            </AdminHeaderBanner>

            {loadError && (
                <div className="p-4 rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2]/60 dark:bg-[#DC2626]/10 text-xs text-[#DC2626] dark:text-[#F87171] flex items-center justify-between">
                    <span>{loadError}</span>
                    <button
                        onClick={() => loadOverview()}
                        className="px-3 py-1 rounded bg-[#DC2626] text-white font-semibold"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Target Radius (R1)"
                    value={`0–${settings.round1Km} km`}
                    change="First priority circle"
                    isPositive={true}
                    icon="Radar"
                    subtext={`Escalates R2: ${settings.round2Km}km · R3: ${settings.round3Km}km`}
                />
                <StatCard
                    title="Response Window"
                    value={`${timeoutMinutes} Min`}
                    change={`${settings.responseTimeoutSeconds}s per batch`}
                    isPositive={true}
                    icon="Clock"
                    subtext={settings.autoReassign ? "Auto-escalates on timeout" : "Manual escalation"}
                />
                <StatCard
                    title="Batch Size"
                    value={`${settings.batchSize} Providers`}
                    change="Simultaneous pings"
                    isPositive={true}
                    icon="Sliders"
                    subtext="Persisted in MongoDB"
                />
                <StatCard
                    title="Engine State"
                    value={engineHealth?.status || (loading ? "CHECKING" : "STOPPED")}
                    change={`${engineHealth?.activeDispatches ?? 0} active · ${engineHealth?.pendingMatchingJobs ?? 0} pending`}
                    isPositive={engineHealth?.status === "HEALTHY"}
                    icon="Radio"
                    subtext={
                        engineHealth?.lastSuccessfulRunAt
                            ? `Failed: ${engineHealth.failedJobs} · Last run ${new Date(engineHealth.lastSuccessfulRunAt).toLocaleTimeString()}`
                            : "Awaiting first worker cycle"
                    }
                />
            </div>

            {/* Proximity Scan Preview Panel */}
            {scanResult && (
                <div className="p-5 rounded-xl border border-[#C6A56B]/40 bg-[#FAF8F4] dark:bg-[#131B29] shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <div>
                            <h2 className="tracking-tight font-bold text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Proximity Scan Preview ({scanResult.matchableCount} Matchable Requests)
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Read-only geospatial evaluation. Click Start Dispatch to send offers.
                            </p>
                        </div>
                        <button
                            onClick={() => setScanResult(null)}
                            className="p-1.5 rounded-lg text-[#6B675E] hover:text-[#1C1B18] dark:hover:text-white"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {scanResult.requests.length === 0 ? (
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] py-2">
                            No approved, unassigned service requests waiting for dispatch.
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {scanResult.requests.map((req) => (
                                <div
                                    key={req.offerId}
                                    className="p-4 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] space-y-2.5"
                                >
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-mono font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                            {req.offerId}
                                        </span>
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#1C1B18]/10 dark:bg-[#D4AF37]/20 text-[#1C1B18] dark:text-[#E2B94B]">
                                            {req.dispatchStatus}
                                        </span>
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {req.serviceName} ({req.category})
                                        </h4>
                                        <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                            {req.customerName} · {req.address} · {req.requestedDate} {req.preferredTime}
                                        </p>
                                    </div>

                                    {req.missingCoordinates ? (
                                        <div className="p-2 rounded bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[11px] text-[#92400E] dark:text-[#FBBF24] flex items-center gap-1.5">
                                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                            <span>Missing valid GPS coordinates — requires location update or manual assignment.</span>
                                        </div>
                                    ) : req.topCandidates.length === 0 ? (
                                        <p className="text-[11px] text-[#DC2626] dark:text-[#F87171]">
                                            0 eligible verified providers within {settings.round3Km} km.
                                        </p>
                                    ) : (
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-[10px] uppercase font-bold text-[#83918D]">
                                                    {req.eligibleCount} Eligible Nearby Provider(s):
                                                </span>
                                                {req.roundCounts && (
                                                    <span className="text-[10px] font-mono text-[#576561] dark:text-[#B3C1BD]">
                                                        R1:{req.roundCounts.round1} · R2:{req.roundCounts.round2} · R3:{req.roundCounts.round3}
                                                    </span>
                                                )}
                                            </div>
                                            {req.topCandidates.map((cand) => (
                                                <div
                                                    key={cand.id}
                                                    className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-[#FAF8F4] dark:bg-[#131B29]"
                                                >
                                                    <span className="font-medium text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                                        {cand.name} ({cand.skills.slice(0, 2).join(", ") || cand.category})
                                                    </span>
                                                    <span className="font-mono text-[#9E7F46] dark:text-[#E2B94B] shrink-0 ml-2">
                                                        {cand.distanceKm !== null ? `${cand.distanceKm} km` : "N/A"} · ★{cand.averageRating}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="pt-2 flex items-center gap-2">
                                        <button
                                            onClick={() => handleStartOrRetry(req.offerId, true)}
                                            disabled={busyOfferId === req.offerId || req.missingCoordinates}
                                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:text-[#0B111A] text-white text-xs font-semibold disabled:opacity-50"
                                        >
                                            <Play className="w-3.5 h-3.5" />
                                            <span>Start Dispatch</span>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Radius Architecture & Engine Config */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Radius Circles Card */}
                <div className="lg:col-span-2 p-5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-xs space-y-4 transition-colors">
                    <div className="flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <div>
                            <h2 className="tracking-tight font-bold text-base text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                                <Radar className="w-5 h-5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                Geographic Dispatch Radii (Step Escalation)
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                                NEXORA progressively widens dispatch concentric circles if first responders are busy
                            </p>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E2B94B] border border-[#C6A56B]/30">
                            {settings.autoReassign ? "Active Escalation" : "Manual Escalation"}
                        </span>
                    </div>

                    <div className="space-y-3">
                        {/* Step 1 */}
                        <div className="p-4 rounded-xl border border-[#C6A56B]/30 bg-[#FAF8F4] dark:bg-[#1C273A] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#1C1B18] dark:bg-[#D4AF37] text-white dark:text-[#0B111A] flex items-center justify-center font-bold text-sm">
                                    1
                                </div>
                                <div>
                                    <h4 className="tracking-tight font-bold text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Round 1: 0–{settings.round1Km} km
                                    </h4>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        Immediate township circle (nearest verified providers)
                                    </p>
                                </div>
                            </div>
                            <span className="text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B] bg-white dark:bg-[#131B29] px-2.5 py-1 rounded-md border border-[#C6A56B]/30">
                                Window: 0 - {timeoutMinutes} min
                            </span>
                        </div>

                        {/* Step 2 */}
                        <div className="p-4 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#2E2C27] dark:bg-[#E0C797] text-white dark:text-[#0B111A] flex items-center justify-center font-bold text-sm">
                                    2
                                </div>
                                <div>
                                    <h4 className="tracking-tight font-bold text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Round 2: {settings.round1Km}–{settings.round2Km} km
                                    </h4>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        Suburban &amp; adjacent bypass areas
                                    </p>
                                </div>
                            </div>
                            <span className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8] bg-[#FAF8F4] dark:bg-[#0B111A] px-2.5 py-1 rounded-md border border-[#EAE6DC] dark:border-[#1E293B]">
                                Window: {timeoutMinutes} - {timeoutMinutes * 2} min
                            </span>
                        </div>

                        {/* Step 3 */}
                        <div className="p-4 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#C6A56B] text-[#1C1B18] flex items-center justify-center font-bold text-sm">
                                    3
                                </div>
                                <div>
                                    <h4 className="tracking-tight font-bold text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Round 3: {settings.round2Km}–{settings.round3Km} km
                                    </h4>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        Subdivision boundary corridor before NO_MATCH escalation
                                    </p>
                                </div>
                            </div>
                            <span className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8] bg-[#FAF8F4] dark:bg-[#0B111A] px-2.5 py-1 rounded-md border border-[#EAE6DC] dark:border-[#1E293B]">
                                Window: {timeoutMinutes * 2} - {timeoutMinutes * 3} min
                            </span>
                        </div>
                    </div>
                </div>

                {/* Engine Controls Card */}
                <div className="p-5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-xs space-y-4 transition-colors">
                    <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <h2 className="tracking-tight font-bold text-base text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                            <Sliders className="w-5 h-5 text-[#9E7F46] dark:text-[#E2B94B]" />
                            Broadcast Controls
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                            Live tuning parameters (saved to MongoDB)
                        </p>
                    </div>

                    <div className="space-y-4 text-xs">
                        <div>
                            <div className="flex justify-between items-center mb-1.5 font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                <span>Simultaneous Batch Size</span>
                                <span className="font-mono text-[#9E7F46] dark:text-[#E2B94B] text-sm">
                                    {settings.batchSize} Providers
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    disabled={savingSetting || settings.batchSize <= 1}
                                    onClick={() => handleUpdateBatchSize(-1)}
                                    className="px-3 py-1.5 rounded bg-[#FAF8F4] dark:bg-[#1C273A] border border-[#EAE6DC] dark:border-[#1E293B] hover:bg-[#E9E5DD] text-[#1C1B18] dark:text-[#F8FAFC] font-bold transition-colors disabled:opacity-50"
                                >
                                    -
                                </button>
                                <div className="flex-1 bg-[#F2EFE9] dark:bg-[#0B111A] h-2 rounded-full overflow-hidden">
                                    <div
                                        className="bg-[#1C1B18] dark:bg-[#D4AF37] h-full transition-all"
                                        style={{
                                            width: `${(settings.batchSize / 10) * 100}%`,
                                        }}
                                    />
                                </div>
                                <button
                                    disabled={savingSetting || settings.batchSize >= 10}
                                    onClick={() => handleUpdateBatchSize(1)}
                                    className="px-3 py-1.5 rounded bg-[#FAF8F4] dark:bg-[#1C273A] border border-[#EAE6DC] dark:border-[#1E293B] hover:bg-[#E9E5DD] text-[#1C1B18] dark:text-[#F8FAFC] font-bold transition-colors disabled:opacity-50"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                            <div className="flex justify-between items-center mb-1.5 font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                <span>Acceptance Timeout</span>
                                <span className="font-mono text-[#9E7F46] dark:text-[#E2B94B] text-sm">
                                    {timeoutMinutes} Min ({settings.responseTimeoutSeconds}s)
                                </span>
                            </div>
                            <div className="flex items-center gap-2 mb-1.5">
                                <button
                                    disabled={savingSetting || settings.responseTimeoutSeconds <= 30}
                                    onClick={() => handleUpdateTimeout(-30)}
                                    className="px-2.5 py-1 rounded bg-[#FAF8F4] dark:bg-[#1C273A] border border-[#EAE6DC] dark:border-[#1E293B] hover:bg-[#E9E5DD] text-[#1C1B18] dark:text-[#F8FAFC] font-bold disabled:opacity-50"
                                >
                                    -30s
                                </button>
                                <div className="flex-1 text-center text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                    30s – 1800s
                                </div>
                                <button
                                    disabled={savingSetting || settings.responseTimeoutSeconds >= 1800}
                                    onClick={() => handleUpdateTimeout(30)}
                                    className="px-2.5 py-1 rounded bg-[#FAF8F4] dark:bg-[#1C273A] border border-[#EAE6DC] dark:border-[#1E293B] hover:bg-[#E9E5DD] text-[#1C1B18] dark:text-[#F8FAFC] font-bold disabled:opacity-50"
                                >
                                    +30s
                                </button>
                            </div>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                Providers have {settings.responseTimeoutSeconds} seconds to accept before escalation.
                            </p>
                        </div>

                        <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between">
                            <div>
                                <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC] block">
                                    Auto-Reassign on Timeout
                                </span>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                    Automatic fallback without manual admin action
                                </span>
                            </div>
                            <button
                                disabled={savingSetting}
                                onClick={handleToggleAutoReassign}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 ${
                                    settings.autoReassign
                                        ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] border border-[#16A34A]/30"
                                        : "bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171] border border-[#DC2626]/30"
                                }`}
                            >
                                {settings.autoReassign ? "ACTIVE" : "OFF"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Interactive Geospatial Provider Matching Map */}
            <AdminMatchingMap
                requests={feeds}
                selectedOfferId={mapOfferId}
                onSelectOfferId={setMapOfferId}
                candidates={mapCandidates}
                roundCounts={mapRoundCounts}
                missingCoordinates={mapMissingCoords}
                loadingCandidates={loadingMapCandidates}
                settings={settings}
                onScanSelected={() => {
                    if (mapOfferId) {
                        void loadMapCandidates(mapOfferId);
                    }
                }}
                scanning={isScanning}
                onManualAction={(offerId, providerId, mode) =>
                    void handleManualActionForOffer(offerId, providerId, mode)
                }
                busyOfferId={busyOfferId}
            />

            {/* Live Matching Feed Stream */}
            <div className="p-5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-xs space-y-4 transition-colors">
                <div className="flex items-center justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                    <div>
                        <h2 className="tracking-tight font-bold text-base text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                            <Radio className="w-5 h-5 text-[#9E7F46] dark:text-[#E2B94B]" />
                            Active Dispatch Radar Stream
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                            Live algorithmic dispatch tickets currently pinging field technicians
                        </p>
                    </div>
                    <span
                        className={`w-2.5 h-2.5 rounded-full ${
                            engineHealth?.status === "HEALTHY"
                                ? "bg-[#16A34A] animate-pulse"
                                : "bg-[#D97706]"
                        }`}
                    />
                </div>

                {loading ? (
                    <div className="py-10 text-center text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Loading live dispatch radar from MongoDB...
                    </div>
                ) : feeds.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        No active or recent dispatches yet. Approve a service request or run Scan Proximity.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {feeds.map((feed) => {
                            const timerLabel = formatRemaining(
                                feed.expiresAt,
                                nowMs,
                                feed.dispatchStatus,
                                feed.isPaused
                            );
                            const isSuccess =
                                feed.dispatchStatus === "PROVIDER_ACCEPTED" ||
                                feed.dispatchStatus === "ASSIGNED";
                            const isError =
                                feed.dispatchStatus === "NO_MATCH" ||
                                feed.dispatchStatus === "EXPIRED";

                            return (
                                <div
                                    key={feed.offerId}
                                    className="p-4 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] space-y-3 flex flex-col justify-between"
                                >
                                    <div className="space-y-2.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <div>
                                                <span className="font-mono text-[11px] text-[#83918D] font-semibold block">
                                                    {feed.dispatchId} · {feed.offerId}
                                                </span>
                                                <span className="text-[10px] text-[#9E7F46] dark:text-[#E2B94B] font-semibold">
                                                    R{feed.currentRound} ({feed.radiusTierKm} km) · Batch #{feed.batchNumber}
                                                </span>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                    isSuccess
                                                        ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                                        : isError
                                                        ? "bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171]"
                                                        : "bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24]"
                                                }`}
                                            >
                                                {feed.isPaused ? "PAUSED" : feed.dispatchStatus}
                                            </span>
                                        </div>

                                        <div>
                                            <h4 className="tracking-tight font-bold text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {feed.serviceName} ({feed.category})
                                            </h4>
                                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5 truncate">
                                                {feed.customerName} · {feed.address}
                                            </p>
                                        </div>

                                        {feed.noMatchReason && (
                                            <p className="text-[11px] text-[#DC2626] dark:text-[#F87171] bg-[#FEE2E2]/50 dark:bg-[#DC2626]/10 p-2 rounded">
                                                {feed.noMatchReason}
                                            </p>
                                        )}
                                    </div>

                                    <div className="space-y-2.5">
                                        <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between text-xs">
                                            <div>
                                                <span className="text-[10px] text-[#83918D] uppercase block">
                                                    {feed.acceptedProvider
                                                        ? "Assigned Provider"
                                                        : `Notified (${feed.providersNotified.length})`}
                                                </span>
                                                <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                    {feed.acceptedProvider ||
                                                        (feed.providersNotified
                                                            .filter((p) => p.status === "PENDING")
                                                            .map((p) => p.providerName)
                                                            .slice(0, 2)
                                                            .join(", ") ||
                                                            "No active candidate")}
                                                </span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[10px] text-[#83918D] uppercase block">
                                                    Timer Left
                                                </span>
                                                <span className="font-mono font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                                    {timerLabel}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                            {!isSuccess && (
                                                <button
                                                    disabled={busyOfferId === feed.offerId}
                                                    onClick={() => handleStartOrRetry(feed.offerId, true)}
                                                    className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] inline-flex items-center gap-1 disabled:opacity-50"
                                                >
                                                    <Play className="w-3 h-3" />
                                                    <span>{feed.isPaused ? "Resume" : "Retry"}</span>
                                                </button>
                                            )}
                                            {feed.dispatchStatus === "OFFER_SENT" && !feed.isPaused && (
                                                <button
                                                    disabled={busyOfferId === feed.offerId}
                                                    onClick={() => handlePauseDispatch(feed.offerId)}
                                                    className="px-2.5 py-1 rounded text-[11px] font-semibold border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] inline-flex items-center gap-1"
                                                >
                                                    <Pause className="w-3 h-3" />
                                                    <span>Pause</span>
                                                </button>
                                            )}
                                            <button
                                                onClick={() => openInterventionModal(feed)}
                                                className="px-2.5 py-1 rounded text-[11px] font-semibold border border-[#C6A56B]/40 text-[#9E7F46] dark:text-[#E2B94B] inline-flex items-center gap-1"
                                            >
                                                <UserPlus className="w-3 h-3" />
                                                <span>Inspect / Manual</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Manual Intervention & Dispatch History Modal */}
            {selectedFeed && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18] dark:bg-[#D4AF37]/70 backdrop-blur-sm">
                    <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-6 space-y-5">
                        <div className="flex items-start justify-between border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                            <div>
                                <span className="font-mono text-xs text-[#9E7F46] dark:text-[#E2B94B] font-bold">
                                    {selectedFeed.dispatchId} · {selectedFeed.offerId}
                                </span>
                                <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {selectedFeed.serviceName} — {selectedFeed.customerName}
                                </h3>
                                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    {selectedFeed.address} · {selectedFeed.requestedDate} ({selectedFeed.preferredTime})
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedFeed(null)}
                                className="p-1.5 rounded-lg text-[#83918D] hover:text-[#1C1B18] dark:hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Providers Notified */}
                        <div className="space-y-2">
                            <h4 className="text-xs font-bold uppercase text-[#83918D]">
                                Notified Providers ({selectedFeed.providersNotified.length})
                            </h4>
                            {selectedFeed.providersNotified.length === 0 ? (
                                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    No providers have been notified yet.
                                </p>
                            ) : (
                                <div className="space-y-1.5">
                                    {selectedFeed.providersNotified.map((p, idx) => (
                                        <div
                                            key={`${p.providerId}-${idx}`}
                                            className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B]"
                                        >
                                            <div>
                                                <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                    {p.providerName}
                                                </span>
                                                <span className="text-[11px] text-[#83918D] ml-2">
                                                    R{p.roundBand} Batch #{p.batchNumber}
                                                    {p.distanceKm !== null ? ` · ${p.distanceKm} km` : ""}
                                                </span>
                                                {p.declineReason && (
                                                    <span className="block text-[11px] text-[#DC2626]">
                                                        Reason: {p.declineReason}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#1C1B18]/10 dark:bg-[#D4AF37]/20 text-[#1C1B18] dark:text-[#E2B94B]">
                                                {p.status}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Search Eligible Providers for Manual Intervention */}
                        {selectedFeed.dispatchStatus !== "PROVIDER_ACCEPTED" &&
                            selectedFeed.dispatchStatus !== "ASSIGNED" && (
                                <div className="space-y-2.5 pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h4 className="text-xs font-bold uppercase text-[#83918D]">
                                            Search Eligible Providers (Manual Offer / Assign)
                                        </h4>
                                        <div className="flex flex-wrap items-center gap-1">
                                            {([
                                                { label: "All", round: undefined },
                                                {
                                                    label: `R1 0–${settings.round1Km}km${candidateRoundCounts ? ` (${candidateRoundCounts.round1})` : ""}`,
                                                    round: 1 as const,
                                                },
                                                {
                                                    label: `R2 ${settings.round1Km}–${settings.round2Km}km${candidateRoundCounts ? ` (${candidateRoundCounts.round2})` : ""}`,
                                                    round: 2 as const,
                                                },
                                                {
                                                    label: `R3 ${settings.round2Km}–${settings.round3Km}km${candidateRoundCounts ? ` (${candidateRoundCounts.round3})` : ""}`,
                                                    round: 3 as const,
                                                },
                                            ] as const).map((item) => (
                                                <button
                                                    key={item.label}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRoundFilter(item.round);
                                                        void handleSearchCandidates(item.round);
                                                    }}
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                                                        selectedRoundFilter === item.round
                                                            ? "bg-[#C6A56B] text-[#101F30] border-[#C6A56B]"
                                                            : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B]"
                                                    }`}
                                                >
                                                    {item.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    {candidatesMissingCoords && (
                                        <div className="p-2.5 rounded-lg bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[11px] text-[#92400E] dark:text-[#FBBF24] flex items-center gap-1.5">
                                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                            <span>Request is missing valid GPS coordinates; distance sorting is unavailable.</span>
                                        </div>
                                    )}
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={providerSearch}
                                            onChange={(e) => setProviderSearch(e.target.value)}
                                            placeholder="Search by name, skill, category, or city..."
                                            className="flex-1 px-3 py-2 rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-xs text-[#1C1B18] dark:text-[#F8FAFC]"
                                        />
                                        <button
                                            onClick={() => void handleSearchCandidates()}
                                            className="px-3 py-2 rounded-lg bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] text-xs font-semibold inline-flex items-center gap-1"
                                        >
                                            <Search className="w-3.5 h-3.5" />
                                            <span>Search</span>
                                        </button>
                                    </div>

                                    {loadingCandidates ? (
                                        <p className="text-xs text-[#83918D]">Searching verified providers...</p>
                                    ) : eligibleCandidates.length === 0 ? (
                                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] py-2">
                                            No eligible KYC-verified providers matched this search filter.
                                        </p>
                                    ) : (
                                        <div className="space-y-2 max-h-48 overflow-y-auto">
                                            {eligibleCandidates.map((cand) => (
                                                <div
                                                    key={cand.id}
                                                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-xs"
                                                >
                                                    <div>
                                                        <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                            {cand.name}
                                                        </span>
                                                        {cand.roundBand && (
                                                            <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797]">
                                                                R{cand.roundBand}
                                                            </span>
                                                        )}
                                                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] block">
                                                            {cand.category} · {cand.area} ·{" "}
                                                            {cand.distanceKm !== null ? `${cand.distanceKm} km` : "Distance N/A"}
                                                            {typeof cand.travelRadiusKm === "number" ? ` (Radius ${cand.travelRadiusKm} km)` : ""} ·{" "}
                                                            {cand.isAvailable ? "Online" : "Offline"}
                                                            {typeof cand.activeWorkloadCount === "number" ? ` · Workload: ${cand.activeWorkloadCount}` : ""}
                                                            {cand.hasConflict ? " · Schedule Conflict" : ""}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <button
                                                            disabled={busyOfferId === selectedFeed.offerId || !cand.isAvailable || cand.hasConflict}
                                                            onClick={() => handleManualAction(cand.id, "OFFER")}
                                                            className="px-2.5 py-1 rounded bg-[#2E2C27] text-white text-[11px] font-semibold disabled:opacity-40"
                                                        >
                                                            Send Offer
                                                        </button>
                                                        <button
                                                            disabled={busyOfferId === selectedFeed.offerId || !cand.isAvailable || cand.hasConflict}
                                                            onClick={() => handleManualAction(cand.id, "ASSIGN")}
                                                            className="px-2.5 py-1 rounded bg-[#C6A56B] text-[#1C1B18] text-[11px] font-bold disabled:opacity-40"
                                                        >
                                                            Assign
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                        {/* Dispatch History */}
                        <div className="space-y-2 pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                            <h4 className="text-xs font-bold uppercase text-[#83918D] flex items-center gap-1.5">
                                <History className="w-3.5 h-3.5" />
                                <span>Dispatch Audit History</span>
                            </h4>
                            <div className="space-y-1.5 max-h-40 overflow-y-auto">
                                {selectedFeed.history.map((h, i) => (
                                    <div
                                        key={i}
                                        className="text-[11px] p-2 rounded bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8]"
                                    >
                                        <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {h.previousState} → {h.nextState}
                                        </span>{" "}
                                        by {h.actorName} ({h.actorRole}) · {new Date(h.timestamp).toLocaleString()}
                                        {h.reason && <span className="block text-[#83918D]">{h.reason}</span>}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                            {selectedFeed.dispatchStatus !== "CANCELLED" &&
                                selectedFeed.dispatchStatus !== "COMPLETED" && (
                                    <button
                                        onClick={() => handleCancelDispatch(selectedFeed.offerId)}
                                        className="px-3 py-1.5 rounded-lg bg-[#FEE2E2] text-[#DC2626] text-xs font-bold inline-flex items-center gap-1"
                                    >
                                        <XCircle className="w-3.5 h-3.5" />
                                        <span>Cancel Dispatch</span>
                                    </button>
                                )}
                            <button
                                onClick={() => setSelectedFeed(null)}
                                className="px-4 py-1.5 rounded-lg bg-[#1C1B18] text-white text-xs font-semibold"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MatchingPage;
