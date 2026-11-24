import { env } from "../../config/environment";
import { AdminAuthApiError } from "./adminAuthApi";

export interface AdminProfileData {
    id: string;
    fullName: string;
    email: string;
    normalizedEmail?: string;
    mobile: string;
    role: "admin";
    status: string;
    accountStatus: string;
    emailVerified: boolean;
    phoneVerified: boolean;
    profilePhoto?: {
        publicId?: string;
        secureUrl?: string;
        resourceType?: string;
    };
    location: {
        address?: string;
        city?: string;
        district?: string;
        state?: string;
        pinCode?: string;
    };
    lastLoginAt?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface DistrictLocationConfig {
    id: string;
    name: string;
    state: string;
    active: boolean;
    pincodes: string[];
    serviceRadiusKm: number;
}

export interface PlatformPreferencesData {
    matching: {
        primaryRadiusKm: number;
        secondaryRadiusKm: number;
        providerTimeoutSeconds: number;
        maxDispatchCandidates: number;
        autoRetryDispatch: boolean;
        surgeMultiplier: number;
    };
    commission: {
        standardCommissionPercent: number;
        emergencySurchargePercent: number;
        minimumPlatformFee: number;
        settlementCycle: "daily" | "weekly" | "biweekly" | "monthly";
        instantPayoutFeePercent: number;
    };
    cancellation: {
        freeCancellationWindowMinutes: number;
        customerLateCancellationFee: number;
        providerNoShowPenaltyFee: number;
        autoCancelUnassignedMinutes: number;
    };
    locations: {
        supportedDistricts: DistrictLocationConfig[];
    };
    notifications: {
        otpExpiryMinutes: number;
        maxOtpAttempts: number;
        resendCooldownSeconds: number;
        smsSenderId: string;
        emailAlertsEnabled: boolean;
        smsAlertsEnabled: boolean;
        operationalAlertsEnabled: boolean;
    };
    updatedAt?: string;
}

function csrfToken(): string | undefined {
    if (typeof document === "undefined") return undefined;
    return document.cookie
        .split("; ")
        .find((value) => value.startsWith("nexora_csrf="))
        ?.split("=")
        .slice(1)
        .join("=");
}

async function requestAdmin<T>(path: string, init: RequestInit = {}): Promise<T> {
    const csrf = csrfToken();
    const isFormData = init.body instanceof FormData;
    const headers: Record<string, string> = {
        ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
        ...((init.headers as Record<string, string>) || {}),
    };

    if (!isFormData && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    let response: Response;
    try {
        response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
            ...init,
            credentials: "include",
            headers,
        });
    } catch {
        throw new AdminAuthApiError(
            "NETWORK_ERROR",
            "Unable to communicate with administrative backend gateway.",
            0
        );
    }

    const payload = await response.json().catch(() => null);

    if (!response.ok || !payload || !payload.success) {
        const error = payload && !payload.success ? payload.error : undefined;
        throw new AdminAuthApiError(
            error?.code ?? "REQUEST_FAILED",
            error?.message ?? "Administrative operation failed.",
            response.status,
            error?.details
        );
    }

    return payload.data;
}

/**
 * Fetch profile of the logged-in administrator.
 */
export function getAdminProfile(): Promise<AdminProfileData> {
    return requestAdmin<AdminProfileData>("/admin/profile");
}

/**
 * Update profile details of the logged-in administrator.
 */
export function updateAdminProfile(data: {
    fullName?: string;
    mobile?: string;
    location?: {
        address?: string;
        city?: string;
        district?: string;
        state?: string;
        pinCode?: string;
    };
    profilePhoto?: {
        publicId?: string;
        secureUrl?: string;
    };
}): Promise<AdminProfileData> {
    return requestAdmin<AdminProfileData>("/admin/profile", {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

/**
 * Upload a portrait avatar photo for the logged-in admin.
 */
export function uploadAdminAvatar(file: File): Promise<{
    avatarUrl: string;
    publicId?: string;
}> {
    const formData = new FormData();
    formData.append("avatar", file);

    return requestAdmin<{ avatarUrl: string; publicId?: string }>("/admin/profile/avatar", {
        method: "POST",
        body: formData,
    });
}

/**
 * Fetch current platform preferences & operational policy parameters.
 */
export function getPlatformPreferences(): Promise<PlatformPreferencesData> {
    return requestAdmin<PlatformPreferencesData>("/admin/preferences");
}

/**
 * Update platform preferences & policy parameters (records audit trail).
 */
export function updatePlatformPreferences(
    data: Partial<PlatformPreferencesData>
): Promise<PlatformPreferencesData> {
    return requestAdmin<PlatformPreferencesData>("/admin/preferences", {
        method: "PUT",
        body: JSON.stringify(data),
    });
}

/**
 * Fetch real chronological administrative audit trail.
 */
export function getAdminAuditLogs(limit = 100): Promise<
    Array<{
        id: string;
        timestamp: string;
        admin: string;
        action: string;
        module: string;
        recordId: string;
        reason: string;
        ip: string;
    }>
> {
    return requestAdmin<
        Array<{
            id: string;
            timestamp: string;
            admin: string;
            action: string;
            module: string;
            recordId: string;
            reason: string;
            ip: string;
        }>
    >(`/admin/audit-logs?limit=${limit}`);
}
