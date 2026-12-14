import React, { useState, useEffect, useRef, useCallback } from "react";
import {
    Navigation,
    Search,
    Hash,
    MapPin,
    Edit3,
    AlertTriangle,
    AlertCircle,
    CheckCircle2,
    RefreshCw,
    Crosshair,
} from "lucide-react";
import { env } from "../../config/environment";
import { getGoogleMaps, loadGoogleMapsApi } from "../../utils/googleMapsLoader";
import {
    checkPinCodeAvailability,
    resolveCustomerLocation,
    searchSupportedLocations,
    type ResolvedLocationResult,
    type ServiceLocationRegion,
} from "../../features/customer/customerApi";

export type LocationSelectionMethod = "gps" | "search" | "pin" | "map" | "manual";

interface LocationManagerPanelProps {
    locations: ServiceLocationRegion[];
    onApplyLocation: (resolved: ResolvedLocationResult) => void;
    initialCity?: string;
    initialPinCode?: string;
    initialState?: string;
    initialAddressLine?: string;
    compact?: boolean;
}

declare global {
    interface Window {
        google?: {
            maps?: {
                importLibrary?: (name: string) => Promise<unknown>;
                Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
                    addListener: (
                        eventName: string,
                        cb: (event: { latLng?: { lat: () => number; lng: () => number } }) => void
                    ) => void;
                    setCenter?: (pos: { lat: number; lng: number }) => void;
                    setZoom?: (zoom: number) => void;
                };
                Marker: new (opts: Record<string, unknown>) => {
                    setPosition: (pos: { lat: number; lng: number }) => void;
                };
            };
        };
        gm_authFailure?: () => void;
    }
}

// Pan-India geographic center and bounding box
const DEFAULT_LAT = 20.5937;
const DEFAULT_LNG = 78.9629;

const MAP_BOUNDS = {
    minLat: 6.5,
    maxLat: 35.5,
    minLng: 68.0,
    maxLng: 97.5,
};

