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
    ongoingEnquiries?: {
        enabled: boolean;
        defaultExpiryDays: number;
        maxExtensions: number;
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

export type AdminOngoingEnquiryStatus =
    | "OPEN"
    | "RESPONSES_RECEIVED"
    | "ENGAGEMENT_CREATED"
    | "EXPIRED"
    | "CANCELLED";
export type AdminOngoingDispatchMode = "DIRECT" | "BROADCAST";
export type AdminOngoingEngagementStatus =
    | "ACTIVE"
    | "PAUSED"
    | "COMPLETED"
    | "TERMINATED"
    | "CANCELLED";

export interface AdminOngoingPerson {
    _id?: string;
    id?: string;
    fullName?: string;
    email?: string;
    mobile?: string;
    providerProfile?: { mainCategory?: string };
}

export interface AdminOngoingEnquiryItem {
    _id: string;
    enquiryId: string;
    customerId: string | AdminOngoingPerson;
    categoryName: string;
    subcategoryName?: string;
    serviceName: string;
    description: string;
    attachments?: Array<{
        attachmentId: string;
        originalName?: string;
        mimeType?: string;
        sizeBytes?: number;
    }>;
    location: { address: string; locality: string; city?: string; pinCode: string };
    frequency: string;
    durationType: string;
    startDate: string;
    endDate?: string;
    preferredDays: string[];
    preferredTimeWindow: string;
    expectedDurationPerVisitMinutes?: number;
    budgetMin?: number;
    budgetMax?: number;
    pricingBasis?: string;
    dispatchMode: AdminOngoingDispatchMode;
    invitedProviderId?: string;
    status: AdminOngoingEnquiryStatus;
    expiresAt: string;
    expiredAt?: string;
    extensionCount: number;
    cancellationReason?: string;
    cancelledAt?: string;
    createdAt: string;
    updatedAt: string;
    invitedCount?: number;
    proposalCount?: number;
    selectedProviderName?: string | null;
    repostedFromEnquiryObjectId?: string;
    repostHistory?: Array<{ repostedAt: string; reason?: string }>;
}

export interface AdminOngoingProposalItem {
    _id: string;
    responseId: string;
    providerId: string | AdminOngoingPerson;
    status: string;
    proposedRate?: number;
    pricingBasis?: string;
    proposedSchedule?: string;
    proposedAvailability?: string;
    proposedStartDate?: string;
    durationCommitment?: string;
    termsAndConditions?: string;
    message?: string;
    proposalHistory?: Array<Record<string, unknown>>;
    interestedAt?: string;
    proposalSubmittedAt?: string;
    respondedAt?: string;
    declinedAt?: string;
    withdrawnAt?: string;
    createdAt: string;
}

export interface AdminOngoingEngagementItem {
    _id: string;
    engagementId: string;
    customerId: string | AdminOngoingPerson;
    providerId: string | AdminOngoingPerson;
    serviceSnapshot: { serviceName: string; categoryName?: string; description?: string };
    agreedPrice: number;
    pricingBasis: string;
    agreedFrequency: string;
    recurringSchedule: {
        preferredDays: string[];
        preferredTimeWindow: string;
        expectedDurationPerVisitMinutes?: number;
        proposedScheduleNote?: string;
    };
    startDate: string;
    endDate?: string;
    termsAndConditions?: string;
    status: AdminOngoingEngagementStatus;
    statusHistory?: Array<{
        previousStatus: AdminOngoingEngagementStatus;
        nextStatus: AdminOngoingEngagementStatus;
        changedByRole: string;
        reason?: string;
        changedAt: string;
    }>;
    createdAt: string;
}

function adminQuery(params: Record<string, string | number | undefined>) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== "") query.set(key, String(value));
    });
    const encoded = query.toString();
    return encoded ? `?${encoded}` : "";
}

