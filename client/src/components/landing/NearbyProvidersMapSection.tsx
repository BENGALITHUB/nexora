import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    AlertCircle,
    CheckCircle2,
    Compass,
    MapPin,
    Navigation,
    RefreshCw,
    ShieldCheck,
    SlidersHorizontal,
    Star,
} from "lucide-react";
import { env } from "../../config/environment";
import { getGoogleMaps, loadGoogleMapsApi } from "../../utils/googleMapsLoader";
import type { ConfirmedGoogleLocation } from "../customer/GoogleMapsLocationPicker";
import type { PublicNearbyProvider } from "../../features/public/publicDiscoveryApi";

interface NearbyProvidersMapSectionProps {
    confirmedLocation: ConfirmedGoogleLocation;
    serviceQuery: string;
    radiusKm: 5 | 10 | 20;
    onRadiusChange: (radius: 5 | 10 | 20) => void;
    onChangeLocationClick: () => void;
    providers: PublicNearbyProvider[];
    loading: boolean;
    error: string | null;
    onRetry: () => void;
    onBookProvider: (provider: PublicNearbyProvider) => void;
}

const RADIUS_OPTIONS: Array<5 | 10 | 20> = [5, 10, 20];

function buildCustomerPinIcon(gmaps: any) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="48" viewBox="0 0 40 48">
      <circle cx="20" cy="20" r="18" fill="#101F30" fill-opacity="0.14"/>
      <path d="M20 4C12.82 4 7 9.82 7 17c0 9.4 13 24 13 24s13-14.6 13-24c0-7.18-5.82-13-13-13z" fill="#101F30" stroke="#C6A56B" stroke-width="2.5"/>
      <circle cx="20" cy="17" r="5.5" fill="#C6A56B"/>
      <circle cx="20" cy="17" r="2.2" fill="#101F30"/>
    </svg>`;
    return {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
        scaledSize: new gmaps.Size(38, 46),
        anchor: new gmaps.Point(19, 41),
    };
}

function buildProviderPinIcon(gmaps: any, isSelected: boolean, isAvailable: boolean) {
    const width = isSelected ? 40 : 32;
    const height = isSelected ? 48 : 38;
    const fill = isSelected ? "#C6A56B" : isAvailable ? "#16866A" : "#475569";
    const stroke = isSelected ? "#101F30" : "#FFFFFF";
    const inner = isSelected ? "#101F30" : "#FFFFFF";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="48" viewBox="0 0 40 48">
      <path d="M20 3C12.27 3 6 9.27 6 17c0 10.2 14 26 14 26s14-15.8 14-26c0-7.73-6.27-14-14-14z" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
      <circle cx="20" cy="17" r="5.5" fill="${inner}"/>
    </svg>`;
    return {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
        scaledSize: new gmaps.Size(width, height),
        anchor: new gmaps.Point(width / 2, height - 3),
    };
}

function formatReviewLabel(count: number): string {
    return count === 1 ? "1 review" : `${count} reviews`;
}

