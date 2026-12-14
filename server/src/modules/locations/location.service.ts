import { env } from "../../config/environment.js";
import { ApiError } from "../../utils/apiError.js";
import {
    getPlatformPreferences,
    type DistrictLocationConfig,
} from "../admin/platformPreferences.model.js";

export interface GeoCoordinates {
    lat: number;
    lng: number;
}

export interface SupportedLocationDto {
    id: string;
    name: string;
    state: string;
    pincodes: string[];
    primaryPinCode: string;
    label: string;
    serviceRadiusKm: number;
    coordinates: GeoCoordinates | null;
}

export interface ResolvedLocationDto {
    mode: "gps" | "search" | "pin" | "map" | "manual";
    supported: boolean;
    label: string;
    addressLine: string;
    area: string;
    city: string;
    state: string;
    pinCode: string;
    latitude: number | null;
    longitude: number | null;
    matchedRegion: SupportedLocationDto | null;
    nearestSupported: {
        name: string;
        label: string;
        distanceKm: number;
    } | null;
    mapsConfigured: boolean;
    mapsUnavailable: boolean;
    mapsWarning?: string;
    supportedAreasSummary: string;
    message: string;
}

const REGION_COORDINATES: Record<string, GeoCoordinates> = {
    "loc-coochbehar": { lat: 26.3242, lng: 89.451 },
    "cooch behar sadar": { lat: 26.3242, lng: 89.451 },
    "cooch behar": { lat: 26.3242, lng: 89.451 },
    "loc-dinhata": { lat: 26.1336, lng: 89.4694 },
    dinhata: { lat: 26.1336, lng: 89.4694 },
    "loc-tufanganj": { lat: 26.3168, lng: 89.6697 },
    tufanganj: { lat: 26.3168, lng: 89.6697 },
    "loc-mathabhanga": { lat: 26.3418, lng: 89.2179 },
    mathabhanga: { lat: 26.3418, lng: 89.2179 },
    "loc-mekhliganj": { lat: 26.3536, lng: 88.9103 },
    mekhliganj: { lat: 26.3536, lng: 88.9103 },
    "loc-haldibari": { lat: 26.3396, lng: 88.7867 },
    haldibari: { lat: 26.3396, lng: 88.7867 },
};

const PIN_TO_COORDINATES: Record<string, GeoCoordinates> = {
    "736101": { lat: 26.3242, lng: 89.451 },
    "736170": { lat: 26.3242, lng: 89.451 },
    "736135": { lat: 26.1336, lng: 89.4694 },
    "736176": { lat: 26.1336, lng: 89.4694 },
    "736159": { lat: 26.3168, lng: 89.6697 },
    "736160": { lat: 26.3168, lng: 89.6697 },
    "736146": { lat: 26.3418, lng: 89.2179 },
    "736157": { lat: 26.3418, lng: 89.2179 },
    "735304": { lat: 26.3536, lng: 88.9103 },
    "735301": { lat: 26.3536, lng: 88.9103 },
    "735122": { lat: 26.3396, lng: 88.7867 },
};

export function resolveKnownCoordinates(hint?: {
    latitude?: number | null;
    longitude?: number | null;
    pinCode?: string | null;
    city?: string | null;
    district?: string | null;
    area?: string | null;
    locationLabel?: string | null;
}): GeoCoordinates | null {
    if (!hint) return null;
    if (
        typeof hint.latitude === "number" &&
        typeof hint.longitude === "number" &&
        !Number.isNaN(hint.latitude) &&
        !Number.isNaN(hint.longitude)
    ) {
        return { lat: hint.latitude, lng: hint.longitude };
    }

    const combinedText = [hint.locationLabel, hint.city, hint.district, hint.area]
        .filter(Boolean)
        .join(" ");

    const extractedPin =
        hint.pinCode?.trim() || combinedText.match(/\b(\d{6})\b/)?.[1] || "";
    if (extractedPin && PIN_TO_COORDINATES[extractedPin]) {
        return PIN_TO_COORDINATES[extractedPin];
    }

    const lower = combinedText.toLowerCase();
    for (const [key, coords] of Object.entries(REGION_COORDINATES)) {
        if (!key.startsWith("loc-") && lower.includes(key)) {
            return coords;
        }
    }
    return null;
}