export function getAdminOngoingEnquiryOverview(): Promise<{
    totalEnquiries: number;
    openEnquiries: number;
    receivingProposals: number;
    confirmedEngagements: number;
    expiredEnquiries: number;
    cancelledEnquiries: number;
    noEligibleProviders: number;
    totalProposalsReceived: number;
}> {
    return requestAdmin("/admin/ongoing-enquiries/overview");
}

export function getAdminOngoingEnquiries(params: {
    search?: string;
    category?: string;
    locality?: string;
    city?: string;
    pinCode?: string;
    status?: string;
    dispatchMode?: string;
    createdFrom?: string;
    createdTo?: string;
    expiresFrom?: string;
    expiresTo?: string;
    sortBy?: "createdAt" | "expiresAt";
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
}): Promise<{
    items: AdminOngoingEnquiryItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
    return requestAdmin(`/admin/ongoing-enquiries${adminQuery(params)}`);
}

export function getAdminOngoingEnquiryDetail(
    enquiryId: string
): Promise<{
    enquiry: AdminOngoingEnquiryItem;
    responses: AdminOngoingProposalItem[];
    engagement: AdminOngoingEngagementItem | null;
    auditLogs: Array<{ action: string; adminName: string; reason: string; createdAt: string }>;
    timeline: Array<{ type: string; label: string; actor?: string; timestamp: string; details?: string }>;
}> {
    return requestAdmin(`/admin/ongoing-enquiries/${encodeURIComponent(enquiryId)}`);
}

export function getAdminOngoingAttachmentAccess(
    enquiryId: string,
    attachmentId: string
): Promise<{ url: string; expiresAt: string; expiresInSeconds: number; originalName?: string }> {
    return requestAdmin(
        `/admin/ongoing-enquiries/${encodeURIComponent(enquiryId)}/attachments/${encodeURIComponent(attachmentId)}`
    );
}

export function getAdminEligibleOngoingProviders(
    enquiryId: string,
    search?: string
): Promise<Array<{ id: string; fullName: string; mainCategory: string; averageRating: number | null; locality: string }>> {
    return requestAdmin(
        `/admin/ongoing-enquiries/${encodeURIComponent(enquiryId)}/providers${adminQuery({ search })}`
    );
}

