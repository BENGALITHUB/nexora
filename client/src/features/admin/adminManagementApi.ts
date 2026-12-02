import { adminRequest } from "./adminApiClient";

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
    passwordPolicy?: {
        customerMinLength: number;
        providerMinLength: number;
        maxLength: number;
        tempPasswordLength: number;
        requireUppercase: boolean;
        requireNumber: boolean;
        requireSpecialChar: boolean;
        forceChangeOnFirstLogin: boolean;
    };
    updatedAt?: string;
}

function requestAdmin<T>(path: string, init: RequestInit = {}): Promise<T> {
    return adminRequest<T>(path, init);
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

export interface AdminServiceItem {
    id: string;
    name: string;
    slug: string;
    description: string;
    basePrice: number;
    estimatedDuration: string;
    active: boolean;
    keywords: string[];
}

export interface AdminSubcategoryItem {
    id: string;
    name: string;
    slug: string;
    description: string;
    active: boolean;
    services: AdminServiceItem[];
}

export interface AdminCategoryQuestionItem {
    id: string;
    prompt: string;
    type: "select" | "text" | "boolean";
    options?: string[];
    required?: boolean;
    placeholder?: string;
}

export interface AdminServiceCategoryItem {
    id: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    subcategories: string[];
    subcategoryDetails: AdminSubcategoryItem[];
    questions: AdminCategoryQuestionItem[];
    servicesCount: number;
    activeServicesCount: number;
    providersCount: number;
    active: boolean;
    order: number;
}

export interface AdminServiceCatalogueResponse {
    items: AdminServiceCategoryItem[];
    summary: {
        activeCategoriesCount: number;
        totalCategoriesCount: number;
        totalSubcategories: number;
        totalServices: number;
        totalMicroServices: number;
        minBaseTariff: number;
        minBaseTariffCategories: string[];
        avgJobTicket: number;
        bookingsCount: number;
    };
}

export function getAdminServiceCategories(params?: {
    search?: string;
    status?: "all" | "active" | "inactive";
}): Promise<AdminServiceCatalogueResponse> {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set("search", params.search.trim());
    if (params?.status) query.set("status", params.status);
    const qs = query.toString();
    return requestAdmin<AdminServiceCatalogueResponse>(`/admin/categories${qs ? `?${qs}` : ""}`);
}

export function createAdminServiceCategory(data: {
    name: string;
    startingPrice: number;
    description: string;
    icon?: string;
    subcategories?: string[];
}): Promise<AdminServiceCategoryItem> {
    return requestAdmin<AdminServiceCategoryItem>("/admin/categories", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function updateAdminServiceCategory(
    id: string,
    data: {
        active?: boolean;
        name?: string;
        startingPrice?: number;
        description?: string;
        icon?: string;
        displayOrder?: number;
    }
): Promise<AdminServiceCategoryItem> {
    return requestAdmin<AdminServiceCategoryItem>(`/admin/categories/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

export function addAdminSubcategory(
    categoryId: string,
    data: { name: string; description?: string; active?: boolean }
): Promise<AdminServiceCategoryItem> {
    return requestAdmin<AdminServiceCategoryItem>(
        `/admin/categories/${encodeURIComponent(categoryId)}/subcategories`,
        {
            method: "POST",
            body: JSON.stringify(data),
        }
    );
}

export function updateAdminSubcategory(
    categoryId: string,
    subId: string,
    data: { name?: string; description?: string; active?: boolean }
): Promise<AdminServiceCategoryItem> {
    return requestAdmin<AdminServiceCategoryItem>(
        `/admin/categories/${encodeURIComponent(categoryId)}/subcategories/${encodeURIComponent(subId)}`,
        {
            method: "PATCH",
            body: JSON.stringify(data),
        }
    );
}

export function addAdminServiceItem(
    categoryId: string,
    subId: string,
    data: {
        name: string;
        description: string;
        basePrice: number;
        estimatedDuration: string;
        keywords?: string[];
        active?: boolean;
    }
): Promise<AdminServiceCategoryItem> {
    return requestAdmin<AdminServiceCategoryItem>(
        `/admin/categories/${encodeURIComponent(categoryId)}/subcategories/${encodeURIComponent(subId)}/services`,
        {
            method: "POST",
            body: JSON.stringify(data),
        }
    );
}

export function updateAdminServiceItem(
    categoryId: string,
    subId: string,
    svcId: string,
    data: {
        name?: string;
        description?: string;
        basePrice?: number;
        estimatedDuration?: string;
        keywords?: string[];
        active?: boolean;
    }
): Promise<AdminServiceCategoryItem> {
    return requestAdmin<AdminServiceCategoryItem>(
        `/admin/categories/${encodeURIComponent(categoryId)}/subcategories/${encodeURIComponent(subId)}/services/${encodeURIComponent(svcId)}`,
        {
            method: "PATCH",
            body: JSON.stringify(data),
        }
    );
}

export function updateAdminCategoryQuestions(
    categoryId: string,
    questions: AdminCategoryQuestionItem[]
): Promise<AdminServiceCategoryItem> {
    return requestAdmin<AdminServiceCategoryItem>(
        `/admin/categories/${encodeURIComponent(categoryId)}/questions`,
        {
            method: "PUT",
            body: JSON.stringify({ questions }),
        }
    );
}
