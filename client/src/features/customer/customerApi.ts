import { env } from "../../config/environment";
import type { SupportAttachment } from "../../components/support/TicketAttachmentPicker";
import type { SupportTicketMessageItem } from "../../components/support/TicketSupportChatBox";

export interface CustomerPreferences {
    smsUpdates: boolean;
    otpAlerts: boolean;
    promoNotifications: boolean;
    language: "en" | "bn";
    preferredLocation: string;
}

export interface CustomerProfileData {
    id: string;
    fullName: string;
    email: string;
    mobile: string;
    role: "customer" | "provider" | "admin";
    status: string;
    emailVerified?: boolean;
    phoneVerified?: boolean;
    profilePhoto: string;
    location: {
        address: string;
        city: string;
        district: string;
        state: string;
        pinCode: string;
    };
    createdAt?: string;
    stats: {
        totalBookings: number;
        activeBookings: number;
        completedServices: number;
        pendingRequests: number;
    };
    preferences?: CustomerPreferences;
}

export interface CustomerOverviewResponse {
    customer: CustomerProfileData;
    stats: CustomerProfileData["stats"];
    upcomingBookings: CustomerBookingItem[];
    recentBookings?: CustomerBookingItem[];
    recentRequests: CustomerServiceRequestItem[];
    manpowerSummary: {
        totalRequirements: number;
        activeRequirements: number;
    };
}

export interface GeoCoordinates {
    lat: number;
    lng: number;
}

export interface ServiceLocationRegion {
    id: string;
    name: string;
    state: string;
    pincodes: string[];
    primaryPinCode: string;
    label: string;
    serviceRadiusKm: number;
    coordinates?: GeoCoordinates | null;
}

export interface LocationSearchResponse {
    query: string;
    supported: boolean;
    results: ServiceLocationRegion[];
    supportedAreasSummary: string;
    message: string;
}

export interface ResolvedLocationResult {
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
    matchedRegion: ServiceLocationRegion | null;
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

export interface LocationResolvePayload {
    mode: "gps" | "search" | "pin" | "map" | "manual";
    latitude?: number;
    longitude?: number;
    pinCode?: string;
    query?: string;
    addressLine?: string;
    area?: string;
    city?: string;
    state?: string;
}

export interface ServiceCatalogueServiceItem {
    id: string;
    name: string;
    slug: string;
    description: string;
    basePrice: number;
    estimatedDuration: string;
    active: boolean;
    keywords?: string[];
}

export interface ServiceCatalogueSubcategoryItem {
    id: string;
    name: string;
    slug: string;
    description: string;
    active: boolean;
    services: ServiceCatalogueServiceItem[];
}

export interface CategoryQuestionItem {
    id: string;
    prompt: string;
    type: "select" | "text" | "boolean";
    options?: string[];
    required?: boolean;
    placeholder?: string;
}

export interface ServiceCategoryItem {
    id: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    image?: string;
    active?: boolean;
    subcategories: string[];
    subcategoryDetails?: ServiceCatalogueSubcategoryItem[];
    questions?: CategoryQuestionItem[];
}

export interface ServiceSearchMatch {
    id: string;
    name: string;
    slug: string;
    description: string;
    basePrice: number;
    estimatedDuration: string;
    categoryId: string;
    categoryName: string;
    categorySlug: string;
    categoryIcon: string;
    subcategoryId: string;
    subcategoryName: string;
    subcategorySlug: string;
    questions?: CategoryQuestionItem[];
}

export interface ServiceCategorySearchResponse {
    query: string;
    categories: ServiceCategoryItem[];
    services: ServiceSearchMatch[];
}

export interface ServiceProfessionalItem {
    id: string;
    fullName: string;
    organizationName?: string;
    mobile?: string;
    profilePhoto: string;
    travelRadiusKm?: number;
    mainCategory: string;
    additionalCategories: string[];
    skills: string[];
    yearsExperience: number;
    averageRating: number;
    reviewCount?: number;
    completedJobsCount: number;
    expectedCharges: number;
    serviceArea: string;
    availability?: string;
    isAvailable: boolean;
    workingStart?: string;
    workingEnd?: string;
    kycVerified: boolean;
    distanceKm?: number | null;
    bio?: string;
    location?: {
        city: string;
        district: string;
        state: string;
        pinCode: string;
    };
}

export interface ProviderPublicReviewItem {
    id: string;
    reviewId: string;
    bookingId: string;
    customerName: string;
    serviceName: string;
    rating: number;
    comment: string;
    verifiedBooking: boolean;
    providerReply?: string;
    date: string;
}

export interface ProviderDetailData extends ServiceProfessionalItem {
    joinedAt?: string;
    ratingDistribution?: { 5: number; 4: number; 3: number; 2: number; 1: number };
    reviews: ProviderPublicReviewItem[];
}

export interface ProfessionalsQueryFilter {
    category?: string;
    serviceType?: string;
    search?: string;
    maxDistanceKm?: number;
    minRating?: number;
    minExperience?: number;
    availability?: "all" | "available" | "unavailable";
    maxPrice?: number;
    sortBy?: "distance" | "rating" | "experience" | "charges";
    city?: string;
    pinCode?: string;
    location?: string;
    latitude?: number;
    longitude?: number;
    page?: number;
    limit?: number;
}

export interface ProfessionalsPagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
}