export function adminExtendOngoingEnquiry(
    enquiryId: string,
    data: { extraDays: number; reason: string }
): Promise<AdminOngoingEnquiryItem> {
    return requestAdmin(`/admin/ongoing-enquiries/${encodeURIComponent(enquiryId)}/extend`, {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function adminCancelOngoingEnquiry(enquiryId: string, reason: string): Promise<AdminOngoingEnquiryItem> {
    return requestAdmin(`/admin/ongoing-enquiries/${encodeURIComponent(enquiryId)}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
    });
}

export function adminRepostOngoingEnquiry(enquiryId: string, reason: string): Promise<unknown> {
    return requestAdmin(`/admin/ongoing-enquiries/${encodeURIComponent(enquiryId)}/repost`, {
        method: "POST",
        body: JSON.stringify({ reason }),
    });
}

export function adminInviteProviderToOngoingEnquiry(
    enquiryId: string,
    data: { providerId: string; reason: string }
): Promise<AdminOngoingProposalItem> {
    return requestAdmin(`/admin/ongoing-enquiries/${encodeURIComponent(enquiryId)}/invitations`, {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function getAdminOngoingEngagements(params: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
}): Promise<{
    items: AdminOngoingEngagementItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
    return requestAdmin(`/admin/ongoing-engagements${adminQuery(params)}`);
}

export function adminUpdateOngoingEngagementStatus(
    engagementId: string,
    data: { status: AdminOngoingEngagementStatus; reason: string }
): Promise<AdminOngoingEngagementItem> {
    return requestAdmin(`/admin/ongoing-engagements/${encodeURIComponent(engagementId)}/status`, {
        method: "PATCH",
        body: JSON.stringify(data),
    });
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
    data: {
        name: string;
        description?: string;
        active?: boolean;
    }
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
    data: {
        name?: string;
        description?: string;
        active?: boolean;
    }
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
        estimatedDuration?: string;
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

export const BOOKING_STATUSES = [
    "REQUESTED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ACCEPTED",
    "PROVIDER_EN_ROUTE",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
    "CANCELLED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export function adminAssignBooking(
    bookingId: string,
    body: {
        providerId: string;
        overrideScheduleConflict?: boolean;
        reason?: string;
    }
): Promise<unknown> {
    return requestAdmin(
        `/admin/bookings/${encodeURIComponent(bookingId)}/assign`,
        {
            method: "POST",
            body: JSON.stringify(body),
        }
    );
}

export function adminConfirmBookingPayment(
    bookingId: string,
    body?: {
        transactionRef?: string;
        note?: string;
    }
): Promise<unknown> {
    return requestAdmin(
        `/admin/bookings/${encodeURIComponent(bookingId)}/confirm-payment`,
        {
            method: "POST",
            body: JSON.stringify(body || {}),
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

export interface AdminOverviewTelemetryResponse {
    customer: {
        total: number;
        pending: number;
        approved: number;
    };
    provider: {
        total: number;
        pending: number;
        approved: number;
        kycVerified: number;
        kycPending: number;
        kycUnderReview: number;
        onlineActive: number;
    };
    bookings: {
        total: number;
        completed: number;
        completionRate: number;
        grossRevenue: number;
        platformCommission: number;
        standardCommissionPercent: number;
    };
    support: {
        openComplaints: number;
        underReviewComplaints: number;
    };
    weeklyTrends: Array<{
        key: string;
        day: string;
        bookings: number;
        revenue: number;
    }>;
    categoryDistribution: Array<{
        name: string;
        count: number;
        percent: number;
        color: string;
    }>;
    locationAvailability: Array<{
        area: string;
        providers: number;
        onlineCount: number;
        activeRate: string;
    }>;
    recentBookings: Array<{
        id: string;
        customer: string;
        service: string;
        amount: string;
        bookingStatus: string;
    }>;
}

export function getAdminOverviewTelemetry(): Promise<AdminOverviewTelemetryResponse> {
    return requestAdmin<AdminOverviewTelemetryResponse>("/admin/overview");
}

export interface AdminSidebarCounts {
    customers: number;
    providers: number;
    kycPending: number;
    liveServiceRequests: number;
    openComplaints: number;
}

export function getAdminSidebarCounts(): Promise<AdminSidebarCounts> {
    return requestAdmin<AdminSidebarCounts>("/admin/sidebar-counts");
}

export interface AdminModerationMatchedRule {
    ruleId: string;
    term: string;
    severity: string;
    action: "MASK" | "HOLD";
}

export interface AdminModerationReviewItem {
    id: string;
    reviewId: string;
    bookingId: string;
    serviceName: string;
    reviewerId: string;
    reviewerRole: "customer" | "provider";
    reviewerName: string;
    revieweeId: string;
    revieweeRole: "customer" | "provider";
    revieweeName: string;
    rating: number;
    originalComment: string;
    filteredComment: string;
    moderationStatus: "PUBLISHED" | "FLAGGED" | "HIDDEN" | "REMOVED" | "REVISION_REQUIRED";
    matchedRules: AdminModerationMatchedRule[];
    moderatedAt: string | null;
    revisionRequested: boolean;
    revisionReason: string | null;
    submittedAt: string;
    reviewerWarningsCount: number;
}

export interface AdminReviewsDashboardResponse {
    summary: {
        totalReviews: number;
        flaggedComments: number;
        awaitingModeration: number;
        hiddenComments: number;
        warningsIssued: number;
    };
    items: AdminModerationReviewItem[];
}

export interface AdminUserWarningItem {
    id: string;
    warningId: string;
    userId: string;
    userRole: "customer" | "provider";
    userName: string;
    reviewId: string;
    bookingId: string;
    violationCategory: string;
    reason: string;
    message: string;
    issuedByName: string;
    emailSent: boolean;
    issuedAt: string;
}

export interface AdminModerationRuleItem {
    id: string;
    ruleId: string;
    term: string;
    normalizedTerm: string;
    isPhrase: boolean;
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    action: "MASK" | "HOLD";
    active: boolean;
    notes: string;
    createdAt?: string;
}

export function getAdminReviewsModeration(params?: {
    search?: string;
    status?: string;
    reviewerRole?: string;
    rating?: number | "ALL";
}): Promise<AdminReviewsDashboardResponse> {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set("search", params.search.trim());
    if (params?.status && params.status !== "ALL") query.set("status", params.status);
    if (params?.reviewerRole && params.reviewerRole !== "ALL") {
        query.set("reviewerRole", params.reviewerRole);
    }
    if (typeof params?.rating === "number") query.set("rating", String(params.rating));
    const qs = query.toString();
    return requestAdmin<AdminReviewsDashboardResponse>(`/admin/reviews${qs ? `?${qs}` : ""}`);
}

export function hideAdminReviewComment(reviewId: string, reason: string): Promise<unknown> {
    return requestAdmin(`/admin/reviews/${encodeURIComponent(reviewId)}/hide`, {
        method: "POST",
        body: JSON.stringify({ reason }),
    });
}

export function restoreAdminReviewComment(reviewId: string, reason?: string): Promise<unknown> {
    return requestAdmin(`/admin/reviews/${encodeURIComponent(reviewId)}/restore`, {
        method: "POST",
        body: JSON.stringify({ reason }),
    });
}

export function requestAdminReviewRevision(reviewId: string, reason: string): Promise<unknown> {
    return requestAdmin(`/admin/reviews/${encodeURIComponent(reviewId)}/request-revision`, {
        method: "POST",
        body: JSON.stringify({ reason }),
    });
}

export function issueAdminReviewWarning(
    reviewId: string,
    data: {
        violationCategory:
            | "PROFANITY"
            | "ABUSE_HARASSMENT"
            | "SPAM_PROMOTION"
            | "FALSE_CLAIM"
            | "PRIVACY_VIOLATION"
            | "POLICY_VIOLATION";
        reason: string;
        message?: string;
    }
): Promise<AdminUserWarningItem> {
    return requestAdmin<AdminUserWarningItem>(
        `/admin/reviews/${encodeURIComponent(reviewId)}/warn`,
        {
            method: "POST",
            body: JSON.stringify(data),
        }
    );
}

export function getAdminUserWarnings(userId: string): Promise<AdminUserWarningItem[]> {
    return requestAdmin<AdminUserWarningItem[]>(
        `/admin/users/${encodeURIComponent(userId)}/warnings`
    );
}

export function getAdminModerationRules(params?: {
    search?: string;
    status?: "all" | "active" | "inactive";
}): Promise<AdminModerationRuleItem[]> {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set("search", params.search.trim());
    if (params?.status) query.set("status", params.status);
    const qs = query.toString();
    return requestAdmin<AdminModerationRuleItem[]>(
        `/admin/moderation/rules${qs ? `?${qs}` : ""}`
    );
}

export function createAdminModerationRule(data: {
    term: string;
    severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    action: "MASK" | "HOLD";
    active?: boolean;
    notes?: string;
}): Promise<AdminModerationRuleItem> {
    return requestAdmin<AdminModerationRuleItem>("/admin/moderation/rules", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function updateAdminModerationRule(
    ruleId: string,
    data: {
        term?: string;
        severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
        action?: "MASK" | "HOLD";
        active?: boolean;
        notes?: string;
    }
): Promise<AdminModerationRuleItem> {
    return requestAdmin<AdminModerationRuleItem>(
        `/admin/moderation/rules/${encodeURIComponent(ruleId)}`,
        {
            method: "PATCH",
            body: JSON.stringify(data),
        }
    );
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
