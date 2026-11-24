import { useState, useEffect } from "react";
import { env } from "../config/environment";

// Local fallbacks imported at build time to ensure zero broken assets or layout shifts
import heroFallback from "../assets/landing/nexora-hero.jpg";
import acTechnicianFallback from "../assets/landing/ac-technician.jpg";
import carpenterFallback from "../assets/landing/carpenter.jpg";
import generalHelperFallback from "../assets/landing/general-helper.jpg";
import homeCleaningFallback from "../assets/landing/home-cleaning.jpg";
import painterFallback from "../assets/landing/painter.jpg";
import plumberFallback from "../assets/landing/plumber.jpg";
import providerAvatarFallback from "../assets/brand/provider-avatar.jpg";
import brandIdentityFallback from "../assets/brand/nexora-brand-identity-v1.png";

export interface MediaManifestItem {
    secureUrl: string;
    publicId: string;
    width?: number;
    height?: number;
    format?: string;
}

export type MediaManifest = Record<string, MediaManifestItem>;

export const LOCAL_MEDIA_FALLBACKS: Record<string, string> = {
    landing_hero: heroFallback,
    electrician: heroFallback,
    plumber: plumberFallback,
    carpenter: carpenterFallback,
    "ac-technician": acTechnicianFallback,
    "home-cleaning": homeCleaningFallback,
    painter: painterFallback,
    "general-helper": generalHelperFallback,
    provider_avatar: providerAvatarFallback,
    brand_identity: brandIdentityFallback,
};

// In-memory cache for fast, synchronous lookups
let cachedManifest: MediaManifest | null = null;
let fetchPromise: Promise<MediaManifest> | null = null;

const CACHE_STORAGE_KEY = "nexora_media_manifest_v1";

/**
 * Loads the cached manifest from sessionStorage if available.
 */
function loadPersistedManifest(): MediaManifest | null {
    if (typeof window === "undefined") return null;
    try {
        const stored = window.sessionStorage.getItem(CACHE_STORAGE_KEY);
        if (stored) {
            return JSON.parse(stored) as MediaManifest;
        }
    } catch {
        // Ignore session storage errors
    }
    return null;
}

/**
 * Saves manifest to sessionStorage.
 */
function persistManifest(manifest: MediaManifest): void {
    if (typeof window === "undefined") return;
    try {
        window.sessionStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(manifest));
    } catch {
        // Ignore quota/storage errors
    }
}

/**
 * Fetches the public Cloudinary media manifest from the NEXORA API.
 */
export async function fetchMediaManifest(): Promise<MediaManifest> {
    if (cachedManifest) return cachedManifest;

    const persisted = loadPersistedManifest();
    if (persisted) {
        cachedManifest = persisted;
        return persisted;
    }

    if (fetchPromise) return fetchPromise;

    fetchPromise = (async () => {
        try {
            const response = await fetch(`${env.VITE_API_BASE_URL}/media/manifest`, {
                headers: { Accept: "application/json" },
            });
            if (response.ok) {
                const payload = await response.json();
                if (payload && payload.status === "success" && payload.data) {
                    cachedManifest = payload.data as MediaManifest;
                    persistManifest(cachedManifest);
                    return cachedManifest;
                }
            }
        } catch (error) {
            console.warn(
                "Could not load cloud media manifest. Using high-resolution local fallbacks.",
                error
            );
        }
        return {};
    })();

    return fetchPromise;
}

/**
 * Synchronously gets a media URL by usage key, falling back to local asset if Cloudinary is unavailable.
 */
export function getMediaUrl(usageKey: string, customFallback?: string): string {
    if (cachedManifest && cachedManifest[usageKey]?.secureUrl) {
        return cachedManifest[usageKey].secureUrl;
    }
    if (customFallback) return customFallback;
    return LOCAL_MEDIA_FALLBACKS[usageKey] || heroFallback;
}

/**
 * React hook to access Cloudinary media references with seamless local fallbacks.
 */
export function useMediaManifest() {
    const [manifest, setManifest] = useState<MediaManifest>(
        () => cachedManifest || loadPersistedManifest() || {}
    );
    const [isLoading, setIsLoading] = useState(!cachedManifest);

    useEffect(() => {
        let isMounted = true;
        fetchMediaManifest().then((data) => {
            if (isMounted) {
                setManifest(data);
                setIsLoading(false);
            }
        });
        return () => {
            isMounted = false;
        };
    }, []);

    const resolveUrl = (usageKey: string, customFallback?: string): string => {
        if (manifest[usageKey]?.secureUrl) {
            return manifest[usageKey].secureUrl;
        }
        return customFallback || LOCAL_MEDIA_FALLBACKS[usageKey] || heroFallback;
    };

    return {
        manifest,
        getMediaUrl: resolveUrl,
        isLoading,
    };
}
