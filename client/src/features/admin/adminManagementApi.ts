import { adminRequest } from "./adminApiClient";
import type { SupportAttachment } from "../../components/support/TicketAttachmentPicker";
import type { SupportTicketMessageItem } from "../../components/support/TicketSupportChatBox";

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
    legalPolicies?: {
        customer?: {
            termsAndConditions?: string[];
            privacyPolicy?: string[];
            updatedAt?: string;
        };
        provider?: {
            termsAndConditions?: string[];
            privacyPolicy?: string[];
            updatedAt?: string;
        };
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

export interface AdminServiceCategoryItem {
    id: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    subcategories: string[];
    servicesCount: number;
    providersCount: number;
    active: boolean;
    order: number;
}

export interface AdminServiceCatalogueResponse {
    items: AdminServiceCategoryItem[];
    summary: {
        activeCategoriesCount: number;
        totalCategoriesCount: number;
        totalMicroServices: number;
        minBaseTariff: number;
        minBaseTariffCategories: string[];
        avgJobTicket: number;
        bookingsCount: number;
    };
}

export function getAdminServiceCategories(): Promise<AdminServiceCatalogueResponse> {
    return requestAdmin<AdminServiceCatalogueResponse>("/admin/categories");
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
        subcategories?: string[];
    }
): Promise<AdminServiceCategoryItem> {
    return requestAdmin<AdminServiceCategoryItem>(`/admin/categories/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

export interface AdminServiceRequestItem {
    id: string;
    offerId: string;
    customerId?: string;
    customer: string;
    customerPhone: string;
    customerEmail?: string;
    category: string;
    subcategory?: string;
    service: string;
    description: string;
    urgency: string;
    location: string;
    date: string;
    budget: string;
    reviewStatus: string;
    matchingStatus: string;
    assignedProvider: string;
    bookingId?: string;
    bookingStatus?: string;
    radiusTierKm: number;
    noMatchReason?: string;
    rejectionReason?: string;
    clarificationNote?: string;
    offersCount?: number;
    createdAt: string;
}

export interface AdminEligibleProviderItem {
    id: string;
    name: string;
    mobile: string;
    category: string;
    skills: string[];
    area: string;
    yearsExperience: number;
    averageRating: number;
    isAvailable: boolean;
    hasConflict: boolean;
    categoryMatch: boolean;
    distanceKm: number | null;
}

export interface AdminServiceRequestsResponse {
    items: AdminServiceRequestItem[];
    pagination: {
        page: number;
        limit: number;
        totalCount: number;
        totalPages: number;
    };
    stats: {
        totalRequests: number;
        pendingReview: number;
        activeMatching: number;
        providerAccepted: number;
        assignedRequests: number;
        noMatch: number;
        cancelledOrExpired: number;
        emergencyCount: number;
        autoMatchRatio: number;
    };
}

export interface AdminServiceRequestDetailsResponse {
    request: Record<string, any>;
    booking: Record<string, any> | null;
    eligibleProviders: AdminEligibleProviderItem[];
}

export function getAdminServiceRequests(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    urgency?: string;
}): Promise<AdminServiceRequestsResponse> {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.search) qs.set("search", params.search);
    if (params.status) qs.set("status", params.status);
    if (params.urgency) qs.set("urgency", params.urgency);
    return requestAdmin<AdminServiceRequestsResponse>(
        `/admin/service-requests?${qs.toString()}`
    );
}

export function getAdminServiceRequestDetails(
    offerId: string
): Promise<AdminServiceRequestDetailsResponse> {
    return requestAdmin<AdminServiceRequestDetailsResponse>(
        `/admin/service-requests/${encodeURIComponent(offerId)}`
    );
}

export function reviewAdminServiceRequest(
    offerId: string,
    body: {
        decision: "APPROVED" | "REJECTED" | "NEEDS_CLARIFICATION";
        reason?: string;
        remarks?: string;
    }
): Promise<unknown> {
    return requestAdmin(
        `/admin/service-requests/${encodeURIComponent(offerId)}/review`,
        {
            method: "PATCH",
            body: JSON.stringify(body),
        }
    );
}

export function matchAdminServiceRequest(
    offerId: string,
    round?: number
): Promise<unknown> {
    return requestAdmin(
        `/admin/service-requests/${encodeURIComponent(offerId)}/match`,
        {
            method: "POST",
            body: JSON.stringify(round ? { round } : {}),
        }
    );
}

export function getAdminEligibleProvidersForRequest(
    offerId: string,
    params?: { search?: string; availableOnly?: boolean }
): Promise<AdminEligibleProviderItem[]> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.availableOnly) qs.set("availableOnly", "true");
    return requestAdmin<AdminEligibleProviderItem[]>(
        `/admin/service-requests/${encodeURIComponent(offerId)}/eligible-providers?${qs.toString()}`
    );
}

export function assignAdminServiceRequestProvider(
    offerId: string,
    body: { providerId: string; mode: "OFFER" | "ASSIGN" }
): Promise<unknown> {
    return requestAdmin(
        `/admin/service-requests/${encodeURIComponent(offerId)}/assign`,
        {
            method: "POST",
            body: JSON.stringify(body),
        }
    );
}

export function cancelAdminServiceRequest(
    offerId: string,
    reason: string
): Promise<unknown> {
    return requestAdmin(
        `/admin/service-requests/${encodeURIComponent(offerId)}/cancel`,
        {
            method: "POST",
            body: JSON.stringify({ reason }),
        }
    );
}

export function actionAdminServiceRequest(
    offerId: string,
    body: {
        action: "ASSIGN_PROVIDER" | "APPROVE_VERIFY" | "REJECT" | "EXPAND_RADIUS";
        providerId?: string;
        reason?: string;
    }
): Promise<unknown> {
    return requestAdmin(`/admin/service-requests/${encodeURIComponent(offerId)}/action`, {
        method: "PATCH",
        body: JSON.stringify(body),
    });
}

export interface AdminSidebarCounts {
    customers: number;
    providers: number;
    kycPending: number;
    liveServiceRequests: number;
    pendingManpower: number;
    openComplaints: number;
}

export function getAdminSidebarCounts(): Promise<AdminSidebarCounts> {
    return requestAdmin<AdminSidebarCounts>("/admin/sidebar-counts");
}

export interface AdminSupportTicketItem {
    id: string;
    ticketId: string;
    creatorId: string;
    creatorRole: "customer" | "provider";
    creatorName?: string;
    creatorEmail?: string;
    creatorMobile?: string;
    category:
        | "PAYMENT_DISPUTE"
        | "CUSTOMER_ISSUE"
        | "KYC_INQUIRY"
        | "APP_ISSUE"
        | "SAFETY_REPORT";
    subject: string;
    description: string;
    bookingId?: string;
    attachments: SupportAttachment[];
    status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
    createdAt: string;
    updatedAt?: string;
    resolutionNote?: string;
    messageCount: number;
    unreadCount: number;
}

export function getAdminSupportTickets(params?: {
    status?: string;
    creatorRole?: string;
}): Promise<AdminSupportTicketItem[]> {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== "ALL") qs.set("status", params.status);
    if (params?.creatorRole && params.creatorRole !== "ALL") {
        qs.set("creatorRole", params.creatorRole);
    }
    const query = qs.toString();
    return requestAdmin<AdminSupportTicketItem[]>(
        `/admin/support${query ? `?${query}` : ""}`
    );
}

export function updateAdminSupportTicket(
    ticketId: string,
    body: {
        status?: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
        adminRemarks?: string;
    }
): Promise<AdminSupportTicketItem> {
    return requestAdmin<AdminSupportTicketItem>(
        `/admin/support/${encodeURIComponent(ticketId)}`,
        {
            method: "PATCH",
            body: JSON.stringify(body),
        }
    );
}

export async function getAdminTicketMessages(
    ticketId: string
): Promise<SupportTicketMessageItem[]> {
    const data = await requestAdmin<{ messages: SupportTicketMessageItem[] }>(
        `/admin/support/${encodeURIComponent(ticketId)}/messages`
    );
    return data.messages ?? [];
}

export function sendAdminTicketMessage(
    ticketId: string,
    text: string,
    attachments: File[] = []
): Promise<SupportTicketMessageItem> {
    if (attachments.length > 0) {
        const formData = new FormData();
        formData.append("text", text);
        for (const file of attachments) {
            formData.append("attachments", file);
        }
        return requestAdmin<SupportTicketMessageItem>(
            `/admin/support/${encodeURIComponent(ticketId)}/messages`,
            {
                method: "POST",
                body: formData,
            }
        );
    }

    return requestAdmin<SupportTicketMessageItem>(
        `/admin/support/${encodeURIComponent(ticketId)}/messages`,
        {
            method: "POST",
            body: JSON.stringify({ text }),
        }
    );
}

export interface AdminChatProofItem {
    id: string;
    proofId: string;
    bookingId: string;
    conversationId: string;
    customerName: string;
    providerName: string;
    serviceName: string;
    messageCount: number;
    arrivedAt: string;
    imageUrl: string;
    publicId: string;
    width?: number;
    height?: number;
}

export function getAdminChatProofs(): Promise<AdminChatProofItem[]> {
    return requestAdmin<AdminChatProofItem[]>("/admin/proofs");
}