function resolveDistrictCoordinates(district: DistrictLocationConfig): GeoCoordinates | null {
    return (
        REGION_COORDINATES[district.id.toLowerCase()] ||
        REGION_COORDINATES[district.name.toLowerCase()] ||
        null
    );
}

function toLocationDto(d: DistrictLocationConfig): SupportedLocationDto {
    const pincodes = Array.isArray(d.pincodes) ? d.pincodes : [];
    const primaryPinCode = pincodes[0] || "";
    return {
        id: d.id,
        name: d.name,
        state: d.state,
        pincodes,
        primaryPinCode,
        label: primaryPinCode ? `${d.name} (${primaryPinCode})` : d.name,
        serviceRadiusKm: d.serviceRadiusKm,
        coordinates: resolveDistrictCoordinates(d),
    };
}

export function haversineDistanceKm(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function isValidLatLng(lat: unknown, lng: unknown): lat is number {
    return (
        typeof lat === "number" &&
        typeof lng === "number" &&
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180 &&
        !(lat === 0 && lng === 0)
    );
}

export interface ProviderServiceAreaValidationResult {
    serviceable: boolean;
    distanceKm: number;
    travelRadiusKm: number;
}

export function validateProviderServiceArea(
    provider: {
        location?: { latitude?: number | null; longitude?: number | null } | null;
        providerProfile?: {
            coordinates?: { coordinates?: unknown } | null;
            workingLocation?: { coordinates?: unknown } | null;
            travelRadiusKm?: number | null;
        } | null;
    },
    customerLocation: {
        latitude?: number | null;
        longitude?: number | null;
    }
): ProviderServiceAreaValidationResult {
    const pp = provider.providerProfile || {};
    const workingCoordsRaw = pp.coordinates?.coordinates ?? pp.workingLocation?.coordinates;

    let provCoords: GeoCoordinates | null = null;
    if (Array.isArray(workingCoordsRaw) && workingCoordsRaw.length >= 2) {
        const [lng, lat] = workingCoordsRaw;
        if (isValidLatLng(lat, lng)) {
            provCoords = { lat, lng };
        }
    }
    if (!provCoords && provider.location) {
        const { latitude, longitude } = provider.location;
        if (isValidLatLng(latitude, longitude) && typeof latitude === "number" && typeof longitude === "number") {
            provCoords = { lat: latitude, lng: longitude };
        }
    }
    if (!provCoords) {
        throw new ApiError(
            422,
            "PROVIDER_LOCATION_NOT_CONFIGURED",
            "Selected provider has not configured a valid working location."
        );
    }

    const travelRadiusKm = pp.travelRadiusKm;
    if (
        typeof travelRadiusKm !== "number" ||
        !Number.isFinite(travelRadiusKm) ||
        travelRadiusKm <= 0
    ) {
        throw new ApiError(
            422,
            "PROVIDER_RADIUS_NOT_CONFIGURED",
            "Selected provider has not configured a valid service radius."
        );
    }

    const custLat = customerLocation.latitude;
    const custLng = customerLocation.longitude;
    if (custLat === undefined || custLat === null || custLng === undefined || custLng === null) {
        throw new ApiError(
            400,
            "INCOMPLETE_LOCATION",
            "Please select a valid service location with coordinates."
        );
    }
    if (!isValidLatLng(custLat, custLng)) {
        throw new ApiError(
            400,
            "INVALID_COORDINATES",
            "Invalid customer location coordinates."
        );
    }

    const distanceKm = haversineDistanceKm(provCoords.lat, provCoords.lng, custLat, custLng);
    if (distanceKm > travelRadiusKm) {
        throw new ApiError(
            422,
            "SERVICE_AREA_NOT_COVERED",
            "This area is not serviceable, try another location."
        );
    }

    return {
        serviceable: true,
        distanceKm,
        travelRadiusKm,
    };
}

async function reverseGeocodeWithGoogle(
    latitude: number,
    longitude: number
): Promise<{
    formattedAddress?: string;
    area?: string;
    city?: string;
    state?: string;
    pinCode?: string;
    mapsUnavailable: boolean;
    mapsWarning?: string;
}> {
    const apiKey = env.GOOGLE_MAPS_API_KEY?.trim();
    if (!apiKey) {
        return {
            mapsUnavailable: false,
        };
    }

    try {
        const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
            `${latitude},${longitude}`
        )}&key=${encodeURIComponent(apiKey)}`;
        const response = await fetch(url, {
            signal: AbortSignal.timeout(4000),
        });
        if (!response.ok) {
            return {
                mapsUnavailable: true,
                mapsWarning:
                    "External Maps geocoding is temporarily unavailable. Location was checked against configured service coverage.",
            };
        }
        const payload = (await response.json()) as {
            status?: string;
            results?: Array<{
                formatted_address?: string;
                address_components?: Array<{ long_name: string; types: string[] }>;
            }>;
        };
        if (payload.status !== "OK" || !payload.results?.length) {
            return {
                mapsUnavailable: payload.status !== "ZERO_RESULTS",
                mapsWarning:
                    payload.status === "ZERO_RESULTS"
                        ? undefined
                        : "External Maps geocoding failed. Location was checked against configured service coverage.",
            };
        }
        const top = payload.results[0];
        const findComponent = (type: string) =>
            top.address_components?.find((c) => c.types.includes(type))?.long_name;
        return {
            formattedAddress: top.formatted_address,
            area:
                findComponent("sublocality_level_1") ||
                findComponent("sublocality") ||
                findComponent("neighborhood"),
            city:
                findComponent("locality") ||
                findComponent("administrative_area_level_2"),
            state: findComponent("administrative_area_level_1"),
            pinCode: findComponent("postal_code"),
            mapsUnavailable: false,
        };
    } catch {
        return {
            mapsUnavailable: true,
            mapsWarning:
                "External Maps geocoding timed out. Location was verified using NEXORA regional coordinates.",
        };
    }
}

export class LocationService {
    async listSupportedRegions(): Promise<SupportedLocationDto[]> {
        const prefs = await getPlatformPreferences();
        const active = (prefs.locations?.supportedDistricts || []).filter((d) => d.active);
        return active.map(toLocationDto);
    }

    async searchSupportedLocations(rawQuery: string): Promise<{
        query: string;
        supported: boolean;
        results: SupportedLocationDto[];
        supportedAreasSummary: string;
        message: string;
    }> {
        const query = rawQuery.trim();
        const regions = await this.listSupportedRegions();
        const supportedAreasSummary = regions.map((r) => r.name).join(", ");
        const needle = query.toLowerCase();

        const results = needle
            ? regions.filter(
                  (r) =>
                      r.name.toLowerCase().includes(needle) ||
                      r.state.toLowerCase().includes(needle) ||
                      r.label.toLowerCase().includes(needle) ||
                      r.pincodes.some((pin) => pin.includes(needle))
              )
            : regions;

        return {
            query,
            supported: results.length > 0,
            results,
            supportedAreasSummary,
            message:
                results.length > 0
                    ? `${results.length} supported service area${results.length === 1 ? "" : "s"} found.`
                    : `NEXORA services are currently not available in "${query}". Supported areas: ${
                          supportedAreasSummary || "None configured"
                      }.`,
        };
    }

    async checkPinCodeSupport(pinCode: string): Promise<ResolvedLocationDto> {
        const cleanPin = pinCode.trim();
        if (!/^\d{6}$/.test(cleanPin)) {
            throw new ApiError(
                400,
                "INVALID_PIN_CODE",
                "Enter a valid 6-digit Indian PIN code."
            );
        }

        const regions = await this.listSupportedRegions();
        const supportedAreasSummary = regions.map((r) => r.name).join(", ");
        const matched = regions.find((r) => r.pincodes.includes(cleanPin)) || null;
        const mapsConfigured = Boolean(env.GOOGLE_MAPS_API_KEY?.trim());

        const isValidIndianPin = /^[1-9]\d{5}$/.test(cleanPin);

        if (matched) {
            return {
                mode: "pin",
                supported: true,
                label: `${matched.name} (${cleanPin})`,
                addressLine: "",
                area: matched.name,
                city: matched.name,
                state: matched.state,
                pinCode: cleanPin,
                latitude: matched.coordinates?.lat ?? null,
                longitude: matched.coordinates?.lng ?? null,
                matchedRegion: matched,
                nearestSupported: null,
                mapsConfigured,
                mapsUnavailable: false,
                supportedAreasSummary,
                message: `Service is available in ${matched.name} (${cleanPin}) within ${matched.serviceRadiusKm} km coverage.`,
            };
        }

        if (isValidIndianPin) {
            return {
                mode: "pin",
                supported: true,
                label: `PIN ${cleanPin}`,
                addressLine: "",
                area: "",
                city: "",
                state: "",
                pinCode: cleanPin,
                latitude: null,
                longitude: null,
                matchedRegion: null,
                nearestSupported: null,
                mapsConfigured,
                mapsUnavailable: false,
                supportedAreasSummary,
                message: `PIN code ${cleanPin} is serviceable across India.`,
            };
        }

        return {
            mode: "pin",
            supported: false,
            label: `PIN ${cleanPin}`,
            addressLine: "",
            area: "",
            city: "",
            state: "",
            pinCode: cleanPin,
            latitude: null,
            longitude: null,
            matchedRegion: null,
            nearestSupported: null,
            mapsConfigured,
            mapsUnavailable: false,
            supportedAreasSummary,
            message: `NEXORA service is not yet available for PIN code ${cleanPin}. Supported areas: ${
                supportedAreasSummary || "None configured"
            }.`,
        };
    }

    async resolveLocation(input: {
        mode: "gps" | "search" | "pin" | "map" | "manual";
        latitude?: number;
        longitude?: number;
        pinCode?: string;
        query?: string;
        addressLine?: string;
        area?: string;
        city?: string;
        state?: string;
    }): Promise<ResolvedLocationDto> {
        const regions = await this.listSupportedRegions();
        const supportedAreasSummary = regions.map((r) => r.name).join(", ");
        const mapsConfigured = Boolean(env.GOOGLE_MAPS_API_KEY?.trim());

        if (input.mode === "pin" && input.pinCode) {
            return this.checkPinCodeSupport(input.pinCode);
        }

        if (input.mode === "search" && input.query) {
            const searchRes = await this.searchSupportedLocations(input.query);
            const top = searchRes.results[0] || null;
            return {
                mode: "search",
                supported: Boolean(top),
                label: top ? top.label : input.query.trim(),
                addressLine: "",
                area: top ? top.name : input.query.trim(),
                city: top ? top.name : input.query.trim(),
                state: top ? top.state : "",
                pinCode: top ? top.primaryPinCode : "",
                latitude: top?.coordinates?.lat ?? null,
                longitude: top?.coordinates?.lng ?? null,
                matchedRegion: top,
                nearestSupported: null,
                mapsConfigured,
                mapsUnavailable: false,
                supportedAreasSummary,
                message: searchRes.message,
            };
        }

        if (
            (input.mode === "gps" || input.mode === "map") &&
            typeof input.latitude === "number" &&
            typeof input.longitude === "number"
        ) {
            const geocoded = await reverseGeocodeWithGoogle(input.latitude, input.longitude);
            const pinToCheck = input.pinCode || geocoded.pinCode || "";

            let nearest: {
                region: SupportedLocationDto;
                distanceKm: number;
            } | null = null;
            let matchedByCoords: SupportedLocationDto | null = null;

            for (const reg of regions) {
                if (!reg.coordinates) continue;
                const dist = haversineDistanceKm(
                    input.latitude,
                    input.longitude,
                    reg.coordinates.lat,
                    reg.coordinates.lng
                );
                if (!nearest || dist < nearest.distanceKm) {
                    nearest = { region: reg, distanceKm: dist };
                }
                if (dist <= reg.serviceRadiusKm) {
                    if (
                        !matchedByCoords ||
                        dist <
                            haversineDistanceKm(
                                input.latitude,
                                input.longitude,
                                matchedByCoords.coordinates!.lat,
                                matchedByCoords.coordinates!.lng
                            )
                    ) {
                        matchedByCoords = reg;
                    }
                }
            }

            const matchedByPin = pinToCheck
                ? regions.find((r) => r.pincodes.includes(pinToCheck)) || null
                : null;
            const matchedRegion = matchedByPin || matchedByCoords;
            const isWithinIndia =
                input.latitude >= 6.0 &&
                input.latitude <= 37.5 &&
                input.longitude >= 68.0 &&
                input.longitude <= 97.5;
            const supported = Boolean(matchedRegion) || isWithinIndia;

            const city =
                geocoded.city ||
                input.city ||
                matchedRegion?.name ||
                "";
            const state =
                geocoded.state ||
                input.state ||
                matchedRegion?.state ||
                "";
            const finalPin =
                pinToCheck || matchedRegion?.primaryPinCode || "";

            const label = matchedRegion
                ? finalPin
                    ? `${matchedRegion.name} (${finalPin})`
                    : matchedRegion.label
                : city && finalPin
                ? `${city} (${finalPin})`
                : city
                ? state
                    ? `${city}, ${state}`
                    : city
                : `Pin (${input.latitude.toFixed(4)}, ${input.longitude.toFixed(4)})`;

            const message = matchedRegion
                ? `Service available in ${label} (${matchedRegion.serviceRadiusKm} km coverage hub).`
                : supported
                ? `Location verified in ${label} (India-wide service coverage).`
                : `Selected coordinates (${input.latitude.toFixed(4)}, ${input.longitude.toFixed(4)}) are outside India service coverage.`;

            return {
                mode: input.mode,
                supported,
                label,
                addressLine:
                    input.addressLine ||
                    geocoded.formattedAddress ||
                    (matchedRegion ? `${matchedRegion.name} Service Zone` : ""),
                area: input.area || geocoded.area || matchedRegion?.name || "",
                city,
                state,
                pinCode: finalPin,
                latitude: input.latitude,
                longitude: input.longitude,
                matchedRegion,
                nearestSupported:
                    !supported && nearest
                        ? {
                              name: nearest.region.name,
                              label: nearest.region.label,
                              distanceKm: nearest.distanceKm,
                          }
                        : null,
                mapsConfigured,
                mapsUnavailable: geocoded.mapsUnavailable,
                mapsWarning: geocoded.mapsWarning,
                supportedAreasSummary,
                message,
            };
        }

        // Manual address mode
        const pin = input.pinCode?.trim() || "";
        const cityInput = input.city?.trim() || "";
        const matchedByPin = pin
            ? regions.find((r) => r.pincodes.includes(pin)) || null
            : null;
        const matchedByCity =
            !pin && cityInput
                ? regions.find(
                      (r) =>
                          r.name.toLowerCase().includes(cityInput.toLowerCase()) ||
                          cityInput.toLowerCase().includes(r.name.toLowerCase())
                  ) || null
                : null;
        const matched = matchedByPin || matchedByCity;

        const effectiveCity = cityInput || matched?.name || "";
        const effectivePin = pin || matched?.primaryPinCode || "";
        const effectiveState = input.state?.trim() || matched?.state || "";
        const label =
            effectiveCity && effectivePin
                ? `${effectiveCity} (${effectivePin})`
                : effectiveCity || (effectivePin ? `PIN ${effectivePin}` : "Custom Location");

        const isValidManualIndiaLocation =
            Boolean(matched) ||
            (/^[1-9]\d{5}$/.test(pin) && Boolean(effectiveCity));

        return {
            mode: "manual",
            supported: isValidManualIndiaLocation,
            label,
            addressLine: input.addressLine?.trim() || "",
            area: input.area?.trim() || "",
            city: effectiveCity,
            state: effectiveState,
            pinCode: effectivePin,
            latitude: matched?.coordinates?.lat ?? null,
            longitude: matched?.coordinates?.lng ?? null,
            matchedRegion: matched,
            nearestSupported: null,
            mapsConfigured,
            mapsUnavailable: false,
            supportedAreasSummary,
            message: matched
                ? `Location verified in ${matched.name} (${effectivePin || matched.primaryPinCode}).`
                : isValidManualIndiaLocation
                ? `Location verified in ${label} (India-wide service coverage).`
                : `Please enter a valid Indian city and 6-digit PIN code for ${label}.`,
        };
    }
}

export const locationService = new LocationService();