export interface PaginatedProfessionalsResponse {
    items: ServiceProfessionalItem[];
    pagination: ProfessionalsPagination;
}

export interface ServiceRequestAttachment {
    publicId: string;
    secureUrl: string;
    resourceType: string;
    format?: string;
    originalName?: string;
}

export interface ServiceRequestQuestionAnswer {
    questionId: string;
    prompt: string;
    answer: string;
}

export interface CustomerServiceRequestItem {
    id: string;
    offerId: string;
    bookingId?: string;
    bookingStatus?: string;
    serviceName: string;
    category: string;
    subcategory?: string;
    description: string;
    address: string;
    city?: string;
    pinCode?: string;
    distanceKm?: number | null;
    urgency: "IMMEDIATE" | "TODAY" | "SCHEDULED" | "STANDARD" | "HIGH" | "EMERGENCY";
    requestedDate: string;
    preferredTime: string;
    budget?: number;
    createdAt: string;
    status:
        | "PENDING"
        | "MATCHING"
        | "NO_MATCH"
        | "ACCEPTED"
        | "REJECTED"
        | "EXPIRED"
        | "CANCELLED";
    canCancel?: boolean;
    mediaAttachments?: ServiceRequestAttachment[];
    questionResponses?: ServiceRequestQuestionAnswer[];
    matchingMeta?: {
        candidatesEvaluated: number;
        radiusTierKm: number;
        providerAssignedName?: string;
        noMatchReason?: string;
    };
    matchedProvider?: {
        id: string;
        name: string;
        phone: string;
        rating: number;
    };
}

export interface CustomerBookingCancellationDetails {
    reason: string;
    cancelledBy: "customer" | "provider" | "admin" | string;
    cancelledAt?: string;
}

export interface CustomerBookingItem {
    id: string;
    bookingId: string;
    offerId?: string;
    serviceName: string;
    category: string;
    subcategory?: string;
    description?: string;
    providerId?: string;
    providerName: string;
    providerPhone: string;
    providerPhoto?: string;
    providerCategory?: string;
    providerRating?: number;
    providerExperience?: number;
    providerServiceArea?: string;
    scheduledDate: string;
    scheduledTime: string;
    address: string;
    amount: number;
    commission?: number;
    providerNet?: number;
    paymentMethod: "CASH" | "ONLINE" | "UPI";
    paymentStatus: "PENDING" | "PAID" | "REFUNDED";
    settlementStatus?: "PENDING" | "SETTLED" | "RECONCILED";
    paidAt?: string;
    transactionRef?: string;
    confirmedAt?: string;
    serviceOtp?: string;
    startJobOtp?: {
        expiresAt: string;
        generatedAt: string;
        attemptsRemaining: number;
    };
    hasReview?: boolean;
    canCancel?: boolean;
    requiresAdminCancellation?: boolean;
    cancellationPolicyNote?: string;
    cancellationDetails?: CustomerBookingCancellationDetails;
    createdAt?: string;
    status:
        | "REQUESTED"
        | "PROVIDER_ASSIGNED"
        | "PROVIDER_ACCEPTED"
        | "PROVIDER_EN_ROUTE"
        | "PROVIDER_ARRIVED"
        | "SERVICE_STARTED"
        | "SERVICE_COMPLETED"
        | "CUSTOMER_CONFIRMED"
        | "PAYMENT_COMPLETED"
        | "RATING_COMPLETED"
        | "CANCELLED";
    timeline: {
        status: string;
        timestamp: string;
        note: string;
    }[];
}