export const NearbyProvidersMapSection: React.FC<NearbyProvidersMapSectionProps> = ({
    confirmedLocation,
    serviceQuery,
    radiusKm,
    onRadiusChange,
    onChangeLocationClick,
    providers,
    loading,
    error,
    onRetry,
    onBookProvider,
}) => {
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<any>(null);
    const customerMarkerRef = useRef<any>(null);
    const radiusCircleRef = useRef<any>(null);
    const providerMarkersRef = useRef<Map<string, any>>(new Map());
    const infoWindowRef = useRef<any>(null);

    const [mapsReady, setMapsReady] = useState(false);
    const [mapsLoadError, setMapsLoadError] = useState<string | null>(null);
    const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
    const [availableOnly, setAvailableOnly] = useState(false);
    const [minRating4, setMinRating4] = useState(false);

    const filteredProviders = useMemo(() => {
        return providers.filter((p) => {
            if (availableOnly && !p.isAvailable) return false;
            if (minRating4 && p.rating < 4) return false;
            return true;
        });
    }, [providers, availableOnly, minRating4]);

    const selectedProvider = useMemo(
        () =>
            filteredProviders.find((p) => p.id === selectedProviderId) ||
            filteredProviders[0] ||
            null,
        [filteredProviders, selectedProviderId]
    );

    useEffect(() => {
        if (
            selectedProviderId &&
            !filteredProviders.some((p) => p.id === selectedProviderId)
        ) {
            setSelectedProviderId(filteredProviders[0]?.id ?? null);
        } else if (!selectedProviderId && filteredProviders.length > 0) {
            setSelectedProviderId(filteredProviders[0].id);
        }
    }, [filteredProviders, selectedProviderId]);

    useEffect(() => {
        const apiKey = env.VITE_GOOGLE_MAPS_API_KEY?.trim();
        if (!apiKey) {
            setMapsLoadError(
                "Google Maps API key is not configured. Showing verified provider list."
            );
            return;
        }
        let active = true;
        loadGoogleMapsApi(apiKey)
            .then(() => {
                if (!active) return;
                setMapsReady(true);
                setMapsLoadError(null);
            })
            .catch((err) => {
                if (!active) return;
                setMapsLoadError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load interactive Google Map."
                );
            });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!mapsReady || !mapContainerRef.current) return;
        const gmaps = getGoogleMaps();
        if (!gmaps) return;

        const center = {
            lat: confirmedLocation.latitude,
            lng: confirmedLocation.longitude,
        };

        if (!mapInstanceRef.current) {
            mapInstanceRef.current = new gmaps.Map(mapContainerRef.current, {
                center,
                zoom: radiusKm === 5 ? 13 : radiusKm === 10 ? 12 : 11,
                mapTypeControl: false,
                streetViewControl: false,
                fullscreenControl: true,
                styles: [
                    {
                        featureType: "poi.business",
                        stylers: [{ visibility: "off" }],
                    },
                ],
            });
            infoWindowRef.current = new gmaps.InfoWindow();
        } else {
            mapInstanceRef.current.panTo(center);
        }

        if (customerMarkerRef.current) {
            customerMarkerRef.current.setMap(null);
        }
        customerMarkerRef.current = new gmaps.Marker({
            position: center,
            map: mapInstanceRef.current,
            title: "Your Selected Service Location",
            icon: buildCustomerPinIcon(gmaps),
            zIndex: 120,
        });

        if (radiusCircleRef.current) {
            radiusCircleRef.current.setMap(null);
        }
        radiusCircleRef.current = new gmaps.Circle({
            map: mapInstanceRef.current,
            center,
            radius: radiusKm * 1000,
            fillColor: "#C6A56B",
            fillOpacity: 0.12,
            strokeColor: "#9A7A42",
            strokeOpacity: 0.65,
            strokeWeight: 1.75,
        });

        // Clear old provider markers
        providerMarkersRef.current.forEach((marker) => marker.setMap(null));
        providerMarkersRef.current.clear();

        const bounds = new gmaps.LatLngBounds();
        bounds.extend(center);

        filteredProviders.forEach((provider) => {
            const pos = {
                lat: provider.coordinates.lat,
                lng: provider.coordinates.lng,
            };
            bounds.extend(pos);
            const isSelected = provider.id === selectedProvider?.id;
            const marker = new gmaps.Marker({
                position: pos,
                map: mapInstanceRef.current,
                title: provider.organizationName,
                icon: buildProviderPinIcon(gmaps, isSelected, provider.isAvailable),
                zIndex: isSelected ? 110 : 60,
            });

            marker.addListener("click", () => {
                setSelectedProviderId(provider.id);
                if (infoWindowRef.current) {
                    const container = document.createElement("div");
                    container.style.fontFamily = "'Manrope', system-ui, -apple-system, sans-serif";
                    container.style.padding = "2px 4px 4px 4px";
                    container.style.minWidth = "220px";
                    container.style.maxWidth = "260px";

                    const badgeRow = document.createElement("div");
                    badgeRow.style.display = "flex";
                    badgeRow.style.alignItems = "center";
                    badgeRow.style.justifyContent = "space-between";
                    badgeRow.style.gap = "6px";
                    badgeRow.style.marginBottom = "6px";

                    const verifiedBadge = document.createElement("span");
                    verifiedBadge.style.display = "inline-flex";
                    verifiedBadge.style.alignItems = "center";
                    verifiedBadge.style.background = "rgba(22, 134, 106, 0.12)";
                    verifiedBadge.style.color = "#136F57";
                    verifiedBadge.style.fontSize = "10px";
                    verifiedBadge.style.fontWeight = "800";
                    verifiedBadge.style.padding = "2px 8px";
                    verifiedBadge.style.borderRadius = "999px";
                    verifiedBadge.style.letterSpacing = "0.04em";
                    verifiedBadge.textContent = "✓ KYC VERIFIED";

                    const statusBadge = document.createElement("span");
                    statusBadge.style.fontSize = "10px";
                    statusBadge.style.fontWeight = "700";
                    statusBadge.style.color = provider.isAvailable ? "#136F57" : "#64748B";
                    statusBadge.textContent = provider.isAvailable ? "● Available" : "● Scheduled";

                    badgeRow.appendChild(verifiedBadge);
                    badgeRow.appendChild(statusBadge);

                    const title = document.createElement("div");
                    title.style.fontWeight = "800";
                    title.style.fontSize = "15px";
                    title.style.lineHeight = "1.25";
                    title.style.color = "#101F30";
                    title.textContent = provider.organizationName;

                    const meta = document.createElement("div");
                    meta.style.fontSize = "12px";
                    meta.style.color = "#576561";
                    meta.style.marginTop = "3px";
                    meta.style.fontWeight = "600";
                    meta.textContent = `${provider.primaryCategory} • ${provider.distanceKm} km away`;

                    const ratingLine = document.createElement("div");
                    ratingLine.style.fontSize = "12px";
                    ratingLine.style.color = "#8A6B35";
                    ratingLine.style.fontWeight = "700";
                    ratingLine.style.marginTop = "6px";
                    ratingLine.textContent =
                        provider.reviewCount > 0
                            ? `★ ${provider.rating.toFixed(1)} (${formatReviewLabel(provider.reviewCount)}) • Covers ${provider.serviceRadiusKm} km`
                            : `New Verified Org • Covers ${provider.serviceRadiusKm} km`;

                    const actionBtn = document.createElement("button");
                    actionBtn.type = "button";
                    actionBtn.textContent = "Book Now →";
                    actionBtn.style.marginTop = "10px";
                    actionBtn.style.width = "100%";
                    actionBtn.style.padding = "7px 12px";
                    actionBtn.style.borderRadius = "999px";
                    actionBtn.style.border = "none";
                    actionBtn.style.background = "#101F30";
                    actionBtn.style.color = "#FFFFFF";
                    actionBtn.style.fontSize = "12px";
                    actionBtn.style.fontWeight = "800";
                    actionBtn.style.cursor = "pointer";
                    actionBtn.addEventListener("click", () => onBookProvider(provider));

                    container.appendChild(badgeRow);
                    container.appendChild(title);
                    container.appendChild(meta);
                    container.appendChild(ratingLine);
                    container.appendChild(actionBtn);
                    infoWindowRef.current.setContent(container);
                    infoWindowRef.current.open(mapInstanceRef.current, marker);
                }
            });

            providerMarkersRef.current.set(provider.id, marker);
        });

        if (filteredProviders.length > 0) {
            mapInstanceRef.current.fitBounds(bounds, { top: 40, right: 40, bottom: 40, left: 40 });
        } else {
            mapInstanceRef.current.setCenter(center);
            mapInstanceRef.current.setZoom(radiusKm === 5 ? 13 : radiusKm === 10 ? 12 : 11);
        }
    }, [mapsReady, confirmedLocation, radiusKm, filteredProviders, selectedProvider?.id]);

    const handleSelectFromList = (provider: PublicNearbyProvider) => {
        setSelectedProviderId(provider.id);
        const marker = providerMarkersRef.current.get(provider.id);
        if (mapInstanceRef.current && marker) {
            mapInstanceRef.current.panTo({
                lat: provider.coordinates.lat,
                lng: provider.coordinates.lng,
            });
            const gmaps = getGoogleMaps();
            if (gmaps?.event) {
                gmaps.event.trigger(marker, "click");
            }
        }
    };

    return (
        <section
            id="nearby-providers"
            aria-labelledby="nearby-providers-heading"
            className="border-y border-[#101F30]/10 bg-[#FBF9F5] py-14 sm:py-16"
        >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                {/* Header & Controls */}
                <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <div className="inline-flex items-center gap-2 rounded-full border border-[#C6A56B]/35 bg-[#FFFBF2] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#8A6B35]">
                            <Compass size={13} aria-hidden="true" />
                            Live Geospatial Discovery
                        </div>
                        <h2
                            id="nearby-providers-heading"
                            className="mt-3 font-['Cormorant_Garamond',Georgia,serif] text-3xl font-semibold text-[#101F30] sm:text-4xl"
                        >
                            Find Nearby Service Providers
                        </h2>
                        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-[#576561]">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#101F30]">
                                <MapPin size={14} className="text-[#C6A56B]" />
                                {confirmedLocation.formattedAddress}
                            </span>
                            <button
                                type="button"
                                onClick={onChangeLocationClick}
                                className="font-bold text-[#8A6B35] underline underline-offset-4 hover:text-[#101F30]"
                            >
                                Change Location
                            </button>
                            {serviceQuery.trim() ? (
                                <span className="rounded-full bg-[#101F30]/6 px-2.5 py-0.5 text-xs font-semibold text-[#101F30]">
                                    Service: {serviceQuery}
                                </span>
                            ) : null}
                        </p>
                    </div>

                    {/* Radius & Quick Filters */}
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div
                            role="group"
                            aria-label="Search radius"
                            className="inline-flex items-center rounded-full border border-[#101F30]/12 bg-white p-1 shadow-xs"
                        >
                            <span className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#576561]">
                                Radius
                            </span>
                            {RADIUS_OPTIONS.map((option) => (
                                <button
                                    key={option}
                                    type="button"
                                    onClick={() => onRadiusChange(option)}
                                    className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                                        radiusKm === option
                                            ? "bg-[#101F30] text-white shadow-xs"
                                            : "text-[#576561] hover:text-[#101F30]"
                                    }`}
                                >
                                    {option} km
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => setAvailableOnly((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                                availableOnly
                                    ? "border-[#16866A] bg-[#16866A]/10 text-[#136F57]"
                                    : "border-[#101F30]/12 bg-white text-[#576561] hover:border-[#101F30]/30"
                            }`}
                        >
                            <CheckCircle2 size={13} />
                            Available Now
                        </button>

                        <button
                            type="button"
                            onClick={() => setMinRating4((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                                minRating4
                                    ? "border-[#C6A56B] bg-[#FFF8E8] text-[#8A6B35]"
                                    : "border-[#101F30]/12 bg-white text-[#576561] hover:border-[#101F30]/30"
                            }`}
                        >
                            <SlidersHorizontal size={13} />
                            4.0★ &amp; Up
                        </button>
                    </div>
                </div>

                {/* Error Banner */}
                {error && (
                    <div
                        role="alert"
                        className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#A93636]/25 bg-[#FFF5F5] px-4 py-3 text-sm text-[#A93636]"
                    >
                        <span className="flex items-center gap-2 font-semibold">
                            <AlertCircle size={16} />
                            {error}
                        </span>
                        <button
                            type="button"
                            onClick={onRetry}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#A93636] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#8E2A2A]"
                        >
                            <RefreshCw size={12} />
                            Retry Search
                        </button>
                    </div>
                )}

                {/* Map + Synchronized Provider List */}
                <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
                    {/* Interactive Map Column */}
                    <div className="flex flex-col overflow-hidden rounded-3xl border border-[#101F30]/12 bg-white shadow-[0_18px_45px_rgba(16,31,48,0.06)]">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#101F30]/8 px-5 py-3.5">
                            <div className="flex items-center gap-2 text-xs font-bold text-[#101F30]">
                                <Navigation size={14} className="text-[#C6A56B]" />
                                Showing {filteredProviders.length} verified{" "}
                                {filteredProviders.length === 1 ? "organization" : "organizations"} within{" "}
                                {radiusKm} km
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#576561]">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="size-2.5 rounded-full bg-[#101F30] ring-2 ring-[#C6A56B]" />
                                    Your Location
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="size-2.5 rounded-full bg-[#16866A]" />
                                    Provider
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="size-2.5 rounded-full bg-[#C6A56B] ring-1 ring-[#101F30]" />
                                    Selected
                                </span>
                            </div>
                        </div>

                        <div className="relative h-[380px] w-full bg-[#F2EFE9] sm:h-[440px]">
                            {mapsLoadError ? (
                                <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-[#576561]">
                                    <MapPin size={28} className="mb-2 text-[#C6A56B]" />
                                    <p className="font-semibold text-[#101F30]">
                                        Map preview unavailable
                                    </p>
                                    <p className="mt-1 max-w-sm text-xs">{mapsLoadError}</p>
                                </div>
                            ) : (
                                <div ref={mapContainerRef} className="h-full w-full" />
                            )}

                            {loading && (
                                <div className="absolute inset-0 flex items-center justify-center bg-white/75 backdrop-blur-[2px]">
                                    <div className="flex items-center gap-2.5 rounded-full border border-[#101F30]/10 bg-white px-5 py-2.5 text-sm font-bold text-[#101F30] shadow-md">
                                        <RefreshCw size={15} className="animate-spin text-[#C6A56B]" />
                                        Searching verified providers near you…
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Selected Provider Spotlight Bar */}
                        {selectedProvider && (
                            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#101F30]/10 bg-[#101F30] px-5 py-4 text-white">
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="truncate text-base font-bold">
                                            {selectedProvider.organizationName}
                                        </span>
                                        <span className="inline-flex items-center gap-1 rounded-full bg-[#16866A]/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6EE7B7]">
                                            <ShieldCheck size={11} />
                                            KYC Verified
                                        </span>
                                    </div>
                                    <p className="mt-0.5 text-xs text-white/75">
                                        {selectedProvider.primaryCategory} • {selectedProvider.distanceKm} km away •{" "}
                                        {selectedProvider.publicAreaLabel}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onBookProvider(selectedProvider)}
                                    className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-[#C6A56B] px-5 text-xs font-extrabold text-[#101F30] transition hover:bg-[#D4B67D]"
                                >
                                    Book Now
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Synchronized Provider Cards List */}
                    <div className="flex max-h-[540px] flex-col gap-3 overflow-y-auto pr-1">
                        {!loading && filteredProviders.length === 0 ? (
                            <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-3xl border border-dashed border-[#101F30]/20 bg-white p-8 text-center">
                                <Compass size={32} className="text-[#C6A56B]" />
                                <h3 className="mt-3 text-lg font-bold text-[#101F30]">
                                    No serviceable organizations found within {radiusKm} km
                                </h3>
                                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#576561]">
                                    Only active, KYC-verified organizations whose own service coverage includes your selected location are displayed.
                                </p>
                                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                                    {radiusKm < 20 && (
                                        <button
                                            type="button"
                                            onClick={() => onRadiusChange(radiusKm === 5 ? 10 : 20)}
                                            className="rounded-full bg-[#101F30] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#1B314A]"
                                        >
                                            Expand to {radiusKm === 5 ? 10 : 20} km
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={onChangeLocationClick}
                                        className="rounded-full border border-[#101F30]/20 bg-white px-4 py-2 text-xs font-bold text-[#101F30] hover:bg-[#F2EFE9]"
                                    >
                                        Choose Another Location
                                    </button>
                                </div>
                            </div>
                        ) : (
                            filteredProviders.map((provider) => {
                                const isSelected = selectedProvider?.id === provider.id;
                                return (
                                    <article
                                        key={provider.id}
                                        onClick={() => handleSelectFromList(provider)}
                                        className={`group cursor-pointer rounded-2xl border p-4 transition-all ${
                                            isSelected
                                                ? "border-[#C6A56B] bg-gradient-to-br from-[#FFFDF9] to-white shadow-[0_14px_34px_rgba(198,165,107,0.2)] ring-1 ring-[#C6A56B]/30"
                                                : "border-[#101F30]/10 bg-white hover:border-[#101F30]/25 hover:shadow-md"
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex min-w-0 items-start gap-3">
                                                <div
                                                    className={`grid size-10 shrink-0 place-items-center rounded-xl text-xs font-extrabold tracking-tight transition ${
                                                        isSelected
                                                            ? "bg-[#101F30] text-[#C6A56B]"
                                                            : "bg-[#F2EFE9] text-[#101F30] group-hover:bg-[#101F30] group-hover:text-white"
                                                    }`}
                                                >
                                                    {(provider.organizationName || "SP")
                                                        .split(/\s+/)
                                                        .slice(0, 2)
                                                        .map((w) => w.charAt(0).toUpperCase())
                                                        .join("")}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <h3 className="truncate text-base font-extrabold text-[#101F30]">
                                                            {provider.organizationName}
                                                        </h3>
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-[#16866A]/10 px-2 py-0.5 text-[10px] font-bold text-[#16866A]">
                                                            <ShieldCheck size={11} />
                                                            Verified
                                                        </span>
                                                    </div>
                                                    <p className="mt-0.5 text-xs font-semibold text-[#8A6B35]">
                                                        {provider.categories.slice(0, 3).join(" • ")}
                                                        {provider.categories.length > 3
                                                            ? ` +${provider.categories.length - 3}`
                                                            : ""}
                                                    </p>
                                                </div>
                                            </div>
                                            <span
                                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${
                                                    provider.isAvailable
                                                        ? "bg-[#16866A]/12 text-[#136F57]"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                <span
                                                    className={`size-1.5 rounded-full ${
                                                        provider.isAvailable
                                                            ? "bg-[#16866A]"
                                                            : "bg-slate-400"
                                                    }`}
                                                />
                                                {provider.isAvailable ? "Available" : "Scheduled"}
                                            </span>
                                        </div>

                                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#576561]">
                                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8EB] px-2.5 py-0.5 font-bold text-[#101F30]">
                                                <Star size={12} className="fill-[#C6A56B] text-[#C6A56B]" />
                                                {provider.reviewCount > 0
                                                    ? `${provider.rating.toFixed(1)} (${formatReviewLabel(provider.reviewCount)})`
                                                    : "New"}
                                            </span>
                                            <span className="rounded-full bg-[#F2EFE9] px-2.5 py-0.5 font-bold text-[#101F30]">
                                                {provider.distanceKm} km away
                                            </span>
                                            <span className="text-[11px] font-medium">
                                                {provider.completedBookingsCount} jobs done
                                            </span>
                                        </div>

                                        <p className="mt-2 text-[11px] text-[#576561]">
                                            Service Area: <strong className="font-semibold text-[#101F30]">{provider.publicAreaLabel}</strong> (covers up to{" "}
                                            {provider.serviceRadiusKm} km)
                                        </p>

                                        {provider.verifiedSkills.length > 0 && (
                                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                                                {provider.verifiedSkills.slice(0, 3).map((skill) => (
                                                    <span
                                                        key={skill}
                                                        className="rounded-md bg-[#F2EFE9] px-2 py-0.5 text-[10px] font-semibold text-[#101F30]"
                                                    >
                                                        {skill}
                                                    </span>
                                                ))}
                                                {provider.verifiedSkills.length > 3 && (
                                                    <span className="rounded-md bg-[#F2EFE9] px-2 py-0.5 text-[10px] font-semibold text-[#576561]">
                                                        +{provider.verifiedSkills.length - 3} more
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        <div className="mt-3.5 flex items-center justify-between border-t border-[#101F30]/8 pt-3">
                                            <div className="text-xs text-[#576561]">
                                                {provider.startingPrice ? (
                                                    <span>
                                                        Est. visit from{" "}
                                                        <strong className="text-[#101F30]">
                                                            ₹{provider.startingPrice}
                                                        </strong>
                                                    </span>
                                                ) : (
                                                    <span>Transparent quote on booking</span>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onBookProvider(provider);
                                                }}
                                                className="inline-flex min-h-9 items-center justify-center rounded-full bg-[#101F30] px-4 text-xs font-extrabold text-white transition hover:bg-[#1A314A] hover:text-[#C6A56B]"
                                            >
                                                Book Now
                                            </button>
                                        </div>
                                    </article>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
};
