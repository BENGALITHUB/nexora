import type { ConfirmedGoogleLocation } from "../../components/customer/GoogleMapsLocationPicker";

const BOOKING_INTENT_STORAGE_KEY = "nexora.pendingBookingIntent.v1";
const INTENT_TTL_MS = 30 * 60 * 1000;

export interface PendingBookingIntent {
    providerId: string;
    organizationName: string;
    category: string;
    serviceName: string;
    location: ConfirmedGoogleLocation;
    radiusKm: 5 | 10 | 20;
    returnPath: string;
    createdAt: number;
}

export function isSafeCustomerReturnPath(path?: string | null): boolean {
    if (!path || typeof path !== "string") return false;
    const trimmed = path.trim();
    if (!trimmed.startsWith("/customer/")) return false;
    if (trimmed.startsWith("//")) return false;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return false;
    return true;
}

export function buildCustomerRequestUrl(intent: {
    providerId: string;
    category?: string;
    serviceName?: string;
}): string {
    const params = new URLSearchParams();
    params.set("preferredProviderId", intent.providerId);
    if (intent.category?.trim()) {
        params.set("category", intent.category.trim());
    }
    if (intent.serviceName?.trim()) {
        params.set("service", intent.serviceName.trim());
    }
    params.set("fromLanding", "1");
    return `/customer/requests?${params.toString()}`;
}

export function saveBookingIntent(input: {
    providerId: string;
    organizationName: string;
    category: string;
    serviceName: string;
    location: ConfirmedGoogleLocation;
    radiusKm: 5 | 10 | 20;
}): PendingBookingIntent {
    const returnPath = buildCustomerRequestUrl({
        providerId: input.providerId,
        category: input.category,
        serviceName: input.serviceName,
    });

    const intent: PendingBookingIntent = {
        ...input,
        returnPath,
        createdAt: Date.now(),
    };

    try {
        if (typeof window !== "undefined" && window.sessionStorage) {
            window.sessionStorage.setItem(BOOKING_INTENT_STORAGE_KEY, JSON.stringify(intent));
        }
    } catch {
        // Ignore storage quota or private-mode errors
    }

    return intent;
}

export function loadBookingIntent(): PendingBookingIntent | null {
    try {
        if (typeof window === "undefined" || !window.sessionStorage) return null;
        const raw = window.sessionStorage.getItem(BOOKING_INTENT_STORAGE_KEY);
        if (!raw) return null;

        const parsed = JSON.parse(raw) as Partial<PendingBookingIntent>;
        if (
            !parsed ||
            typeof parsed.providerId !== "string" ||
            !parsed.providerId.trim() ||
            typeof parsed.createdAt !== "number" ||
            Date.now() - parsed.createdAt > INTENT_TTL_MS ||
            !parsed.location ||
            typeof parsed.location.latitude !== "number" ||
            typeof parsed.location.longitude !== "number" ||
            !isSafeCustomerReturnPath(parsed.returnPath)
        ) {
            window.sessionStorage.removeItem(BOOKING_INTENT_STORAGE_KEY);
            return null;
        }

        return parsed as PendingBookingIntent;
    } catch {
        return null;
    }
}

export function clearBookingIntent(): void {
    try {
        if (typeof window !== "undefined" && window.sessionStorage) {
            window.sessionStorage.removeItem(BOOKING_INTENT_STORAGE_KEY);
        }
    } catch {
        // Ignore storage errors
    }
}