export interface ManpowerRequirementItem {
    id: string;
    requirementId: string;
    workType: string;
    numWorkers: number;
    description: string;
    address: string;
    city: string;
    pinCode: string;
    requiredDate: string;
    durationDays: number;
    budgetEstimated: number;
    status: "SUBMITTED" | "UNDER_REVIEW" | "IN_PROGRESS" | "FULFILLED" | "REJECTED" | "CANCELLED";
    adminRemarks?: string;
    assignedSupervisor?: string;
    createdAt: string;
}

export interface CustomerConversationItem {
    conversationId: string;
    bookingId: string;
    serviceName: string;
    bookingStatus: string;
    providerId: string;
    providerName: string;
    providerRole: string;
    providerPhone: string;
    providerPhoto: string;
    lastMessage: string;
    lastMessageAt: string;
    unreadCount: number;
    isReadOnly?: boolean;
    canSend?: boolean;
    readOnlyAt?: string;
    readOnlyReason?: string;
}

export interface CustomerMessageItem {
    id: string;
    messageId: string;
    conversationId: string;
    bookingId?: string;
    senderId: string;
    senderRole: "customer" | "provider" | "admin";
    senderName: string;
    recipientId: string;
    text: string;
    sentAt: string;
    read: boolean;
}

export interface CustomerPaymentItem {
    id: string;
    bookingId: string;
    serviceName: string;
    providerName?: string;
    amount: number;
    method: "CASH" | "UPI" | "CARD";
    status: "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED";
    date: string;
    paidAt?: string;
    transactionRef?: string;
}

export interface CustomerReviewItem {
    id: string;
    reviewId: string;
    bookingId: string;
    serviceName: string;
    reviewerRole?: "customer" | "provider";
    reviewerName?: string;
    revieweeRole?: "customer" | "provider";
    revieweeName?: string;
    providerName: string;
    rating: number;
    comment: string;
    moderationStatus?: "PUBLISHED" | "FLAGGED" | "HIDDEN" | "REMOVED" | "REVISION_REQUIRED";
    revisionRequested?: boolean;
    revisionReason?: string;
    submittedAt?: string;
    date: string;
    verifiedBooking: boolean;
    providerReply?: string;
}

export interface ReviewEligibilityResponse {
    bookingId: string;
    eligible: boolean;
    reasonCode: string;
    reason: string;
    reviewerRole: "customer" | "provider";
    revieweeId: string;
    revieweeRole: "customer" | "provider";
    revieweeName: string;
    confirmedAt: string | null;
    expiresAt: string | null;
    remainingDays: number;
    remainingHours: number;
    windowDays: number;
    alreadyReviewed: boolean;
    existingReviewId: string | null;
}

export interface CustomerSavedAddressItem {
    id: string;
    addressId: string;
    label: "Home" | "Office" | "Other";
    addressLine: string;
    area: string;
    city: string;
    pinCode: string;
    state: string;
    latitude?: number;
    longitude?: number;
    isDefault: boolean;
}

export interface CustomerNotificationItem {
    id: string;
    type: "BOOKING" | "MATCH" | "PAYMENT" | "SYSTEM" | "MANPOWER";
    title: string;
    message: string;
    link: string;
    read: boolean;
    emailEventType?: string;
    emailStatus?: "NOT_APPLICABLE" | "PENDING" | "SENT" | "FAILED";
    createdAt: string;
}

export interface PaginatedCustomerNotifications {
    items: CustomerNotificationItem[];
    total: number;
    unreadCount: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface CustomerComplaintItem {
    id: string;
    ticketId: string;
    category: "PAYMENT_DISPUTE" | "CUSTOMER_ISSUE" | "KYC_INQUIRY" | "APP_ISSUE" | "SAFETY_REPORT";
    subject: string;
    description: string;
    bookingId?: string;
    attachments?: SupportAttachment[];
    status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
    createdAt: string;
    resolutionNote?: string;
    messageCount?: number;
    unreadCount?: number;
}

export class CustomerApiError extends Error {
    public readonly code: string;
    public readonly status: number;

