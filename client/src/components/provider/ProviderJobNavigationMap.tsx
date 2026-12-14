import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    AlertTriangle,
    Clock,
    ExternalLink,
    Loader2,
    MapPin,
    MapPinCheck,
    Navigation,
    Route,
    X,
} from "lucide-react";
import { env } from "../../config/environment";
import { getGoogleMaps, loadGoogleMapsApi } from "../../utils/googleMapsLoader";
import {
    getBookingDirections,
    getBookingLocation,
    type ProviderBookingDirectionsResponse,
    type ProviderBookingItem,
    type ProviderBookingLocationData,
} from "../../features/provider/providerApi";

interface ProviderJobNavigationMapProps {
    booking: ProviderBookingItem;
    staticLocationData?: ProviderBookingLocationData;
    onClose: () => void;
    onConfirmArrival?: (booking: ProviderBookingItem) => Promise<void> | void;
}

function decodePolyline(encoded: string): Array<{ lat: number; lng: number }> {
    const points: Array<{ lat: number; lng: number }> = [];
    let index = 0;
    let lat = 0;
    let lng = 0;

    while (index < encoded.length) {
        let b = 0;
        let shift = 0;
        let result = 0;
        do {
            b = encoded.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20);
        const dlat = result & 1 ? ~(result >> 1) : result >> 1;
        lat += dlat;

        shift = 0;
        result = 0;
        do {
            b = encoded.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20);
        const dlng = result & 1 ? ~(result >> 1) : result >> 1;
        lng += dlng;

        points.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }
    return points;
}

