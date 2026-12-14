import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    AlertTriangle,
    BarChart3,
    Loader2,
    MapPin,
    Users,
} from "lucide-react";
import { env } from "../../config/environment";
import { getGoogleMaps, loadGoogleMapsApi } from "../../utils/googleMapsLoader";
import {
    fetchAdminManpowerGeographicAnalytics,
    type AdminManpowerGeographicAnalytics,
    type ManpowerRequirementRecord,
} from "../../features/manpower/manpowerApi";

interface AdminManpowerWorkSiteMapProps {
    requirements: ManpowerRequirementRecord[];
    onOpenDossier: (requirementId: string) => void;
    onOpenCrewModal?: (requirementId: string) => void;
}

function extractReqCoords(
    req?: ManpowerRequirementRecord | null
): { lat: number; lng: number } | null {
    if (!req) return null;
    if (
        typeof req.latitude === "number" &&
        typeof req.longitude === "number" &&
        !(req.latitude === 0 && req.longitude === 0)
    ) {
        return { lat: req.latitude, lng: req.longitude };
    }
    const coords = req.location?.coordinates;
    if (
        Array.isArray(coords) &&
        coords.length === 2 &&
        typeof coords[0] === "number" &&
        typeof coords[1] === "number" &&
        !(coords[0] === 0 && coords[1] === 0)
    ) {
        return { lat: coords[1], lng: coords[0] };
    }
    return null;
}