    constructor(code: string, message: string, status: number) {
        super(message);
        this.code = code;
        this.status = status;
    }
}

type ApiEnvelope<T> = { success: true; data: T; message?: string };
type ErrorEnvelope = {
    success: false;
    error: { code: string; message: string };
};

function csrfToken(): string | undefined {
    if (typeof document === "undefined") return undefined;
    return document.cookie
        .split("; ")
        .find((value) => value.startsWith("nexora_csrf="))
        ?.split("=")
        .slice(1)
        .join("=");
}

let refreshing: Promise<unknown> | undefined;

async function customerApi<T>(
    path: string,
    init: RequestInit = {},
    allowRefresh = true
): Promise<T> {
    const csrf = csrfToken();
    const isFormData = init.body instanceof FormData;
    let response: Response;
    try {
        response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
            ...init,
            credentials: "include",
            headers: {
                ...(isFormData ? {} : { "Content-Type": "application/json" }),
                ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
                ...init.headers,
            },
        });
    } catch {
        throw new CustomerApiError(
            "NETWORK_ERROR",
            "Unable to reach NEXORA services. Check your connection and try again.",
            0
        );
    }

    const payload = (await response.json().catch(() => null)) as
        | ApiEnvelope<T>
        | ErrorEnvelope
        | null;

    if (!response.ok || !payload || !payload.success) {
        const error = payload && !payload.success ? payload.error : undefined;
        if (
            allowRefresh &&
            response.status === 401 &&
            (error?.code === "SESSION_EXPIRED" || error?.code === "UNAUTHENTICATED")
        ) {
            refreshing ??= customerApi("/auth/refresh", { method: "POST" }, false).finally(
                () => {
                    refreshing = undefined;
                }
            );
            await refreshing;
            return customerApi<T>(path, init, false);
        }
        throw new CustomerApiError(
            error?.code ?? "REQUEST_FAILED",
            error?.message ?? "The request could not be completed.",
            response.status
        );
    }

    return payload.data;
}

export function getInitials(name?: string): string {
    const parts = (name || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    if (parts.length === 0) return "CU";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDisplayDate(value?: string): string {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime()) || value.length < 10) {
        return value;
    }
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(parsed);
}

export function formatDisplayDateTime(value?: string): string {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime()) || value.length < 10) {
        return value;
    }
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(parsed);
}

// 1. Overview & Profile
export function getCustomerOverview(): Promise<CustomerOverviewResponse> {
    return customerApi<CustomerOverviewResponse>("/customers/overview");
}

export async function getCustomerProfile(): Promise<CustomerProfileData> {
    const overview = await getCustomerOverview();
    return overview.customer;
}

