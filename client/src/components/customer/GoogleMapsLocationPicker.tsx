import React, { useEffect, useRef, useState, useCallback } from "react";
import {
    MapPin,
    Search,
    Navigation,
    CheckCircle2,
    AlertTriangle,
    Loader2,
} from "lucide-react";
import { env } from "../../config/environment";
import { getGoogleMaps, loadGoogleMapsApi } from "../../utils/googleMapsLoader";

export interface ConfirmedGoogleLocation {
    formattedAddress: string;
    addressLine: string;
    city: string;
    pinCode: string;
    latitude: number;
    longitude: number;
    placeId?: string;
}

interface GoogleMapsLocationPickerProps {
    initialLatitude?: number;
    initialLongitude?: number;
    initialAddress?: string;
    initialCity?: string;
    initialPinCode?: string;
    initialPlaceId?: string;
    coverageRadiusKm?: number;
    title?: string;
    subtitle?: string;
    confirmLabel?: string;
    onConfirmLocation: (location: ConfirmedGoogleLocation) => void;
    onClose?: () => void;
}

interface AutocompleteSuggestionItem {
    placeId: string;
    text: string;
    secondaryText?: string;
    rawPrediction: any;
}

function parseAddressComponents(components: any[] = []): {
    city: string;
    pinCode: string;
    streetParts: string[];
} {
    let city = "";
    let pinCode = "";
    const streetParts: string[] = [];

    for (const comp of components) {
        const types: string[] = comp.types || [];
        const longName: string = comp.longText || comp.long_name || "";
        if (!longName) continue;

        if (types.includes("postal_code") && /^\d{6}$/.test(longName)) {
            pinCode = longName;
        } else if (types.includes("locality")) {
            city = longName;
        } else if (!city && types.includes("administrative_area_level_2")) {
            city = longName;
        } else if (
            types.includes("street_number") ||
            types.includes("route") ||
            types.includes("sublocality_level_1") ||
            types.includes("sublocality_level_2") ||
            types.includes("premise")
        ) {
            streetParts.push(longName);
        }
    }

    return { city, pinCode, streetParts };
}

