import { env } from "../../config/environment";

export interface PublicNearbyProvider {
    id: string;
    organizationName: string;
    primaryCategory: string;
    categories: string[];
    verifiedSkills: string[];
    rating: number;
    reviewCount: number;
    completedBookingsCount: number;
    serviceRadiusKm: number;
    distanceKm: number;
    city: string;
    publicAreaLabel: string;
    isAvailable: boolean;
    kycVerified: boolean;
    coordinates: {
        lat: number;
        lng: number;
    };
    startingPrice: number | null;
}

export interface NearbyProvidersSearchResponse {
    searchCenter: {
        lat: number;
        lng: number;
        radiusKm: number;
    };
    total: number;
    providers: PublicNearbyProvider[];
}

export async function fetchNearbyPublicProviders(params: {
    lat: number;
    lng: number;
    radiusKm: 5 | 10 | 20;
    service?: string;
    availableNow?: boolean;
    minRating?: number;
    limit?: number;
    signal?: AbortSignal;
}): Promise<NearbyProvidersSearchResponse> {
    const search = new URLSearchParams({
        lat: String(params.lat),
        lng: String(params.lng),
        radiusKm: String(params.radiusKm),
    });

    if (params.service && params.service.trim()) {
        search.set("service", params.service.trim());
    }
    if (params.availableNow) {
        search.set("availableNow", "true");
    }
    if (typeof params.minRating === "number" && params.minRating > 0) {
        search.set("minRating", String(params.minRating));
    }
    if (typeof params.limit === "number") {
        search.set("limit", String(params.limit));
    }

    const res = await fetch(`${env.VITE_API_BASE_URL}/public/providers/nearby?${search.toString()}`, {
        method: "GET",
        headers: {
            "Content-Type": "application/json",
        },
        signal: params.signal,
    });

    const json = (await res.json()) as {
        success?: boolean;
        data?: NearbyProvidersSearchResponse;
        error?: { message?: string };
        message?: string;
    };

    if (!res.ok || !json.success || !json.data) {
        throw new Error(
            json.error?.message || json.message || "Unable to fetch nearby service providers."
        );
    }

    return json.data;
}