export function updateCustomerProfile(data: {
    fullName?: string;
    mobile?: string;
    address?: string;
    city?: string;
    district?: string;
    state?: string;
    pinCode?: string;
}): Promise<CustomerProfileData> {
    return customerApi<CustomerProfileData>("/customers/profile", {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

export function uploadCustomerAvatar(file: File): Promise<{
    avatarUrl: string;
    publicId: string;
    customer: CustomerProfileData;
}> {
    const formData = new FormData();
    formData.append("avatar", file);
    return customerApi<{
        avatarUrl: string;
        publicId: string;
        customer: CustomerProfileData;
    }>("/customers/profile/avatar", {
        method: "POST",
        body: formData,
    });
}

export function updateCustomerSettings(
    data: Partial<CustomerPreferences>
): Promise<CustomerPreferences> {
    return customerApi<CustomerPreferences>("/customers/settings", {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

export function getServiceLocations(): Promise<ServiceLocationRegion[]> {
    return customerApi<ServiceLocationRegion[]>("/customers/locations");
}

export function searchSupportedLocations(query: string): Promise<LocationSearchResponse> {
    return customerApi<LocationSearchResponse>(
        `/customers/locations/search?q=${encodeURIComponent(query)}`
    );
}

export function checkPinCodeAvailability(pinCode: string): Promise<ResolvedLocationResult> {
    return customerApi<ResolvedLocationResult>(
        `/customers/locations/check-pincode?pinCode=${encodeURIComponent(pinCode)}`
    );
}

export function resolveCustomerLocation(
    payload: LocationResolvePayload
): Promise<ResolvedLocationResult> {
    return customerApi<ResolvedLocationResult>("/customers/locations/resolve", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

// 2. Service Categories, Subcategories, Services & Professionals
export function getServiceCategories(query?: string): Promise<ServiceCategoryItem[]> {
    const qs = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    return customerApi<ServiceCategoryItem[]>(`/customers/categories${qs}`);
}

export function getServiceCategoryBySlug(slug: string): Promise<ServiceCategoryItem> {
    return customerApi<ServiceCategoryItem>(
        `/customers/categories/${encodeURIComponent(slug)}`
    );
}

export function searchServiceCatalogue(
    query: string
): Promise<ServiceCategorySearchResponse> {
    return customerApi<ServiceCategorySearchResponse>(
        `/customers/categories/search?q=${encodeURIComponent(query)}`
    );
}

function appendLocationParams(
    params: URLSearchParams,
    loc?: {
        city?: string;
        pinCode?: string;
        location?: string;
        latitude?: number;
        longitude?: number;
    }
) {
    if (!loc) return;
    if (loc.city?.trim()) params.append("city", loc.city.trim());
    if (loc.pinCode?.trim()) params.append("pinCode", loc.pinCode.trim());
    if (loc.location?.trim()) params.append("location", loc.location.trim());
    if (typeof loc.latitude === "number" && Number.isFinite(loc.latitude)) {
        params.append("latitude", String(loc.latitude));
    }
    if (typeof loc.longitude === "number" && Number.isFinite(loc.longitude)) {
        params.append("longitude", String(loc.longitude));
    }
}

export function getServiceProfessionals(
    filter?: ProfessionalsQueryFilter
): Promise<PaginatedProfessionalsResponse | ServiceProfessionalItem[]> {
    const params = new URLSearchParams();
    params.append("paginated", "true");

    const cat = filter?.serviceType || filter?.category;
    if (cat && cat !== "All") {
        params.append("category", cat);
    }
    if (filter?.search?.trim()) {
        params.append("search", filter.search.trim());
    }
    if (typeof filter?.maxDistanceKm === "number" && filter.maxDistanceKm > 0) {
        params.append("maxDistanceKm", String(filter.maxDistanceKm));
    }
    if (typeof filter?.minRating === "number" && filter.minRating > 0) {
        params.append("minRating", String(filter.minRating));
    }
    if (typeof filter?.minExperience === "number" && filter.minExperience > 0) {
        params.append("minExperience", String(filter.minExperience));
    }
    if (filter?.availability && filter.availability !== "all") {
        params.append("availability", filter.availability);
    }
    if (typeof filter?.maxPrice === "number" && filter.maxPrice > 0) {
        params.append("maxPrice", String(filter.maxPrice));
    }
    if (filter?.sortBy) {
        params.append("sortBy", filter.sortBy);
    }
    if (typeof filter?.page === "number" && filter.page > 0) {
        params.append("page", String(filter.page));
    }
    if (typeof filter?.limit === "number" && filter.limit > 0) {
        params.append("limit", String(filter.limit));
    }
    appendLocationParams(params, filter);

    const qs = params.toString();
    return customerApi<PaginatedProfessionalsResponse | ServiceProfessionalItem[]>(
        `/customers/professionals${qs ? `?${qs}` : ""}`
    );
}

export function getServiceProfessionalById(
    providerId: string,
    locationCtx?: {
        city?: string;
        pinCode?: string;
        location?: string;
        latitude?: number;
        longitude?: number;
    }
): Promise<ProviderDetailData> {
    const params = new URLSearchParams();
    appendLocationParams(params, locationCtx);
    const qs = params.toString();
    return customerApi<ProviderDetailData>(
        `/customers/professionals/${encodeURIComponent(providerId)}${qs ? `?${qs}` : ""}`
    );
}

// 3. Service Requests
export interface CreateServiceRequestInput {
    category: string;
    subcategory?: string;
    serviceName: string;
    description: string;
    address: string;
    formattedAddress?: string;
    placeId?: string;
    city: string;
    pinCode: string;
    latitude?: number;
    longitude?: number;
    preferredDate: string;
    preferredTime: string;
    urgency?: "IMMEDIATE" | "TODAY" | "SCHEDULED" | "STANDARD" | "HIGH" | "EMERGENCY";
    budget?: number;
    preferredProviderId?: string;
    questionResponses?: ServiceRequestQuestionAnswer[];
    attachments?: File[];
}

export async function createServiceRequest(
    data: CreateServiceRequestInput
): Promise<{ success: boolean; message: string; request: CustomerServiceRequestItem }> {
    const hasFiles = Array.isArray(data.attachments) && data.attachments.length > 0;
    let request: CustomerServiceRequestItem;

    if (hasFiles) {
        const formData = new FormData();
        formData.append("category", data.category);
        if (data.subcategory) formData.append("subcategory", data.subcategory);
        formData.append("serviceName", data.serviceName);
        formData.append("description", data.description);
        formData.append("address", data.address);
        if (data.formattedAddress) formData.append("formattedAddress", data.formattedAddress);
        if (data.placeId) formData.append("placeId", data.placeId);
        formData.append("city", data.city);
        formData.append("pinCode", data.pinCode);
        if (typeof data.latitude === "number") formData.append("latitude", String(data.latitude));
        if (typeof data.longitude === "number") formData.append("longitude", String(data.longitude));
        formData.append("preferredDate", data.preferredDate);
        formData.append("preferredTime", data.preferredTime);
        formData.append("urgency", data.urgency || "TODAY");
        if (typeof data.budget === "number" && Number.isFinite(data.budget)) {
            formData.append("budget", String(data.budget));
        }
        if (data.preferredProviderId) {
            formData.append("preferredProviderId", data.preferredProviderId);
        }
        if (data.questionResponses && data.questionResponses.length > 0) {
            formData.append("questionResponses", JSON.stringify(data.questionResponses));
        }
        for (const file of data.attachments || []) {
            formData.append("attachments", file);
        }
        request = await customerApi<CustomerServiceRequestItem>("/customers/requests", {
            method: "POST",
            body: formData,
        });
    } else {
        const payload = { ...data };
        delete payload.attachments;
        request = await customerApi<CustomerServiceRequestItem>("/customers/requests", {
            method: "POST",
            body: JSON.stringify(payload),
        });
    }

    return {
        success: true,
        message:
            request.status === "NO_MATCH"
                ? `Request ${request.offerId} saved (status: NO_MATCH — no eligible nearby provider found).`
                : `Request ${request.offerId} submitted and booking ${request.bookingId || ""} created in REQUESTED status.`,
        request,
    };
}

export function getCustomerRequests(): Promise<CustomerServiceRequestItem[]> {
    return customerApi<CustomerServiceRequestItem[]>("/customers/requests");
}

export function cancelServiceRequest(
    offerId: string,
    reason?: string
): Promise<CustomerServiceRequestItem> {
    return customerApi<CustomerServiceRequestItem>(
        `/customers/requests/${encodeURIComponent(offerId)}/cancel`,
        {
            method: "PATCH",
            body: JSON.stringify({ reason }),
        }
    );
}

// 4. Bookings
export interface CustomerBookingsFilterOptions {
    filter?: string;
    status?: string;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
}

export function getCustomerBookings(
    filterOrOptions: string | CustomerBookingsFilterOptions = "ALL"
): Promise<CustomerBookingItem[]> {
    const opts =
        typeof filterOrOptions === "string"
            ? { filter: filterOrOptions }
            : filterOrOptions;
    const params = new URLSearchParams();
    params.set("filter", opts.filter || "ALL");
    if (opts.status && opts.status !== "ALL") params.set("status", opts.status);
    if (opts.date) params.set("date", opts.date);
    if (opts.dateFrom) params.set("dateFrom", opts.dateFrom);
    if (opts.dateTo) params.set("dateTo", opts.dateTo);
    return customerApi<CustomerBookingItem[]>(
        `/customers/bookings?${params.toString()}`
    );
}

export function getCustomerBookingById(bookingId: string): Promise<CustomerBookingItem> {
    return customerApi<CustomerBookingItem>(
        `/customers/bookings/${encodeURIComponent(bookingId)}`
    );
}

export async function confirmBooking(
    bookingId: string
): Promise<{ success: boolean; message: string; booking: CustomerBookingItem }> {
    const booking = await customerApi<CustomerBookingItem>(
        `/customers/bookings/${encodeURIComponent(bookingId)}/confirm`,
        { method: "PUT" }
    );
    return {
        success: true,
        message: "Thank you for confirming service completion!",
        booking,
    };
}

export async function cancelBooking(
    bookingId: string,
    reason?: string
): Promise<{ success: boolean; message: string; booking: CustomerBookingItem }> {
    const booking = await customerApi<CustomerBookingItem>(
        `/customers/bookings/${encodeURIComponent(bookingId)}/cancel`,
        {
            method: "PUT",
            body: JSON.stringify({ reason }),
        }
    );
    return {
        success: true,
        message: "Booking cancelled successfully.",
        booking,
    };
}

// 5. Manpower Requirements
export function createManpowerRequirement(data: {
    workType: string;
    numWorkers: number;
    description: string;
    address: string;
    city?: string;
    pinCode: string;
    requiredDate: string;
    durationDays?: number;
    budgetEstimated?: number;
}): Promise<ManpowerRequirementItem> {
    return customerApi<ManpowerRequirementItem>("/customers/manpower", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function getManpowerRequirements(): Promise<ManpowerRequirementItem[]> {
    return customerApi<ManpowerRequirementItem[]>("/customers/manpower");
}

// 6. Payments
export function getCustomerPayments(): Promise<CustomerPaymentItem[]> {
    return customerApi<CustomerPaymentItem[]>("/customers/payments");
}

// 7. Reviews
export function checkCustomerReviewEligibility(bookingId: string): Promise<ReviewEligibilityResponse> {
    return customerApi<ReviewEligibilityResponse>(
        `/reviews/eligibility/${encodeURIComponent(bookingId)}`
    );
}

export function submitReview(data: {
    bookingId: string;
    rating: number;
    comment?: string;
}): Promise<CustomerReviewItem> {
    return customerApi<CustomerReviewItem>("/customers/reviews", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function getCustomerReviews(): Promise<CustomerReviewItem[]> {
    return customerApi<CustomerReviewItem[]>("/customers/reviews");
}

export function reviseCustomerReview(
    reviewId: string,
    comment: string
): Promise<CustomerReviewItem> {
    return customerApi<CustomerReviewItem>(
        `/reviews/${encodeURIComponent(reviewId)}/revise`,
        {
            method: "PATCH",
            body: JSON.stringify({ comment }),
        }
    );
}

export function getCustomerReceivedReviews(): Promise<{
    summary: { totalReviews: number; averageRating: number };
    items: CustomerReviewItem[];
}> {
    return customerApi<{
        summary: { totalReviews: number; averageRating: number };
        items: CustomerReviewItem[];
    }>("/reviews/received");
}

// 8. Messages & Conversations
export function getCustomerConversations(): Promise<CustomerConversationItem[]> {
    return customerApi<CustomerConversationItem[]>("/customers/conversations");
}

export function getCustomerMessages(conversationId?: string): Promise<CustomerMessageItem[]> {
    const qs = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : "";
    return customerApi<CustomerMessageItem[]>(`/customers/messages${qs}`);
}

export function sendCustomerMessage(data: {
    conversationId: string;
    bookingId?: string;
    recipientId?: string;
    text: string;
}): Promise<CustomerMessageItem> {
    return customerApi<CustomerMessageItem>("/customers/messages", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function markCustomerConversationRead(
    conversationId: string
): Promise<{ updated: number }> {
    return customerApi<{ updated: number }>(
        `/customers/messages/${encodeURIComponent(conversationId)}/read`,
        { method: "PATCH" }
    );
}

// 9. Saved Addresses
export function getSavedAddresses(): Promise<CustomerSavedAddressItem[]> {
    return customerApi<CustomerSavedAddressItem[]>("/customers/addresses");
}

export function saveAddress(
    data: Omit<CustomerSavedAddressItem, "id" | "addressId">
): Promise<CustomerSavedAddressItem> {
    return customerApi<CustomerSavedAddressItem>("/customers/addresses", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function setDefaultAddress(addressId: string): Promise<CustomerSavedAddressItem[]> {
    return customerApi<CustomerSavedAddressItem[]>(
        `/customers/addresses/${encodeURIComponent(addressId)}/default`,
        { method: "PATCH" }
    );
}

export async function deleteAddress(addressId: string): Promise<void> {
    await customerApi(`/customers/addresses/${encodeURIComponent(addressId)}`, {
        method: "DELETE",
    });
}

// 10. Notifications
export function getCustomerNotifications(): Promise<CustomerNotificationItem[]> {
    return customerApi<CustomerNotificationItem[]>("/customers/notifications");
}

export function getCustomerNotificationsPaginated(options: {
    page?: number;
    limit?: number;
    type?: string;
    unreadOnly?: boolean;
} = {}): Promise<PaginatedCustomerNotifications> {
    const params = new URLSearchParams();
    params.set("paginated", "true");
    if (options.page) params.set("page", String(options.page));
    if (options.limit) params.set("limit", String(options.limit));
    if (options.type && options.type !== "ALL") params.set("type", options.type);
    if (options.unreadOnly) params.set("unreadOnly", "true");
    return customerApi<PaginatedCustomerNotifications>(
        `/customers/notifications?${params.toString()}`
    );
}

export async function markNotificationRead(id?: string): Promise<void> {
    const path = id
        ? `/customers/notifications/${encodeURIComponent(id)}/read`
        : "/customers/notifications/read";
    await customerApi(path, { method: "PUT" });
}

// 11. Support Tickets
export function getCustomerSupportTickets(): Promise<CustomerComplaintItem[]> {
    return customerApi<CustomerComplaintItem[]>("/customers/support");
}

export function createComplaint(data: {
    category: CustomerComplaintItem["category"];
    subject: string;
    description: string;
    bookingId?: string;
    attachments?: File[];
}): Promise<CustomerComplaintItem> {
    if (data.attachments && data.attachments.length > 0) {
        const formData = new FormData();
        formData.append("category", data.category);
        formData.append("subject", data.subject);
        formData.append("description", data.description);
        if (data.bookingId) {
            formData.append("bookingId", data.bookingId);
        }
        for (const file of data.attachments) {
            formData.append("attachments", file);
        }
        return customerApi<CustomerComplaintItem>("/customers/support", {
            method: "POST",
            body: formData,
        });
    }

    return customerApi<CustomerComplaintItem>("/customers/support", {
        method: "POST",
        body: JSON.stringify({
            category: data.category,
            subject: data.subject,
            description: data.description,
            ...(data.bookingId ? { bookingId: data.bookingId } : {}),
        }),
    });
}

export async function getCustomerTicketMessages(
    ticketId: string
): Promise<SupportTicketMessageItem[]> {
    const data = await customerApi<{ messages: SupportTicketMessageItem[] }>(
        `/customers/support/${encodeURIComponent(ticketId)}/messages`
    );
    return data.messages ?? [];
}

export function sendCustomerTicketMessage(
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
        return customerApi<SupportTicketMessageItem>(
            `/customers/support/${encodeURIComponent(ticketId)}/messages`,
            {
                method: "POST",
                body: formData,
            }
        );
    }

    return customerApi<SupportTicketMessageItem>(
        `/customers/support/${encodeURIComponent(ticketId)}/messages`,
        {
            method: "POST",
            body: JSON.stringify({ text }),
        }
    );
}

export interface ProviderServiceabilityResult {
    serviceable: boolean;
    distanceKm?: number;
    travelRadiusKm?: number;
    code?: string;
    message?: string;
}

export async function checkProviderServiceability(
    providerId: string,
    latitude: number,
    longitude: number
): Promise<ProviderServiceabilityResult> {
    return customerApi<ProviderServiceabilityResult>(
        `/customers/providers/${encodeURIComponent(providerId)}/check-serviceability`,
        {
            method: "POST",
            body: JSON.stringify({ latitude, longitude }),
        }
    );
}