const INDIA_FALLBACK_HUBS = [
    { id: "in-del", name: "New Delhi", lat: 28.6139, lng: 77.209 },
    { id: "in-bom", name: "Mumbai", lat: 19.076, lng: 72.8777 },
    { id: "in-blr", name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
    { id: "in-ccu", name: "Kolkata", lat: 22.5726, lng: 88.3639 },
    { id: "in-maa", name: "Chennai", lat: 13.0827, lng: 80.2707 },
    { id: "in-hyd", name: "Hyderabad", lat: 17.385, lng: 78.4867 },
];

function coordsToPercent(lat: number, lng: number) {
    const xPct = Math.min(
        96,
        Math.max(4, ((lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) * 100)
    );
    const yPct = Math.min(
        92,
        Math.max(8, (1 - (lat - MAP_BOUNDS.minLat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) * 100)
    );
    return { xPct, yPct };
}

export const LocationManagerPanel: React.FC<LocationManagerPanelProps> = ({
    locations,
    onApplyLocation,
    initialCity = "",
    initialPinCode = "",
    initialState = "",
    initialAddressLine = "",
    compact = false,
}) => {
    const [method, setMethod] = useState<LocationSelectionMethod>("gps");
    const [busy, setBusy] = useState(false);
    const [methodError, setMethodError] = useState<string | null>(null);
    const [resolved, setResolved] = useState<ResolvedLocationResult | null>(null);

    // Search state
    const [searchQuery, setSearchQuery] = useState("");
    const [searchHits, setSearchHits] = useState<ServiceLocationRegion[]>([]);
    const [searchMessage, setSearchMessage] = useState<string | null>(null);
    const [searchSupported, setSearchSupported] = useState<boolean>(true);

    // PIN state
    const [pinInput, setPinInput] = useState(initialPinCode);

    // Map state — match initialCity if present in locations, otherwise default to pan-India center
    const matchedInitialCoord = initialCity
        ? locations.find(
              (l) =>
                  l.coordinates &&
                  l.name.toLowerCase().includes(initialCity.trim().toLowerCase())
          )?.coordinates
        : undefined;
    const [pinLat, setPinLat] = useState<number>(matchedInitialCoord?.lat ?? DEFAULT_LAT);
    const [pinLng, setPinLng] = useState<number>(matchedInitialCoord?.lng ?? DEFAULT_LNG);
    const [latText, setLatText] = useState<string>(
        String(matchedInitialCoord?.lat ?? DEFAULT_LAT)
    );
    const [lngText, setLngText] = useState<string>(
        String(matchedInitialCoord?.lng ?? DEFAULT_LNG)
    );
    const [mapsState, setMapsState] = useState<"idle" | "loading" | "ready" | "failed">(
        env.VITE_GOOGLE_MAPS_API_KEY?.trim() ? "idle" : "failed"
    );
    const [mapsFailureMessage, setMapsFailureMessage] = useState<string | null>(
        env.VITE_GOOGLE_MAPS_API_KEY?.trim()
            ? null
            : "Live Google Maps SDK is unavailable without an API key. Use the interactive India pin grid below or pick GPS, Search, PIN Code, or Manual Address."
    );
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const markerRef = useRef<{ setPosition: (pos: { lat: number; lng: number }) => void } | null>(
        null
    );

    // Manual address state
    const [manualAddressLine, setManualAddressLine] = useState(initialAddressLine);
    const [manualArea, setManualArea] = useState("");
    const [manualCity, setManualCity] = useState(initialCity);
    const [manualState, setManualState] = useState(initialState);
    const [manualPin, setManualPin] = useState(initialPinCode);

    const resolveMapCoordinates = useCallback(
        async (latitude: number, longitude: number) => {
            setPinLat(latitude);
            setPinLng(longitude);
            setLatText(latitude.toFixed(4));
            setLngText(longitude.toFixed(4));
            setBusy(true);
            setMethodError(null);
            try {
                const res = await resolveCustomerLocation({
                    mode: "map",
                    latitude,
                    longitude,
                });
                setResolved(res);
            } catch (err) {
                setMethodError(
                    err instanceof Error
                        ? err.message
                        : "Unable to check coordinates with backend serviceability API."
                );
            } finally {
                setBusy(false);
            }
        },
        []
    );

    const initializeGoogleMap = useCallback(async () => {
        const apiKey = env.VITE_GOOGLE_MAPS_API_KEY?.trim();
        if (!apiKey) {
            setMapsState("failed");
            setMapsFailureMessage(
                "Live Google Maps SDK is unavailable. Use the interactive India pin grid below or switch to GPS, Search, PIN Code, or Manual Address."
            );
            return;
        }

        setMapsState("loading");
        try {
            await loadGoogleMapsApi(apiKey);
            const gm = getGoogleMaps();
            let MapCtor = gm?.Map;
            let MarkerCtor = gm?.Marker;
            if ((!MapCtor || !MarkerCtor) && gm?.importLibrary) {
                const mapsLib = (await gm.importLibrary("maps")) as {
                    Map?: typeof MapCtor;
                };
                MapCtor = MapCtor || mapsLib?.Map;
                MarkerCtor = MarkerCtor || gm?.Marker;
            }

            if (!mapContainerRef.current || !MapCtor) {
                setMapsState("failed");
                setMapsFailureMessage(
                    "Maps library could not initialize. Use fallback pin selection below."
                );
                return;
            }

            const center = { lat: pinLat, lng: pinLng };
            const isIndiaCenter =
                Math.abs(pinLat - DEFAULT_LAT) < 0.01 &&
                Math.abs(pinLng - DEFAULT_LNG) < 0.01;
            const map = new MapCtor(mapContainerRef.current, {
                center,
                zoom: isIndiaCenter ? 5 : 12,
                disableDefaultUI: false,
            });
            if (MarkerCtor) {
                markerRef.current = new MarkerCtor({
                    position: center,
                    map,
                });
            }
            map.addListener("click", (event: { latLng?: { lat: () => number; lng: () => number } }) => {
                const nextLat = event.latLng?.lat();
                const nextLng = event.latLng?.lng();
                if (typeof nextLat === "number" && typeof nextLng === "number") {
                    markerRef.current?.setPosition({ lat: nextLat, lng: nextLng });
                    void resolveMapCoordinates(nextLat, nextLng);
                }
            });
            setMapsState("ready");
            setMapsFailureMessage(null);
        } catch (err) {
            setMapsState("failed");
            setMapsFailureMessage(
                err instanceof Error
                    ? err.message
                    : "Failed to load Google Maps. Use the fallback India pin grid or Search / PIN / Manual entry."
            );
        }
    }, [pinLat, pinLng, resolveMapCoordinates]);

    useEffect(() => {
        if (method === "map" && mapsState === "idle") {
            void initializeGoogleMap();
        }
    }, [method, mapsState, initializeGoogleMap]);

    // 1. GPS Detection Handler (including denial / timeout / unsupported)
    const handleDetectGps = () => {
        setMethodError(null);
        setResolved(null);

        if (typeof navigator === "undefined" || !navigator.geolocation) {
            setMethodError(
                "GPS location detection is not supported by your browser. Please choose Search, Map Pin, PIN Code, or Manual Address."
            );
            return;
        }

        setBusy(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                try {
                    const { latitude, longitude } = position.coords;
                    setPinLat(latitude);
                    setPinLng(longitude);
                    setLatText(latitude.toFixed(4));
                    setLngText(longitude.toFixed(4));

                    const res = await resolveCustomerLocation({
                        mode: "gps",
                        latitude,
                        longitude,
                    });
                    setResolved(res);
                } catch (err) {
                    setMethodError(
                        err instanceof Error
                            ? err.message
                            : "Unable to resolve your GPS coordinates."
                    );
                } finally {
                    setBusy(false);
                }
            },
            (geoErr) => {
                setBusy(false);
                if (geoErr.code === 1) {
                    setMethodError(
                        "GPS permission was denied. Enable browser location access or enter your location using Search, Map Pin, PIN Code, or Manual Address."
                    );
                } else if (geoErr.code === 2) {
                    setMethodError(
                        "GPS position is currently unavailable. Please select a location using Search, Map Pin, PIN Code, or Manual Address."
                    );
                } else if (geoErr.code === 3) {
                    setMethodError(
                        "GPS request timed out. Please retry or use Search, PIN Code, or Manual Address."
                    );
                } else {
                    setMethodError(
                        geoErr.message ||
                            "Unable to detect your GPS location. Please choose another location method."
                    );
                }
            },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
        );
    };

    // 2. Location Search Handler
    const handleLocationSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        setMethodError(null);
        setResolved(null);
        setBusy(true);
        try {
            const res = await searchSupportedLocations(searchQuery);
            setSearchHits(res.results);
            setSearchSupported(res.supported);
            setSearchMessage(res.message);
        } catch (err) {
            setMethodError(
                err instanceof Error ? err.message : "Failed to search service locations."
            );
        } finally {
            setBusy(false);
        }
    };

    const handleSelectSearchRegion = async (reg: ServiceLocationRegion) => {
        setBusy(true);
        setMethodError(null);
        try {
            const res = await resolveCustomerLocation({
                mode: "search",
                query: reg.name,
            });
            setResolved(res);
        } catch (err) {
            setMethodError(
                err instanceof Error ? err.message : "Unable to apply selected region."
            );
        } finally {
            setBusy(false);
        }
    };

    // 3. PIN Code Check Handler
    const handlePinCheck = async (e: React.FormEvent) => {
        e.preventDefault();
        setMethodError(null);
        setResolved(null);
        const cleanPin = pinInput.trim();
        if (!/^\d{6}$/.test(cleanPin)) {
            setMethodError("Please enter a valid 6-digit PIN code.");
            return;
        }
        setBusy(true);
        try {
            const res = await checkPinCodeAvailability(cleanPin);
            setResolved(res);
        } catch (err) {
            setMethodError(
                err instanceof Error ? err.message : "Failed to check PIN code availability."
            );
        } finally {
            setBusy(false);
        }
    };

    // 4. Interactive Coordinate Map Pad click
    const handleFallbackCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const xRatio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        const yRatio = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
        const clickedLng =
            MAP_BOUNDS.minLng + xRatio * (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng);
        const clickedLat =
            MAP_BOUNDS.maxLat - yRatio * (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat);
        void resolveMapCoordinates(clickedLat, clickedLng);
    };

    const handleCoordinateFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const parsedLat = Number(latText);
        const parsedLng = Number(lngText);
        if (
            Number.isNaN(parsedLat) ||
            Number.isNaN(parsedLng) ||
            parsedLat < -90 ||
            parsedLat > 90 ||
            parsedLng < -180 ||
            parsedLng > 180
        ) {
            setMethodError("Enter valid latitude (-90 to 90) and longitude (-180 to 180).");
            return;
        }
        void resolveMapCoordinates(parsedLat, parsedLng);
    };

    // 5. Manual Address Handler
    const handleManualSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setMethodError(null);
        setResolved(null);

        if (manualPin.trim() && !/^\d{6}$/.test(manualPin.trim())) {
            setMethodError("PIN code must be 6 digits.");
            return;
        }

        setBusy(true);
        try {
            const res = await resolveCustomerLocation({
                mode: "manual",
                addressLine: manualAddressLine.trim(),
                area: manualArea.trim(),
                city: manualCity.trim(),
                state: manualState.trim(),
                pinCode: manualPin.trim() || undefined,
            });
            setResolved(res);
        } catch (err) {
            setMethodError(
                err instanceof Error ? err.message : "Failed to verify manual address."
            );
        } finally {
            setBusy(false);
        }
    };

    const tabs: Array<{
        id: LocationSelectionMethod;
        label: string;
        icon: React.ComponentType<{ className?: string }>;
    }> = [
        { id: "gps", label: "Current GPS", icon: Navigation },
        { id: "search", label: "Search", icon: Search },
        { id: "pin", label: "PIN Code", icon: Hash },
        { id: "map", label: "Map Pin", icon: MapPin },
        { id: "manual", label: "Manual", icon: Edit3 },
    ];

    const markerPos = coordsToPercent(pinLat, pinLng);

    return (
        <div className="space-y-4">
            {/* Method Switcher */}
            <div
                role="tablist"
                aria-label="Location selection methods"
                className="grid grid-cols-2 sm:grid-cols-5 gap-1.5"
            >
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = method === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => {
                                setMethod(tab.id);
                                setMethodError(null);
                            }}
                            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-bold border transition ${
                                active
                                    ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56] shadow-xs"
                                    : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/60"
                            }`}
                        >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {methodError && (
                <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs"
                >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{methodError}</span>
                </div>
            )}

            {/* Tab 1: GPS */}
            {method === "gps" && (
                <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-3">
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Detect your device coordinates to check instant service coverage in your area.
                    </p>
                    <button
                        type="button"
                        onClick={handleDetectGps}
                        disabled={busy}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#B89A56] hover:bg-[#2E2C27] disabled:opacity-50 text-white text-xs font-bold transition shadow-xs"
                    >
                        <Crosshair className="w-4 h-4" />
                        {busy ? "Detecting GPS…" : "Use Current GPS Location"}
                    </button>
                </div>
            )}

            {/* Tab 2: Search */}
            {method === "search" && (
                <div className="space-y-3">
                    <form onSubmit={handleLocationSearch} className="flex gap-2">
                        <input
                            type="text"
                            aria-label="Search city, town, or PIN code"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search city, area, or PIN (e.g. Dinhata or 736101)…"
                            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                        <button
                            type="submit"
                            disabled={busy}
                            className="px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] disabled:opacity-50 text-white text-xs font-semibold transition"
                        >
                            {busy ? "Searching…" : "Search"}
                        </button>
                    </form>

                    {searchMessage && !searchSupported && (
                        <div
                            role="alert"
                            data-testid="unsupported-search-alert"
                            className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2"
                        >
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{searchMessage}</span>
                        </div>
                    )}

                    {searchHits.length > 0 && (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                            {searchHits.map((reg) => (
                                <button
                                    key={reg.id}
                                    type="button"
                                    onClick={() => void handleSelectSearchRegion(reg)}
                                    className="w-full flex items-center justify-between p-3 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56] text-left transition"
                                >
                                    <div>
                                        <p className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {reg.name}, {reg.state}
                                        </p>
                                        <p className="text-[11px] text-[#8C877E]">
                                            PINs: {reg.pincodes.join(", ")} • {reg.serviceRadiusKm} km radius
                                        </p>
                                    </div>
                                    <span className="text-[11px] font-bold text-[#9E7F46]">
                                        Select
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Tab 3: PIN Code Entry */}
            {method === "pin" && (
                <form onSubmit={handlePinCheck} className="space-y-3">
                    <div className="flex gap-2">
                        <input
                            type="text"
                            aria-label="Enter 6-digit PIN code"
                            inputMode="numeric"
                            maxLength={6}
                            value={pinInput}
                            onChange={(e) => setPinInput(e.target.value)}
                            placeholder="Enter 6-digit PIN code (e.g. 736101)"
                            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                        <button
                            type="submit"
                            disabled={busy}
                            className="px-4 py-2.5 rounded-xl bg-[#B89A56] hover:bg-[#2E2C27] disabled:opacity-50 text-white text-xs font-bold transition"
                        >
                            {busy ? "Checking…" : "Check PIN"}
                        </button>
                    </div>
                </form>
            )}

            {/* Tab 4: Map Pin Selection + Failure Fallback */}
            {method === "map" && (
                <div className="space-y-3" data-testid="location-map-panel">
                    {mapsFailureMessage && (
                        <div
                            role="status"
                            data-testid="maps-failure-notice"
                            className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-start justify-between gap-2"
                        >
                            <span className="flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{mapsFailureMessage}</span>
                            </span>
                            {env.VITE_GOOGLE_MAPS_API_KEY?.trim() && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMapsState("idle");
                                        setMapsFailureMessage(null);
                                    }}
                                    className="inline-flex items-center gap-1 font-bold underline shrink-0"
                                >
                                    <RefreshCw className="w-3 h-3" /> Retry Map
                                </button>
                            )}
                        </div>
                    )}

                    {/* Always mount mapContainerRef when on the map tab so Google Maps can initialize into it */}
                    <div
                        ref={mapContainerRef}
                        className={
                            mapsState === "ready"
                                ? `${compact ? "h-44" : "h-56"} w-full rounded-xl border border-[#EAE6DC] dark:border-[#1E293B]`
                                : "hidden"
                        }
                    />

                    {mapsState !== "ready" && (
                        /* Interactive pan-India fallback coordinate pin surface */
                        <div className="space-y-2">
                            <div
                                role="button"
                                tabIndex={0}
                                aria-label="Interactive India map coordinate canvas"
                                data-testid="map-pin-canvas"
                                onClick={handleFallbackCanvasClick}
                                className={`relative ${
                                    compact ? "h-40" : "h-52"
                                } w-full rounded-xl bg-gradient-to-br from-[#FAF9F5] via-white to-[#EDF3EF] dark:from-[#0B1D14] dark:via-[#11291E] dark:to-[#183D2B] border border-[#EAE6DC] dark:border-[#1E293B] overflow-hidden cursor-crosshair select-none`}
                            >
                                <div
                                    className="absolute inset-0 opacity-20 pointer-events-none"
                                    style={{
                                        backgroundImage:
                                            "linear-gradient(to right, #183E2C 1px, transparent 1px), linear-gradient(to bottom, #183E2C 1px, transparent 1px)",
                                        backgroundSize: "28px 28px",
                                    }}
                                />

                                {/* Pan-India fallback city pins */}
                                {INDIA_FALLBACK_HUBS.map((hub) => {
                                    const pos = coordsToPercent(hub.lat, hub.lng);
                                    return (
                                        <button
                                            key={hub.id}
                                            type="button"
                                            onClick={(ev) => {
                                                ev.stopPropagation();
                                                void resolveMapCoordinates(hub.lat, hub.lng);
                                            }}
                                            style={{
                                                left: `${pos.xPct}%`,
                                                top: `${pos.yPct}%`,
                                            }}
                                            className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full bg-white/95 dark:bg-[#131B29]/95 border border-[#B89A56] text-[10px] font-bold text-[#1C1B18] dark:text-[#F8FAFC] shadow hover:bg-[#B89A56] hover:text-white transition"
                                        >
                                            {hub.name}
                                        </button>
                                    );
                                })}

                                {/* Selected dropped map pin */}
                                <div
                                    data-testid="dropped-map-pin"
                                    style={{
                                        left: `${markerPos.xPct}%`,
                                        top: `${markerPos.yPct}%`,
                                    }}
                                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
                                >
                                    <MapPin className="w-6 h-6 text-[#9E7F46] drop-shadow" />
                                </div>

                                <span className="absolute bottom-2 left-2.5 text-[10px] font-semibold text-[#6B675E] dark:text-[#94A3B8] bg-white/85 dark:bg-[#0B111A]/85 px-2 py-0.5 rounded">
                                    Click anywhere or pick a hub pin ({pinLat.toFixed(4)}, {pinLng.toFixed(4)})
                                </span>
                            </div>

                            <form
                                onSubmit={handleCoordinateFormSubmit}
                                className="grid grid-cols-3 gap-2 items-end"
                            >
                                <div>
                                    <label
                                        htmlFor="map-pin-lat"
                                        className="block text-[10px] font-bold uppercase text-[#8C877E] mb-1"
                                    >
                                        Latitude
                                    </label>
                                    <input
                                        id="map-pin-lat"
                                        type="text"
                                        value={latText}
                                        onChange={(e) => setLatText(e.target.value)}
                                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="map-pin-lng"
                                        className="block text-[10px] font-bold uppercase text-[#8C877E] mb-1"
                                    >
                                        Longitude
                                    </label>
                                    <input
                                        id="map-pin-lng"
                                        type="text"
                                        value={lngText}
                                        onChange={(e) => setLngText(e.target.value)}
                                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={busy}
                                    className="px-3 py-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] disabled:opacity-50 text-white text-xs font-semibold h-8 transition"
                                >
                                    Drop Pin
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            )}

            {/* Tab 5: Manual Address Entry */}
            {method === "manual" && (
                <form onSubmit={handleManualSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                            type="text"
                            aria-label="Manual street address"
                            required
                            value={manualAddressLine}
                            onChange={(e) => setManualAddressLine(e.target.value)}
                            placeholder="House / Street / Landmark"
                            className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                        />
                        <input
                            type="text"
                            aria-label="Manual area or locality"
                            value={manualArea}
                            onChange={(e) => setManualArea(e.target.value)}
                            placeholder="Area / Neighborhood"
                            className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                        />
                        <input
                            type="text"
                            aria-label="Manual town or city"
                            required
                            value={manualCity}
                            onChange={(e) => setManualCity(e.target.value)}
                            placeholder="Town / City"
                            className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                        />
                        <input
                            type="text"
                            aria-label="Manual state"
                            value={manualState}
                            onChange={(e) => setManualState(e.target.value)}
                            placeholder="State"
                            className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                        />
                        <input
                            type="text"
                            aria-label="Manual PIN code"
                            maxLength={6}
                            required
                            value={manualPin}
                            onChange={(e) => setManualPin(e.target.value)}
                            placeholder="6-digit PIN Code"
                            className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B89A56] hover:bg-[#2E2C27] disabled:opacity-50 text-white text-xs font-bold transition"
                    >
                        {busy ? "Checking Address…" : "Verify Manual Address"}
                    </button>
                </form>
            )}

            {/* Resolution Status Result */}
            {resolved && (
                <div className="space-y-2">
                    {resolved.mapsWarning && (
                        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300">
                            {resolved.mapsWarning}
                        </div>
                    )}

                    {resolved.supported ? (
                        <div
                            role="status"
                            className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2.5"
                        >
                            <div className="flex items-start gap-2 text-emerald-800 dark:text-emerald-300 text-xs">
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                                <div>
                                    <p className="font-bold">{resolved.label}</p>
                                    <p className="text-[11px] opacity-90">{resolved.message}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => onApplyLocation(resolved)}
                                className="px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition shadow-xs"
                            >
                                Apply This Location
                            </button>
                        </div>
                    ) : (
                        <div
                            role="alert"
                            data-testid="unsupported-location-alert"
                            className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 space-y-1.5 text-rose-800 dark:text-rose-300 text-xs"
                        >
                            <div className="flex items-start gap-2 font-bold">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>Unsupported Location: {resolved.label}</span>
                            </div>
                            <p className="text-[11px]">{resolved.message}</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