export const AdminManpowerWorkSiteMap: React.FC<AdminManpowerWorkSiteMapProps> = ({
    requirements,
    onOpenDossier,
    onOpenCrewModal,
}) => {
    const apiKey = env.VITE_GOOGLE_MAPS_API_KEY?.trim() || "";
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<any>(null);
    const markersRef = useRef<any[]>([]);

    const [mapsStatus, setMapsStatus] = useState<"loading" | "ready" | "error">(
        apiKey ? "loading" : "error"
    );
    const [mapsError, setMapsError] = useState<string | null>(
        apiKey
            ? null
            : "Google Maps API key (VITE_GOOGLE_MAPS_API_KEY) is not configured."
    );

    const [statusFilter, setStatusFilter] = useState("ALL");
    const [categoryFilter, setCategoryFilter] = useState("ALL");
    const [regionFilter, setRegionFilter] = useState("ALL");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [selectedReqId, setSelectedReqId] = useState<string>("");

    const [analytics, setAnalytics] = useState<AdminManpowerGeographicAnalytics | null>(null);
    const [loadingAnalytics, setLoadingAnalytics] = useState(false);

    const categories = useMemo(
        () =>
            Array.from(
                new Set(requirements.map((r) => r.category).filter(Boolean) as string[])
            ),
        [requirements]
    );
    const regions = useMemo(
        () =>
            Array.from(
                new Set(requirements.map((r) => r.city).filter(Boolean))
            ),
        [requirements]
    );

    const filteredReqs = useMemo(() => {
        return requirements.filter((r) => {
            if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
            if (categoryFilter !== "ALL" && r.category !== categoryFilter) return false;
            if (regionFilter !== "ALL" && r.city !== regionFilter) return false;
            if (dateFrom && r.requiredDate < dateFrom) return false;
            if (dateTo && r.requiredDate > dateTo) return false;
            return true;
        });
    }, [requirements, statusFilter, categoryFilter, regionFilter, dateFrom, dateTo]);

    const selectedReq = useMemo(
        () =>
            filteredReqs.find((r) => r.requirementId === selectedReqId) ||
            filteredReqs[0] ||
            null,
        [filteredReqs, selectedReqId]
    );

    useEffect(() => {
        let cancelled = false;
        async function loadAnalytics() {
            setLoadingAnalytics(true);
            try {
                const data = await fetchAdminManpowerGeographicAnalytics({
                    status: statusFilter,
                    category: categoryFilter,
                    region: regionFilter,
                    dateFrom: dateFrom || undefined,
                    dateTo: dateTo || undefined,
                });
                if (!cancelled) setAnalytics(data);
            } catch {
                // Keep previous analytics on transient error
            } finally {
                if (!cancelled) setLoadingAnalytics(false);
            }
        }
        void loadAnalytics();
        return () => {
            cancelled = true;
        };
    }, [statusFilter, categoryFilter, regionFilter, dateFrom, dateTo, requirements.length]);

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
                        center: { lat: 26.1289, lng: 89.4685 },
                        zoom: 11,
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

    useEffect(() => {
        if (mapsStatus !== "ready") return;
        const map = mapInstanceRef.current;
        const gmaps = getGoogleMaps();
        if (!map || !gmaps) return;

        markersRef.current.forEach((m) => m.setMap(null));
        markersRef.current = [];

        for (const req of filteredReqs) {
            const coords = extractReqCoords(req);
            if (!coords) continue;
            const isSelected = selectedReq?.requirementId === req.requirementId;
            const marker = new gmaps.Marker({
                map,
                position: coords,
                title: `${req.requirementId} · ${req.category || req.workType} (${req.numWorkers} workers)`,
                zIndex: isSelected ? 40 : 15,
                icon: gmaps.SymbolPath
                    ? {
                          path: gmaps.SymbolPath.CIRCLE,
                          scale: isSelected ? 10 : 8,
                          fillColor: isSelected ? "#C6A56B" : "#101F30",
                          fillOpacity: 0.95,
                          strokeColor: isSelected ? "#101F30" : "#C6A56B",
                          strokeWeight: isSelected ? 3 : 2,
                      }
                    : undefined,
            });
            marker.addListener("click", () => {
                setSelectedReqId(req.requirementId);
            });
            markersRef.current.push(marker);
        }

        const selCoords = extractReqCoords(selectedReq);
        if (selCoords) {
            map.panTo(selCoords);
            if ((map.getZoom() || 0) < 12) map.setZoom(13);
        }
    }, [mapsStatus, filteredReqs, selectedReq]);

    return (
        <div className="space-y-6">
            {/* Admin Manpower Work-Site Map */}
            <div className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                    <div>
                        <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <MapPin className="w-5 h-5 text-[#C6A56B]" />
                            Manpower Work-Site Map &amp; Geographic Analytics
                        </h2>
                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                            Inspect active manpower work sites, filter by category or region, and review real coverage gaps
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <select
                            aria-label="Filter map by status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1]"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="PENDING_REVIEW">Pending Review</option>
                            <option value="APPROVED">Approved</option>
                            <option value="SOURCING">Sourcing</option>
                            <option value="PARTIALLY_ASSIGNED">Partially Assigned</option>
                            <option value="ASSIGNED">Assigned</option>
                            <option value="IN_PROGRESS">In Progress</option>
                        </select>
                        <select
                            aria-label="Filter map by category"
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1]"
                        >
                            <option value="ALL">All Categories</option>
                            {categories.map((c) => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Filter map by region"
                            value={regionFilter}
                            onChange={(e) => setRegionFilter(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1]"
                        >
                            <option value="ALL">All Regions</option>
                            {regions.map((r) => (
                                <option key={r} value={r}>
                                    {r}
                                </option>
                            ))}
                        </select>
                        <input
                            type="date"
                            aria-label="Filter from date"
                            value={dateFrom}
                            onChange={(e) => setDateFrom(e.target.value)}
                            className="px-2 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1]"
                        />
                        <input
                            type="date"
                            aria-label="Filter to date"
                            value={dateTo}
                            onChange={(e) => setDateTo(e.target.value)}
                            className="px-2 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1]"
                        />
                    </div>
                </div>

                {mapsError && (
                    <div
                        role="alert"
                        className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2"
                    >
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                        <span>{mapsError}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2 relative rounded-xl overflow-hidden border border-[#E9E5DD] dark:border-[#1E344F] bg-[#F8F6F1] dark:bg-[#0A1420] h-72 sm:h-80">
                        <div ref={mapContainerRef} className="w-full h-full" />
                        {mapsStatus === "loading" && (
                            <div className="absolute inset-0 flex items-center justify-center bg-[#F8F6F1]/80 dark:bg-[#0A1420]/80 text-xs gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                                <span>Loading Work-Site Map…</span>
                            </div>
                        )}
                    </div>

                    {/* Selected Work-Site Card */}
                    <div className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] space-y-3 flex flex-col justify-between">
                        <div>
                            <label className="text-[10px] font-bold uppercase text-[#83918D] block mb-1">
                                Select Work-Site Requirement ({filteredReqs.length})
                            </label>
                            <select
                                value={selectedReq?.requirementId || ""}
                                onChange={(e) => setSelectedReqId(e.target.value)}
                                className="w-full px-2.5 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1]"
                            >
                                {filteredReqs.length === 0 ? (
                                    <option value="">No matching work sites</option>
                                ) : (
                                    filteredReqs.map((r) => (
                                        <option key={r.requirementId} value={r.requirementId}>
                                            {r.requirementId} · {r.city} · {r.status}
                                        </option>
                                    ))
                                )}
                            </select>

                            {selectedReq && (
                                <div className="mt-3 space-y-2 text-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                            {selectedReq.requirementId}
                                        </span>
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797]">
                                            {selectedReq.status}
                                        </span>
                                    </div>
                                    <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {selectedReq.workTitle || selectedReq.workType}
                                    </p>
                                    <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                        {selectedReq.formattedAddress || selectedReq.address}, {selectedReq.city}
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                        <div className="p-2 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                                            <span className="text-[10px] text-[#83918D] block">Category</span>
                                            <span className="font-semibold">{selectedReq.category || "Labour"}</span>
                                        </div>
                                        <div className="p-2 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                                            <span className="text-[10px] text-[#83918D] block">Staffing</span>
                                            <span className="font-mono font-bold">
                                                {selectedReq.assignedWorkersCount ?? 0}/{selectedReq.numWorkers}
                                            </span>
                                        </div>
                                    </div>
                                    {!extractReqCoords(selectedReq) && (
                                        <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                            No GPS coordinates saved for this work site.
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        {selectedReq && (
                            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                <button
                                    type="button"
                                    onClick={() => onOpenDossier(selectedReq.requirementId)}
                                    className="flex-1 px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]"
                                >
                                    View Details
                                </button>
                                {onOpenCrewModal &&
                                    ["APPROVED", "SOURCING", "PARTIALLY_ASSIGNED", "ASSIGNED"].includes(
                                        selectedReq.status
                                    ) && (
                                        <button
                                            type="button"
                                            onClick={() => onOpenCrewModal(selectedReq.requirementId)}
                                            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#C6A56B] text-[#101F30] text-xs font-bold"
                                        >
                                            <Users className="w-3.5 h-3.5" />
                                            <span>Source Crew</span>
                                        </button>
                                    )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Geographic Analytics Summary */}
                <div className="pt-3 border-t border-[#E9E5DD] dark:border-[#1E344F] space-y-3">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#83918D] flex items-center gap-1.5">
                            <BarChart3 className="w-4 h-4 text-[#C6A56B]" />
                            <span>Regional Demand &amp; Coverage Analytics (MongoDB Live)</span>
                        </h3>
                        {loadingAnalytics && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6A56B]" />}
                    </div>

                    {analytics && (
                        <>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                                <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                    <span className="text-[10px] text-[#83918D] block">Active Work Sites</span>
                                    <span className="font-mono text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                                        {analytics.summary.activeWorkSites}
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                    <span className="text-[10px] text-[#83918D] block">Deployed Workers</span>
                                    <span className="font-mono text-base font-black text-emerald-600 dark:text-emerald-400">
                                        {analytics.summary.totalDeployedWorkers}
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                    <span className="text-[10px] text-[#83918D] block">Available Eligible</span>
                                    <span className="font-mono text-base font-black text-[#C6A56B]">
                                        {analytics.summary.availableEligibleWorkers}
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                    <span className="text-[10px] text-[#83918D] block">Unfilled Demand</span>
                                    <span className="font-mono text-base font-black text-amber-600 dark:text-amber-400">
                                        {analytics.summary.unfilledManpowerDemand}
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                    <span className="text-[10px] text-[#83918D] block">Coverage Gaps</span>
                                    <span className="font-mono text-base font-black text-rose-600 dark:text-rose-400">
                                        {analytics.coverageGaps.length} region(s)
                                    </span>
                                </div>
                            </div>

                            {analytics.requirementsByRegion.length > 0 && (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="border-b border-[#E9E5DD] dark:border-[#1E344F] text-[10px] uppercase text-[#83918D]">
                                                <th className="py-2 pr-3">Region</th>
                                                <th className="py-2 pr-3">Sites</th>
                                                <th className="py-2 pr-3">Requested</th>
                                                <th className="py-2 pr-3">Assigned</th>
                                                <th className="py-2 pr-3">Unfilled</th>
                                                <th className="py-2 pr-3">Eligible Nearby</th>
                                                <th className="py-2">Gap</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#E9E5DD]/60 dark:divide-[#1E344F]/60">
                                            {analytics.requirementsByRegion.map((row) => (
                                                <tr key={row.region}>
                                                    <td className="py-2 pr-3 font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                        {row.region}
                                                    </td>
                                                    <td className="py-2 pr-3 font-mono">{row.activeWorkSites}</td>
                                                    <td className="py-2 pr-3 font-mono">{row.workersRequested}</td>
                                                    <td className="py-2 pr-3 font-mono">{row.workersAssigned}</td>
                                                    <td className="py-2 pr-3 font-mono text-amber-600 dark:text-amber-400">
                                                        {row.unfilledDemand}
                                                    </td>
                                                    <td className="py-2 pr-3 font-mono text-emerald-600 dark:text-emerald-400">
                                                        {row.availableEligibleWorkers}
                                                    </td>
                                                    <td className="py-2 font-mono font-bold text-rose-600 dark:text-rose-400">
                                                        {row.coverageGap > 0 ? `-${row.coverageGap}` : "0"}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AdminManpowerWorkSiteMap;