export const ProviderJobNavigationMap: React.FC<ProviderJobNavigationMapProps> = ({
    booking,
    staticLocationData,
    onClose,
    onConfirmArrival,
}) => {
    const apiKey = env.VITE_GOOGLE_MAPS_API_KEY?.trim() || "";
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<any>(null);
    const destMarkerRef = useRef<any>(null);
    const originMarkerRef = useRef<any>(null);
    const routePolylineRef = useRef<any>(null);

    const [locationData, setLocationData] = useState<ProviderBookingLocationData | null>(null);
    const [loadingLocation, setLoadingLocation] = useState(true);
    const [locationError, setLocationError] = useState<string | null>(null);

    const [mapsStatus, setMapsStatus] = useState<"loading" | "ready" | "error">(
        apiKey ? "loading" : "error"
    );
    const [mapsError, setMapsError] = useState<string | null>(
        apiKey
            ? null
            : "Google Maps API key (VITE_GOOGLE_MAPS_API_KEY) is not configured."
    );

    const [originMode, setOriginMode] = useState<"working_location" | "current">(
        "working_location"
    );
    const [routeData, setRouteData] = useState<ProviderBookingDirectionsResponse | null>(null);
    const [loadingRoute, setLoadingRoute] = useState(false);
    const [routeError, setRouteError] = useState<string | null>(null);
    const [confirmingArrival, setConfirmingArrival] = useState(false);

    useEffect(() => {
        if (staticLocationData) {
            setLocationData(staticLocationData);
            setLoadingLocation(false);
            setLocationError(null);
            return;
        }
        let cancelled = false;
        async function fetchLoc() {
            setLoadingLocation(true);
            setLocationError(null);
            try {
                const data = await getBookingLocation(booking.bookingId);
                if (!cancelled) {
                    setLocationData(data);
                }
            } catch (err: any) {
                if (!cancelled) {
                    setLocationError(
                        err?.message || "Unable to load authorized job location."
                    );
                }
            } finally {
                if (!cancelled) setLoadingLocation(false);
            }
        }
        void fetchLoc();
        return () => {
            cancelled = true;
        };
    }, [booking.bookingId, staticLocationData]);

    useEffect(() => {
        if (!apiKey || loadingLocation) return;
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
                        zoom: 14,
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
    }, [apiKey, loadingLocation]);

    // Render destination marker and route polyline
    useEffect(() => {
        if (mapsStatus !== "ready" || !locationData) return;
        const map = mapInstanceRef.current;
        const gmaps = getGoogleMaps();
        if (!map || !gmaps) return;

        if (destMarkerRef.current) {
            destMarkerRef.current.setMap(null);
            destMarkerRef.current = null;
        }
        if (originMarkerRef.current) {
            originMarkerRef.current.setMap(null);
            originMarkerRef.current = null;
        }
        if (routePolylineRef.current) {
            routePolylineRef.current.setMap(null);
            routePolylineRef.current = null;
        }

        if (
            locationData.hasCoordinates &&
            typeof locationData.latitude === "number" &&
            typeof locationData.longitude === "number"
        ) {
            const destPos = {
                lat: locationData.latitude,
                lng: locationData.longitude,
            };
            map.panTo(destPos);
            map.setZoom(15);

            destMarkerRef.current = new gmaps.Marker({
                map,
                position: destPos,
                title: `Customer Job Site: ${locationData.formattedAddress}`,
            });
        }

        if (routeData?.origin) {
            originMarkerRef.current = new gmaps.Marker({
                map,
                position: {
                    lat: routeData.origin.latitude,
                    lng: routeData.origin.longitude,
                },
                title: "Your Starting Location",
                icon: gmaps.SymbolPath
                    ? {
                          path: gmaps.SymbolPath.CIRCLE,
                          scale: 8,
                          fillColor: "#2563EB",
                          fillOpacity: 1,
                          strokeColor: "#FFFFFF",
                          strokeWeight: 2,
                      }
                    : undefined,
            });
        }

        if (routeData?.encodedPolyline && gmaps.Polyline) {
            const path = decodePolyline(routeData.encodedPolyline);
            if (path.length > 1) {
                routePolylineRef.current = new gmaps.Polyline({
                    map,
                    path,
                    geodesic: true,
                    strokeColor: "#101F30",
                    strokeOpacity: 0.9,
                    strokeWeight: 5,
                });
                if (gmaps.LatLngBounds) {
                    const bounds = new gmaps.LatLngBounds();
                    path.forEach((pt) => bounds.extend(pt));
                    map.fitBounds(bounds);
                }
            }
        }
    }, [mapsStatus, locationData, routeData]);

    const fallbackGoogleMapsUrl = useMemo(() => {
        if (routeData?.googleMapsUrl) return routeData.googleMapsUrl;
        const dest =
            locationData?.hasCoordinates &&
            typeof locationData.latitude === "number" &&
            typeof locationData.longitude === "number"
                ? `${locationData.latitude},${locationData.longitude}`
                : encodeURIComponent(
                      locationData?.formattedAddress || booking.address || ""
                  );
        return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`;
    }, [routeData, locationData, booking.address]);

    const handleGetDirections = async (mode: "working_location" | "current") => {
        setOriginMode(mode);
        setRouteError(null);
        setLoadingRoute(true);

        try {
            if (mode === "current") {
                if (typeof navigator === "undefined" || !navigator.geolocation) {
                    throw new Error("Geolocation is not supported in this browser.");
                }
                const coords = await new Promise<{ lat: number; lng: number }>(
                    (resolve, reject) => {
                        navigator.geolocation.getCurrentPosition(
                            (pos) =>
                                resolve({
                                    lat: Number(pos.coords.latitude.toFixed(6)),
                                    lng: Number(pos.coords.longitude.toFixed(6)),
                                }),
                            (err) => {
                                if (err.code === err.PERMISSION_DENIED) {
                                    reject(
                                        new Error(
                                            "Location permission denied. You can use your Saved Working Location instead."
                                        )
                                    );
                                } else {
                                    reject(
                                        new Error(
                                            "Unable to detect your current GPS location."
                                        )
                                    );
                                }
                            },
                            { enableHighAccuracy: true, timeout: 10000 }
                        );
                    }
                );
                if (staticLocationData) {
                    const destParam = staticLocationData.hasCoordinates
                        ? `${staticLocationData.latitude},${staticLocationData.longitude}`
                        : encodeURIComponent(staticLocationData.formattedAddress);
                    setRouteData({
                        routeAvailable: false,
                        origin: { latitude: coords.lat, longitude: coords.lng },
                        destination: {
                            latitude: staticLocationData.latitude,
                            longitude: staticLocationData.longitude,
                            formattedAddress: staticLocationData.formattedAddress,
                        },
                        distanceKm: null,
                        durationSeconds: null,
                        durationText: null,
                        encodedPolyline: null,
                        googleMapsUrl: `https://www.google.com/maps/dir/?api=1&origin=${coords.lat},${coords.lng}&destination=${destParam}&travelmode=driving`,
                        message: "Origin captured. Use Open in Google Maps for live turn-by-turn navigation.",
                    });
                } else {
                    const res = await getBookingDirections(booking.bookingId, {
                        originMode: "current",
                        originLatitude: coords.lat,
                        originLongitude: coords.lng,
                    });
                    setRouteData(res);
                }
            } else if (staticLocationData) {
                const provLat = staticLocationData.providerWorkingLocation.latitude;
                const provLng = staticLocationData.providerWorkingLocation.longitude;
                if (typeof provLat !== "number" || typeof provLng !== "number") {
                    throw new Error("Your saved working location has no GPS coordinates. Use Current Location instead.");
                }
                const destParam = staticLocationData.hasCoordinates
                    ? `${staticLocationData.latitude},${staticLocationData.longitude}`
                    : encodeURIComponent(staticLocationData.formattedAddress);
                setRouteData({
                    routeAvailable: false,
                    origin: { latitude: provLat, longitude: provLng },
                    destination: {
                        latitude: staticLocationData.latitude,
                        longitude: staticLocationData.longitude,
                        formattedAddress: staticLocationData.formattedAddress,
                    },
                    distanceKm: null,
                    durationSeconds: null,
                    durationText: null,
                    encodedPolyline: null,
                    googleMapsUrl: `https://www.google.com/maps/dir/?api=1&origin=${provLat},${provLng}&destination=${destParam}&travelmode=driving`,
                    message: "Working location origin set. Use Open in Google Maps for live turn-by-turn navigation.",
                });
            } else {
                const res = await getBookingDirections(booking.bookingId, {
                    originMode: "working_location",
                });
                setRouteData(res);
            }
        } catch (err: any) {
            setRouteError(err?.message || "Failed to calculate directions.");
        } finally {
            setLoadingRoute(false);
        }
    };

    const canConfirmArrival =
        onConfirmArrival &&
        ["PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED", "PROVIDER_EN_ROUTE"].includes(
            booking.status
        );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
            <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4 shadow-xl">
                {/* Header */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                    <div>
                        <span className="font-mono text-xs font-bold text-[#C6A56B]">
                            {booking.bookingId} · {booking.category}
                        </span>
                        <h3 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                            Job Location & Navigation — {booking.serviceName}
                        </h3>
                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                            Customer: <strong>{booking.customerName}</strong> ·{" "}
                            {booking.scheduledDate} at {booking.scheduledTime}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-[#83918D] hover:text-[#101F30] dark:hover:text-white"
                        aria-label="Close job navigation"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {loadingLocation ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#83918D]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                        <span>Loading authorized job location…</span>
                    </div>
                ) : locationError ? (
                    <div
                        role="alert"
                        className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
                    >
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{locationError}</span>
                    </div>
                ) : (
                    <>
                        {/* Confirmed Service Address */}
                        <div className="p-3.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5 min-w-0">
                                <span className="text-[10px] font-bold uppercase text-[#9E7F46] dark:text-[#C6A56B] block">
                                    Confirmed Job Location
                                </span>
                                <p className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {locationData?.formattedAddress || booking.address}
                                </p>
                                {locationData?.hasCoordinates && (
                                    <p className="font-mono text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                        Lat: {locationData.latitude}, Lng: {locationData.longitude}
                                    </p>
                                )}
                            </div>
                            <a
                                href={fallbackGoogleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#101F30] hover:bg-[#182C43] dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] text-white dark:text-[#101F30] text-xs font-bold transition-colors shrink-0"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Open in Google Maps</span>
                            </a>
                        </div>

                        {(mapsError || !locationData?.hasCoordinates) && (
                            <div
                                role="alert"
                                className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2"
                            >
                                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                                <span>
                                    {mapsError ||
                                        "Exact GPS coordinates are unavailable for this booking; use Open in Google Maps to navigate by address."}
                                </span>
                            </div>
                        )}

                        {/* Interactive Map */}
                        <div className="relative rounded-xl overflow-hidden border border-[#E9E5DD] dark:border-[#1E344F] bg-[#F8F6F1] dark:bg-[#0A1420] h-64 sm:h-72">
                            <div ref={mapContainerRef} className="w-full h-full" />
                            {mapsStatus === "loading" && (
                                <div className="absolute inset-0 flex items-center justify-center bg-[#F8F6F1]/80 dark:bg-[#0A1420]/80 text-xs font-semibold text-[#576561] gap-2">
                                    <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                                    <span>Loading Google Map…</span>
                                </div>
                            )}
                        </div>

                        {/* Get Directions Controls & Route Preview */}
                        <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Route className="w-4 h-4 text-[#C6A56B]" />
                                    <h4 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        Get Directions & Route Preview
                                    </h4>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={loadingRoute}
                                        onClick={() => void handleGetDirections("working_location")}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                            originMode === "working_location" && routeData
                                                ? "bg-[#C6A56B] text-[#101F30] border-[#C6A56B]"
                                                : "bg-white dark:bg-[#101F30] text-[#101F30] dark:text-[#F8F6F1] border-[#E9E5DD] dark:border-[#1E344F]"
                                        }`}
                                    >
                                        <MapPin className="w-3.5 h-3.5" />
                                        <span>From Working Location</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={loadingRoute}
                                        onClick={() => void handleGetDirections("current")}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                            originMode === "current" && routeData
                                                ? "bg-[#C6A56B] text-[#101F30] border-[#C6A56B]"
                                                : "bg-white dark:bg-[#101F30] text-[#101F30] dark:text-[#F8F6F1] border-[#E9E5DD] dark:border-[#1E344F]"
                                        }`}
                                    >
                                        {loadingRoute && originMode === "current" ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            <Navigation className="w-3.5 h-3.5" />
                                        )}
                                        <span>Use Current Location</span>
                                    </button>
                                </div>
                            </div>

                            {routeError && (
                                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                                    {routeError}
                                </p>
                            )}

                            {routeData && (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <span className="text-[10px] uppercase text-[#83918D] block">
                                            Driving Distance
                                        </span>
                                        <span className="font-mono font-black text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                            {routeData.routeAvailable &&
                                            routeData.distanceKm !== null
                                                ? `${routeData.distanceKm} km`
                                                : "See Google Maps"}
                                        </span>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <span className="text-[10px] uppercase text-[#83918D] block">
                                            Estimated ETA
                                        </span>
                                        <span className="font-mono font-black text-sm text-[#101F30] dark:text-[#F8F6F1] inline-flex items-center gap-1">
                                            <Clock className="w-3.5 h-3.5 text-[#C6A56B]" />
                                            {routeData.routeAvailable && routeData.durationText
                                                ? routeData.durationText
                                                : "See Google Maps"}
                                        </span>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center">
                                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                            {routeData.routeAvailable
                                                ? "Live route calculated via Google Routes API."
                                                : routeData.message ||
                                                  "Use Open in Google Maps for live turn-by-turn ETA."}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Footer Actions */}
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                            {canConfirmArrival && (
                                <button
                                    type="button"
                                    disabled={confirmingArrival}
                                    onClick={async () => {
                                        setConfirmingArrival(true);
                                        try {
                                            await onConfirmArrival(booking);
                                            onClose();
                                        } finally {
                                            setConfirmingArrival(false);
                                        }
                                    }}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                                >
                                    <MapPinCheck className="w-4 h-4" />
                                    <span>
                                        {confirmingArrival
                                            ? "Confirming Arrival…"
                                            : "Confirm Arrival"}
                                    </span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 rounded-xl bg-[#101F30] text-white text-xs font-bold"
                            >
                                Close
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default ProviderJobNavigationMap;