export const GoogleMapsLocationPicker: React.FC<GoogleMapsLocationPickerProps> = ({
    initialLatitude,
    initialLongitude,
    initialAddress = "",
    initialCity = "",
    initialPinCode = "",
    initialPlaceId,
    coverageRadiusKm,
    title = "Pinpoint Service Location",
    subtitle = "Search with Google Places, use GPS, or drag the pin to your exact gate.",
    confirmLabel = "Confirm Service Location",
    onConfirmLocation,
    onClose,
}) => {
    const apiKey = env.VITE_GOOGLE_MAPS_API_KEY?.trim() || "";
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<any>(null);
    const markerRef = useRef<any>(null);
    const circleRef = useRef<any>(null);
    const placesLibRef = useRef<any>(null);
    const geocoderRef = useRef<any>(null);

    const [mapsStatus, setMapsStatus] = useState<"loading" | "ready" | "error">(
        apiKey ? "loading" : "error"
    );
    const [mapsError, setMapsError] = useState<string | null>(
        apiKey
            ? null
            : "Google Maps API key (VITE_GOOGLE_MAPS_API_KEY) is not configured. You can still enter your service address manually below."
    );

    const [searchQuery, setSearchQuery] = useState("");
    const [suggestions, setSuggestions] = useState<AutocompleteSuggestionItem[]>([]);
    const [searchingPlaces, setSearchingPlaces] = useState(false);
    const [locatingGps, setLocatingGps] = useState(false);

    const [selectedLat, setSelectedLat] = useState<number | undefined>(initialLatitude);
    const [selectedLng, setSelectedLng] = useState<number | undefined>(initialLongitude);
    const [formattedAddress, setFormattedAddress] = useState(initialAddress);
    const [addressLine, setAddressLine] = useState(initialAddress);
    const [city, setCity] = useState(initialCity);
    const [pinCode, setPinCode] = useState(initialPinCode);
    const [placeId, setPlaceId] = useState<string | undefined>(initialPlaceId);
    const [geoError, setGeoError] = useState<string | null>(null);

    const reverseGeocodeCoordinates = useCallback(async (lat: number, lng: number) => {
        if (!geocoderRef.current) return;
        try {
            const response = await geocoderRef.current.geocode({
                location: { lat, lng },
            });
            const first = response?.results?.[0];
            if (first) {
                const parsed = parseAddressComponents(first.address_components || []);
                const fmt = first.formatted_address || "";
                setFormattedAddress(fmt);
                setAddressLine(
                    parsed.streetParts.length > 0
                        ? parsed.streetParts.join(", ")
                        : fmt.split(",").slice(0, 2).join(", ").trim() || fmt
                );
                if (parsed.city) setCity(parsed.city);
                if (parsed.pinCode) setPinCode(parsed.pinCode);
                if (first.place_id) setPlaceId(first.place_id);
            }
        } catch {
            // Keep coordinates even if reverse geocoding fails transiently
        }
    }, []);

    const placePinAt = useCallback(
        (lat: number, lng: number, shouldReverseGeocode = true) => {
            setSelectedLat(Number(lat.toFixed(6)));
            setSelectedLng(Number(lng.toFixed(6)));
            setGeoError(null);

            const map = mapInstanceRef.current;
            const gmaps = getGoogleMaps();
            if (map && gmaps) {
                const pos = { lat, lng };
                map.panTo(pos);
                if ((map.getZoom() || 0) < 15) {
                    map.setZoom(16);
                }

                if (!markerRef.current) {
                    const marker = new gmaps.Marker({
                        map,
                        position: pos,
                        draggable: true,
                        title: "Service Location Pin (drag to adjust)",
                    });
                    marker.addListener("dragend", (evt: any) => {
                        const newLat = evt?.latLng?.lat?.();
                        const newLng = evt?.latLng?.lng?.();
                        if (typeof newLat === "number" && typeof newLng === "number") {
                            setSelectedLat(Number(newLat.toFixed(6)));
                            setSelectedLng(Number(newLng.toFixed(6)));
                            void reverseGeocodeCoordinates(newLat, newLng);
                        }
                    });
                    markerRef.current = marker;
                } else {
                    markerRef.current.setPosition(pos);
                }
            }

            if (shouldReverseGeocode) {
                void reverseGeocodeCoordinates(lat, lng);
            }
        },
        [reverseGeocodeCoordinates]
    );

    useEffect(() => {
        if (!apiKey) return;
        let cancelled = false;

        async function initMap() {
            try {
                await loadGoogleMapsApi(apiKey);
                if (cancelled || !mapContainerRef.current) return;

                const gmaps = getGoogleMaps();
                if (!gmaps) {
                    throw new Error("Google Maps failed to initialize.");
                }
                const mapsLib = gmaps.importLibrary
                    ? await gmaps.importLibrary("maps")
                    : gmaps;
                const placesLib = gmaps.importLibrary
                    ? await gmaps.importLibrary("places")
                    : gmaps.places;
                const geocodingLib = gmaps.importLibrary
                    ? await gmaps.importLibrary("geocoding")
                    : gmaps;

                if (cancelled || !mapContainerRef.current) return;

                placesLibRef.current = placesLib;
                geocoderRef.current = new geocodingLib.Geocoder();

                const hasInit =
                    typeof initialLatitude === "number" &&
                    typeof initialLongitude === "number" &&
                    !(initialLatitude === 0 && initialLongitude === 0);

                const center = hasInit
                    ? { lat: initialLatitude as number, lng: initialLongitude as number }
                    : { lat: 22.5726, lng: 88.3639 };

                const map = new mapsLib.Map(mapContainerRef.current, {
                    center,
                    zoom: hasInit ? 16 : 6,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: true,
                });

                map.addListener("click", (evt: any) => {
                    const lat = evt?.latLng?.lat?.();
                    const lng = evt?.latLng?.lng?.();
                    if (typeof lat === "number" && typeof lng === "number") {
                        placePinAt(lat, lng, true);
                    }
                });

                mapInstanceRef.current = map;
                setMapsStatus("ready");
                setMapsError(null);

                if (hasInit) {
                    placePinAt(initialLatitude as number, initialLongitude as number, false);
                }
            } catch (err: any) {
                if (!cancelled) {
                    setMapsStatus("error");
                    setMapsError(
                        err?.message ||
                            "Unable to initialize Google Maps. Please enter your address manually."
                    );
                }
            }
        }

        void initMap();
        return () => {
            cancelled = true;
            if (circleRef.current) {
                circleRef.current.setMap(null);
                circleRef.current = null;
            }
        };
    }, [apiKey, initialLatitude, initialLongitude, placePinAt]);

    // Sync optional service coverage radius circle on Google Map
    useEffect(() => {
        if (mapsStatus !== "ready") return;
        const map = mapInstanceRef.current;
        const gmaps = getGoogleMaps();
        const hasCoords =
            typeof selectedLat === "number" &&
            typeof selectedLng === "number" &&
            !(selectedLat === 0 && selectedLng === 0);

        if (
            !map ||
            !gmaps?.Circle ||
            !hasCoords ||
            typeof coverageRadiusKm !== "number" ||
            coverageRadiusKm <= 0
        ) {
            if (circleRef.current) {
                circleRef.current.setMap(null);
                circleRef.current = null;
            }
            return;
        }

        const center = { lat: selectedLat as number, lng: selectedLng as number };
        const radiusMeters = coverageRadiusKm * 1000;

        if (!circleRef.current) {
            circleRef.current = new gmaps.Circle({
                map,
                center,
                radius: radiusMeters,
                strokeColor: "#C6A56B",
                strokeOpacity: 0.9,
                strokeWeight: 2,
                fillColor: "#C6A56B",
                fillOpacity: 0.14,
                clickable: false,
            });
        } else {
            circleRef.current.setCenter(center);
            circleRef.current.setRadius(radiusMeters);
        }
    }, [mapsStatus, selectedLat, selectedLng, coverageRadiusKm]);

    // Places API (New) Autocomplete Suggestions
    useEffect(() => {
        if (mapsStatus !== "ready" || !placesLibRef.current) return;
        const trimmed = searchQuery.trim();
        if (trimmed.length < 3) {
            setSuggestions([]);
            return;
        }

        const timer = window.setTimeout(async () => {
            setSearchingPlaces(true);
            try {
                const AutocompleteSuggestion =
                    placesLibRef.current?.AutocompleteSuggestion;
                if (!AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
                    setSuggestions([]);
                    return;
                }
                const res =
                    await AutocompleteSuggestion.fetchAutocompleteSuggestions({
                        input: trimmed,
                        includedRegionCodes: ["in"],
                    });
                const list: AutocompleteSuggestionItem[] = (res?.suggestions || [])
                    .filter((s: any) => s?.placePrediction)
                    .map((s: any) => ({
                        placeId: s.placePrediction.placeId || "",
                        text:
                            s.placePrediction.mainText?.text ||
                            s.placePrediction.text?.text ||
                            "",
                        secondaryText: s.placePrediction.secondaryText?.text || "",
                        rawPrediction: s.placePrediction,
                    }));
                setSuggestions(list);
            } catch {
                setSuggestions([]);
            } finally {
                setSearchingPlaces(false);
            }
        }, 250);

        return () => window.clearTimeout(timer);
    }, [searchQuery, mapsStatus]);

    const handleSelectSuggestion = async (item: AutocompleteSuggestionItem) => {
        setSuggestions([]);
        setSearchQuery(
            item.secondaryText ? `${item.text}, ${item.secondaryText}` : item.text
        );
        setGeoError(null);

        try {
            const place = item.rawPrediction.toPlace();
            await place.fetchFields({
                fields: ["formattedAddress", "location", "addressComponents", "id"],
            });

            const lat = place.location?.lat?.();
            const lng = place.location?.lng?.();
            const parsed = parseAddressComponents(place.addressComponents || []);
            const fmt = place.formattedAddress || item.text;

            setFormattedAddress(fmt);
            setAddressLine(
                parsed.streetParts.length > 0
                    ? parsed.streetParts.join(", ")
                    : fmt.split(",").slice(0, 2).join(", ").trim() || fmt
            );
            if (parsed.city) setCity(parsed.city);
            if (parsed.pinCode) setPinCode(parsed.pinCode);
            setPlaceId(place.id || item.placeId);

            if (typeof lat === "number" && typeof lng === "number") {
                placePinAt(lat, lng, false);
            }
        } catch {
            setGeoError("Could not load details for the selected place. Try clicking the map.");
        }
    };

    const handleUseCurrentLocation = () => {
        setGeoError(null);
        if (!navigator.geolocation) {
            setGeoError("Geolocation is not supported by your browser.");
            return;
        }
        setLocatingGps(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setLocatingGps(false);
                placePinAt(pos.coords.latitude, pos.coords.longitude, true);
            },
            (err) => {
                setLocatingGps(false);
                if (err.code === err.PERMISSION_DENIED) {
                    setGeoError(
                        "Location permission was denied. Please search your address or click on the map to drop a pin."
                    );
                } else if (err.code === err.POSITION_UNAVAILABLE) {
                    setGeoError(
                        "Current GPS position is unavailable. Search your address or place a pin on the map."
                    );
                } else {
                    setGeoError(
                        "Location request timed out. Please search or click on the map."
                    );
                }
            },
            { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 }
        );
    };

    const handleConfirm = () => {
        if (typeof selectedLat !== "number" || typeof selectedLng !== "number") {
            setGeoError(
                "Please select a location via search, current location, or clicking the map before confirming."
            );
            return;
        }
        const effectiveFormatted =
            formattedAddress.trim() ||
            [addressLine, city, pinCode].filter(Boolean).join(", ");
        if (!effectiveFormatted || effectiveFormatted.length < 5) {
            setGeoError("Please ensure a valid formatted address is selected.");
            return;
        }
        onConfirmLocation({
            formattedAddress: effectiveFormatted,
            addressLine: addressLine.trim() || effectiveFormatted,
            city: city.trim() || "Kolkata",
            pinCode: /^\d{6}$/.test(pinCode.trim()) ? pinCode.trim() : "",
            latitude: selectedLat,
            longitude: selectedLng,
            placeId,
        });
    };

    return (
        <div
            className="rounded-2xl border border-[#C6A56B]/40 bg-white dark:bg-[#101F30] p-4 sm:p-5 space-y-4 shadow-sm"
            aria-label="Google Maps Service Location Picker"
        >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                <div>
                    <h4 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#C6A56B]" />
                        <span>{title}</span>
                    </h4>
                    <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                        {subtitle}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={locatingGps}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs font-bold transition-colors disabled:opacity-60"
                >
                    {locatingGps ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                        <Navigation className="w-3.5 h-3.5" />
                    )}
                    <span>{locatingGps ? "Detecting GPS..." : "Use Current Location"}</span>
                </button>
            </div>

            {mapsError && (
                <div
                    role="alert"
                    className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2"
                >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>{mapsError}</span>
                </div>
            )}

            {geoError && (
                <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
                >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{geoError}</span>
                </div>
            )}

            {/* Places Autocomplete Search */}
            <div className="relative">
                <label htmlFor="gmaps-place-search" className="sr-only">
                    Search address or landmark
                </label>
                <div className="relative">
                    <Search className="w-4 h-4 text-[#83918D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        id="gmaps-place-search"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                            mapsStatus === "ready"
                                ? "Search building, street, locality, or landmark..."
                                : "Search unavailable — use manual address fields below"
                        }
                        disabled={mapsStatus !== "ready"}
                        aria-autocomplete="list"
                        aria-expanded={suggestions.length > 0}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B] disabled:opacity-60"
                    />
                    {searchingPlaces && (
                        <Loader2 className="w-4 h-4 text-[#C6A56B] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
                    )}
                </div>

                {suggestions.length > 0 && (
                    <ul
                        role="listbox"
                        aria-label="Address suggestions"
                        className="absolute z-30 mt-1 w-full rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-lg max-h-56 overflow-y-auto divide-y divide-[#E9E5DD] dark:divide-[#1E344F]"
                    >
                        {suggestions.map((s) => (
                            <li key={s.placeId || s.text}>
                                <button
                                    type="button"
                                    role="option"
                                    aria-selected={false}
                                    onClick={() => void handleSelectSuggestion(s)}
                                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#FAF8F5] dark:hover:bg-[#182C43] transition-colors flex items-start gap-2.5"
                                >
                                    <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <span className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                            {s.text}
                                        </span>
                                        {s.secondaryText && (
                                            <span className="block text-[11px] text-[#576561] dark:text-[#B3C1BD] truncate">
                                                {s.secondaryText}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Interactive Map Container */}
            <div className="relative rounded-xl overflow-hidden border border-[#E9E5DD] dark:border-[#1E344F] bg-[#F8F6F1] dark:bg-[#0A1420] h-64 sm:h-72">
                <div ref={mapContainerRef} className="w-full h-full" />
                {mapsStatus === "loading" && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#F8F6F1]/80 dark:bg-[#0A1420]/80 text-xs font-semibold text-[#576561] dark:text-[#B3C1BD] gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                        <span>Loading interactive Google Map...</span>
                    </div>
                )}
            </div>

            {/* Selected Location Preview */}
            {typeof selectedLat === "number" && typeof selectedLng === "number" && (
                <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#C6A56B]/30 text-xs space-y-1">
                    <span className="text-[10px] font-bold uppercase text-[#9E7F46] dark:text-[#C6A56B] block">
                        Selected Pin Coordinates
                    </span>
                    <p className="font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                        {formattedAddress || "Pin placed on map"}
                    </p>
                    <p className="font-mono text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                        Lat: {selectedLat}, Lng: {selectedLng}
                        {placeId ? ` • Place ID: ${placeId}` : ""}
                    </p>
                </div>
            )}

            {/* Confirm / Close Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#576561] dark:text-[#B3C1BD] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]"
                    >
                        Cancel
                    </button>
                )}
                <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={typeof selectedLat !== "number" || typeof selectedLng !== "number"}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#101F30] text-xs font-extrabold shadow-xs transition-colors disabled:opacity-50"
                >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{confirmLabel}</span>
                </button>
            </div>
        </div>
    );
};

export default GoogleMapsLocationPicker;
