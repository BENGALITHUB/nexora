import { env } from "../../config/environment";
import type { SupportTicketMessageItem } from "../../components/support/TicketSupportChatBox";

export interface WeekdayBreakItem {
    id?: string;
    startTime: string;
    endTime: string;
    label?: string;
}

export interface WeekdayScheduleEntry {
    day:
        | "Monday"
        | "Tuesday"
        | "Wednesday"
        | "Thursday"
        | "Friday"
        | "Saturday"
        | "Sunday";
    enabled: boolean;
    startTime: string;
    endTime: string;
    breaks: WeekdayBreakItem[];
}

export interface TemporaryUnavailablePeriodItem {
    id?: string;
    date: string;
    fullDay: boolean;
    startTime?: string | null;
    endTime?: string | null;
    reason?: string;
}

export interface ProviderProfileData {
    id: string;
    fullName: string;
    email: string;
    mobile: string;
    role: "provider" | "admin" | "customer";
    status: "active" | "pending" | "suspended" | "rejected";
    createdAt?: string;
    emailVerified?: boolean;
    phoneVerified?: boolean;
    profilePhoto: string;
    bio: string;
    location: {
        address: string;
        city: string;
        district: string;
        state: string;
        pinCode: string;
    };
    providerProfile: {
        mainCategory: string;
        additionalCategories: string[];
        skills: string[];
        yearsExperience: number;
        serviceArea: string;
        workingStart: string;
        workingEnd: string;
        breakStart?: string | null;
        breakEnd?: string | null;
        serviceDays: string[];
        weeklySchedule?: WeekdayScheduleEntry[];
        temporaryUnavailablePeriods?: TemporaryUnavailablePeriodItem[];
        expectedCharges: number;
        isAvailable: boolean;
        availabilityStatus: "available" | "unavailable" | "on_break";
        emergencyJobsEnabled: boolean;
        acceptingOngoingEnquiries?: boolean;
        temporaryOffDate: string | null;
        travelRadiusKm: number;
        workingAddress?: string | null;
        workingPlaceId?: string | null;
        workingLocationUpdatedAt?: string | null;
        latitude?: number | null;
        longitude?: number | null;
        kycStatus: "not_submitted" | "pending" | "under_review" | "verified" | "rejected" | "resubmission_required";
        kycRemarks: string | null;
        kycSubmittedAt?: string;
        identityDocumentType: string;
        bankAccountName: string;
        bankAccountLast4: string;
        bankIfsc: string;
        bankName: string;
        todayBookingsCount: number;
        completedJobsCount: number;
        averageRating: number;
        reviewsCount?: number;
        totalEarnings: number;
        pendingSettlements: number;
    };
}

export interface IncomingRequestItem {
    id: string;
    customer: string;
    phone: string;
    service: string;
    category: string;
    description: string;
    location: string;
    distance: string;
    date: string;
    time: string;
    urgency: "EMERGENCY" | "SAME_DAY" | "SCHEDULED";
    budget: string;
    expiresAt: string;
    status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
}

export interface BookingTimelineItem {
    status: string;
    timestamp: string;
    note: string;
}

export interface ProviderBookingItem {
    id: string;
    bookingId: string;
    customerName: string;
    customerPhone: string;
    serviceName: string;
    category: string;
    address: string;
    formattedAddress?: string;
    placeId?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    scheduledDate: string;
    scheduledTime: string;
    amount: number;
    commission: number;
    providerNet: number;
    paymentMethod: "CASH" | "ONLINE" | "UPI";
    paymentStatus: "PENDING" | "PAID";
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
    serviceOtp: string;
    hasReview?: boolean;
    confirmedAt?: string;
    notes?: string;
    timeline: BookingTimelineItem[];
}

export interface EarningsSummary {
    totalEarnings: string;
    grossVolume: string;
    platformCommission: string;
    monthEarnings: string;
    weekEarnings: string;
    pendingSettlements: string;
    completedSettlements: string;
    settlementCycle: string;
    bankDetails: {
        accountName: string;
        accountLast4: string;
        ifsc: string;
        bankName: string;
    };
    recentTransactions: {
        id: string;
        bookingId: string;
        date: string;
        customerName: string;
        service: string;
        grossAmount: number;
        commissionFee: number;
        netPayout: number;
        status: "SETTLED" | "PENDING_DISBURSEMENT" | "PROCESSING";
        payoutMethod: "IMPS" | "UPI" | "CASH" | "ONLINE";
    }[];
}

export interface SettlementLedgerItem {
    id: string;
    batchId: string;
    amount: number;
    utrNumber: string;
    bankName: string;
    accountMasked: string;
    date: string;
    status: "PROCESSED" | "INITIATED" | "PENDING";
    period: string;
}

export interface ReviewItem {
    id: string;
    customerName: string;
    bookingId: string;
    rating: number;
    date: string;
    service: string;
    comment: string;
    verifiedBadge: boolean;
    providerReply?: string;
}

export interface NotificationItem {
    id: string;
    type: "KYC" | "BOOKING" | "PAYMENT" | "SYSTEM" | "SECURITY" | "ANNOUNCEMENT" | "OFFER";
    title: string;
    message: string;
    link: string;
    read: boolean;
    createdAt: string;
}

export interface SupportTicketItem {
    id: string;
    ticketId: string;
    category: "PAYMENT_DISPUTE" | "CUSTOMER_ISSUE" | "KYC_INQUIRY" | "APP_ISSUE" | "SAFETY_REPORT";
    subject: string;
    description: string;
    attachments?: Array<{
        publicId: string;
        secureUrl: string;
        resourceType: string;
        format?: string;
        originalName?: string;
        mimeType?: string;
        bytes?: number;
    }>;
    status: "OPEN" | "IN_PROGRESS" | "UNDER_REVIEW" | "RESOLVED" | "CLOSED" | "REJECTED";
    createdAt: string;
    updatedAt: string;
    resolutionNote?: string;
}

export class ProviderApiError extends Error {
    code: string;
    status: number;

    constructor(code: string, message: string, status: number) {
        super(message);
        this.code = code;
        this.status = status;
    }
}

interface ApiEnvelope<T> {
    success: true;
    data: T;
}

interface ErrorEnvelope {
    success: false;
    error: {
        code: string;
        message: string;
    };
}

function getCookie(name: string): string | undefined {
    if (typeof document === "undefined") return undefined;
    const prefix = `${name}=`;
    return document.cookie
        .split(";")
        .map((c) => c.trim())
        .find((c) => c.startsWith(prefix))
        ?.slice(prefix.length);
}

let refreshing: Promise<unknown> | undefined;

async function providerRequest<T>(
    path: string,
    init: RequestInit = {},
    allowRefresh = true
): Promise<T> {
    const csrf = getCookie("nexora_csrf");
    const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;

    let response: Response;
    try {
        response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
            cache: "no-store",
            ...init,
            credentials: "include",
            headers: {
                ...(isFormData ? {} : { "Content-Type": "application/json" }),
                ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
                ...init.headers,
            },
        });
    } catch {
        throw new ProviderApiError(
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
            refreshing ??= providerRequest("/auth/refresh", { method: "POST" }, false).finally(
                () => {
                    refreshing = undefined;
                }
            );
            await refreshing;
            return providerRequest<T>(path, init, false);
        }
        throw new ProviderApiError(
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
    if (parts.length === 0) return "PR";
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

export const EMPTY_PROVIDER_PROFILE: ProviderProfileData = {
    id: "",
    fullName: "Loading...",
    email: "",
    mobile: "",
    role: "provider",
    status: "pending",
    bio: "",
    profilePhoto: "",
    location: {
        address: "",
        city: "",
        district: "",
        state: "",
        pinCode: "",
    },
    providerProfile: {
        mainCategory: "",
        additionalCategories: [],
        skills: [],
        yearsExperience: 0,
        expectedCharges: 0,
        serviceArea: "",
        travelRadiusKm: 0,
        isAvailable: false,
        availabilityStatus: "unavailable",
        workingStart: "08:00",
        workingEnd: "20:00",
        serviceDays: [],
        emergencyJobsEnabled: false,
        temporaryOffDate: null,
        kycStatus: "pending",
        kycRemarks: "",
        kycSubmittedAt: "",
        identityDocumentType: "",
        bankAccountName: "",
        bankAccountLast4: "",
        bankIfsc: "",
        bankName: "",
        todayBookingsCount: 0,
        completedJobsCount: 0,
        averageRating: 0,
        totalEarnings: 0,
        pendingSettlements: 0,
    },
};

// 1. Fetch Profile (Live MongoDB data)
export function getProviderProfile(): Promise<ProviderProfileData> {
    return providerRequest<ProviderProfileData>("/providers/profile");
}

// 2. Update Availability
export async function updateProviderAvailability(data: {
    isAvailable: boolean;
    availabilityStatus?: "available" | "unavailable" | "on_break";
    workingStart?: string;
    workingEnd?: string;
    breakStart?: string | null;
    breakEnd?: string | null;
    serviceDays?: string[];
    weeklySchedule?: WeekdayScheduleEntry[];
    temporaryUnavailablePeriods?: TemporaryUnavailablePeriodItem[];
    emergencyJobsEnabled?: boolean;
    temporaryOffDate?: string | null;
}): Promise<ProviderProfileData> {
    await providerRequest("/providers/availability", {
        method: "PUT",
        body: JSON.stringify(data),
    });
    return getProviderProfile();
}

// 3. Update Profile, Skills & Rate Card
export function updateProviderProfile(
    data: Partial<ProviderProfileData["providerProfile"]> & {
        fullName?: string;
        mobile?: string;
        bio?: string;
        address?: string;
        city?: string;
        district?: string;
        state?: string;
        pinCode?: string;
    }
): Promise<ProviderProfileData> {
    return providerRequest<ProviderProfileData>("/providers/profile", {
        method: "PUT",
        body: JSON.stringify(data),
    });
}

// 3b. Upload Provider Profile Photo
export function uploadProviderAvatar(file: File): Promise<{
    avatarUrl: string;
    publicId: string;
    provider: ProviderProfileData;
}> {
    const formData = new FormData();
    formData.append("avatar", file);
    return providerRequest<{
        avatarUrl: string;
        publicId: string;
        provider: ProviderProfileData;
    }>("/providers/profile/avatar", {
        method: "POST",
        body: formData,
    });
}

// 4. Submit KYC
export async function submitProviderKyc(data: {
    identityDocumentType: string;
    panNumber?: string;
    bankAccountName: string;
    bankAccountNumber: string;
    bankIfsc: string;
    bankName: string;
    remarks?: string;
}): Promise<{ success: boolean; kycStatus?: string; message: string }> {
    const res = await providerRequest<{ kycStatus?: string; message: string }>(
        "/providers/kyc/submit",
        {
            method: "POST",
            body: JSON.stringify(data),
        }
    );
    return {
        success: true,
        kycStatus: res.kycStatus,
        message: res.message || "KYC documents submitted successfully.",
    };
}

// 5. Incoming Requests
export async function getIncomingRequests(): Promise<IncomingRequestItem[]> {
    const items = await providerRequest<IncomingRequestItem[]>("/providers/requests");
    return Array.isArray(items) ? items : [];
}

export async function respondToRequest(
    offerId: string,
    action: "accept" | "reject",
    reason?: string
): Promise<{ success: boolean; offerId?: string; status?: string; message: string; bookingId?: string }> {
    const res = await providerRequest<{
        offerId?: string;
        status?: string;
        message: string;
        bookingId?: string;
    }>(`/providers/requests/${encodeURIComponent(offerId)}/respond`, {
        method: "POST",
        body: JSON.stringify({ action, reason }),
    });
    return {
        success: true,
        offerId: res.offerId,
        status: res.status,
        bookingId: res.bookingId,
        message: res.message || (action === "accept" ? "Request accepted!" : "Request rejected."),
    };
}

export interface ScheduleSlotItem {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    startMinutes: number;
    endMinutes: number;
    type: "BOOKED" | "ONGOING" | "AVAILABLE" | "BREAK" | "UNAVAILABLE";
    stage?: "UPCOMING" | "ONGOING" | "COMPLETED";
    bookingStatus?: string;
    bookingId?: string;
    engagementId?: string;
    agreedFrequency?: string;
    preferredDays?: string[];
    startDate?: string;
    endDate?: string;
    durationType?: string;
    pricingBasis?: string;
    serviceName?: string;
    category?: string;
    customerName?: string;
    customerPhone?: string | null;
    location?: string;
    contactUnlocked?: boolean;
    distanceKm?: number | null;
    amount?: number;
    reason?: string;
}

export interface ScheduleDaySummary {
    date: string;
    weekday: string;
    dayStatus: "ACTIVE" | "DAY_OFF" | "VACATION" | "UNAVAILABLE";
    unavailableReason: string | null;
    bookedJobsCount: number;
    ongoingCommitmentsCount?: number;
    availableSlotsCount: number;
    breakPeriodsCount: number;
    unavailablePeriodsCount: number;
    slots: ScheduleSlotItem[];
}

export interface SchedulePendingOfferItem {
    id: string;
    serviceName: string;
    category: string;
    requestedDate: string;
    preferredTime: string;
    urgency: string;
    locality: string;
    distanceKm: number | null;
    budget: number | null;
    expiresAt: string;
}

export interface ProviderScheduleResponse {
    view: "daily" | "weekly";
    selectedDate: string;
    startDate: string;
    endDate: string;
    workingHours: {
        workingStart: string;
        workingEnd: string;
        breakStart: string | null;
        breakEnd: string | null;
        serviceDays: string[];
        weeklySchedule?: WeekdayScheduleEntry[];
        isAvailable: boolean;
        availabilityStatus: "available" | "unavailable" | "on_break";
        temporaryOffDate: string | null;
        activeWindowHours: number;
    };
    summary: {
        bookedJobsCount: number;
        availableSlotsCount: number;
        breakPeriodsCount: number;
        unavailablePeriodsCount: number;
        pendingOffersCount: number;
    };
    days: ScheduleDaySummary[];
    pendingOffers: SchedulePendingOfferItem[];
}

// 5b. Provider Dynamic Schedule (Daily & Weekly)
export function getProviderSchedule(
    view: "daily" | "weekly",
    date: string
): Promise<ProviderScheduleResponse> {
    const query = new URLSearchParams({ view, date }).toString();
    return providerRequest<ProviderScheduleResponse>(`/providers/schedule?${query}`);
}

// 6. Bookings
export async function getProviderBookings(filter = "ALL"): Promise<ProviderBookingItem[]> {
    const items = await providerRequest<ProviderBookingItem[]>(
        `/providers/bookings?filter=${encodeURIComponent(filter)}`
    );
    return Array.isArray(items) ? items : [];
}

export interface ProviderBookingLocationData {
    bookingId: string;
    status: string;
    address: string;
    formattedAddress: string;
    placeId: string | null;
    latitude: number | null;
    longitude: number | null;
    hasCoordinates: boolean;
    providerWorkingLocation: {
        address: string | null;
        latitude: number | null;
        longitude: number | null;
    };
}

export interface ProviderBookingDirectionsResponse {
    routeAvailable: boolean;
    origin: { latitude: number; longitude: number };
    destination: {
        latitude: number | null;
        longitude: number | null;
        formattedAddress: string;
    };
    distanceKm: number | null;
    durationSeconds: number | null;
    durationText: string | null;
    encodedPolyline: string | null;
    googleMapsUrl: string;
    message?: string;
}

export function getBookingLocation(bookingId: string): Promise<ProviderBookingLocationData> {
    return providerRequest<ProviderBookingLocationData>(
        `/providers/bookings/${encodeURIComponent(bookingId)}/location`
    );
}

export function getBookingDirections(
    bookingId: string,
    payload: {
        originMode: "current" | "working_location";
        originLatitude?: number;
        originLongitude?: number;
    }
): Promise<ProviderBookingDirectionsResponse> {
    return providerRequest<ProviderBookingDirectionsResponse>(
        `/providers/bookings/${encodeURIComponent(bookingId)}/directions`,
        {
            method: "POST",
            body: JSON.stringify(payload),
        }
    );
}

export async function updateBookingStatus(
    bookingId: string,
    nextStatus: ProviderBookingItem["status"],
    otp?: string,
    note?: string
): Promise<{ success: boolean; message: string }> {
    await providerRequest(`/providers/bookings/${encodeURIComponent(bookingId)}/status`, {
        method: "PUT",
        body: JSON.stringify({ status: nextStatus, otp, note }),
    });
    return { success: true, message: `Booking updated to ${nextStatus.replace(/_/g, " ")}` };
}

// 7. Earnings
export function getProviderEarnings(): Promise<EarningsSummary> {
    return providerRequest<EarningsSummary>("/providers/earnings");
}

// 8. Settlements (live array when settlements module is active; empty until then)
export async function getProviderSettlements(): Promise<SettlementLedgerItem[]> {
    return [];
}

export interface TwoWayReviewItem {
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
    comment: string;
    moderationStatus: "PUBLISHED" | "FLAGGED" | "HIDDEN" | "REMOVED" | "REVISION_REQUIRED";
    revisionRequested?: boolean;
    revisionReason?: string;
    submittedAt: string;
    date: string;
    verifiedBooking: boolean;
    providerReply?: string;
}

export interface ProviderReviewEligibility {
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

// 9. Reviews (Two-Way Review System)
export function checkProviderReviewEligibility(
    bookingId: string
): Promise<ProviderReviewEligibility> {
    return providerRequest<ProviderReviewEligibility>(
        `/reviews/eligibility/${encodeURIComponent(bookingId)}`
    );
}

export function submitProviderReview(data: {
    bookingId: string;
    rating: number;
    comment?: string;
}): Promise<TwoWayReviewItem> {
    return providerRequest<TwoWayReviewItem>("/reviews", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function getProviderSubmittedReviews(): Promise<TwoWayReviewItem[]> {
    return providerRequest<TwoWayReviewItem[]>("/reviews/submitted");
}

export function reviseProviderReview(
    reviewId: string,
    comment: string
): Promise<TwoWayReviewItem> {
    return providerRequest<TwoWayReviewItem>(
        `/reviews/${encodeURIComponent(reviewId)}/revise`,
        {
            method: "PATCH",
            body: JSON.stringify({ comment }),
        }
    );
}

export function getProviderReceivedReviews(): Promise<{
    summary: { totalReviews: number; averageRating: number };
    items: TwoWayReviewItem[];
}> {
    return providerRequest<{
        summary: { totalReviews: number; averageRating: number };
        items: TwoWayReviewItem[];
    }>("/reviews/received");
}

export async function getProviderReviews(): Promise<ReviewItem[]> {
    const res = await getProviderReceivedReviews();
    return res.items.map((r) => ({
        id: r.id,
        customerName: r.reviewerName,
        bookingId: r.bookingId,
        rating: r.rating,
        date: r.date,
        service: r.serviceName,
        comment: r.comment,
        verifiedBadge: r.verifiedBooking,
        providerReply: r.providerReply,
    }));
}

// 10. Notifications
export async function getProviderNotifications(): Promise<NotificationItem[]> {
    const items = await providerRequest<
        Array<NotificationItem & { _id?: string }>
    >("/providers/notifications");
    if (!Array.isArray(items)) return [];
    return items.map((n) => ({
        ...n,
        id: n.id || n._id || String(Math.random()),
    }));
}

export async function markNotificationRead(id?: string): Promise<void> {
    if (id) {
        await providerRequest(`/providers/notifications/${encodeURIComponent(id)}/read`, {
            method: "PUT",
        });
    } else {
        await providerRequest("/providers/notifications/read-all", {
            method: "PUT",
        });
    }
}

function providerCsrfToken(): string | undefined {
    if (typeof document === "undefined") return undefined;
    return document.cookie
        .split("; ")
        .find((value) => value.startsWith("nexora_csrf="))
        ?.split("=")
        .slice(1)
        .join("=");
}

async function providerSupportFetch<T>(
    path: string,
    init: RequestInit = {}
): Promise<T> {
    const csrf = providerCsrfToken();
    const isFormData = init.body instanceof FormData;
    const res = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
        ...init,
        credentials: "include",
        headers: {
            ...(isFormData ? {} : { "Content-Type": "application/json" }),
            ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
            ...init.headers,
        },
    });
    const payload = (await res.json().catch(() => null)) as
        | { success: true; data: T }
        | { success: false; error?: { message?: string } }
        | null;
    if (!res.ok || !payload || !payload.success) {
        const message =
            payload && !payload.success
                ? payload.error?.message
                : undefined;
        throw new Error(message || "Support request failed.");
    }
    return payload.data;
}

// 11. Support Tickets
export async function getSupportTickets(): Promise<SupportTicketItem[]> {
    const items = await providerSupportFetch<Array<SupportTicketItem & { _id?: string }>>(
        "/providers/support"
    );
    if (!Array.isArray(items)) return [];
    return items.map((t) => ({
        ...t,
        id: t.id || t._id || t.ticketId,
    }));
}

export function createSupportTicket(data: {
    category: SupportTicketItem["category"];
    subject: string;
    description: string;
    attachments?: File[];
}): Promise<SupportTicketItem> {
    if (data.attachments && data.attachments.length > 0) {
        const formData = new FormData();
        formData.append("category", data.category);
        formData.append("subject", data.subject);
        formData.append("description", data.description);
        for (const file of data.attachments) {
            formData.append("attachments", file);
        }
        return providerSupportFetch<SupportTicketItem>("/providers/support", {
            method: "POST",
            body: formData,
        });
    }

    return providerSupportFetch<SupportTicketItem>("/providers/support", {
        method: "POST",
        body: JSON.stringify({
            category: data.category,
            subject: data.subject,
            description: data.description,
        }),
    });
}

export async function getProviderTicketMessages(
    ticketId: string
): Promise<SupportTicketMessageItem[]> {
    const data = await providerSupportFetch<{ messages: SupportTicketMessageItem[] }>(
        `/providers/support/${encodeURIComponent(ticketId)}/messages`
    );
    return data.messages ?? [];
}

export function sendProviderTicketMessage(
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
        return providerSupportFetch<SupportTicketMessageItem>(
            `/providers/support/${encodeURIComponent(ticketId)}/messages`,
            {
                method: "POST",
                body: formData,
            }
        );
    }

    return providerSupportFetch<SupportTicketMessageItem>(
        `/providers/support/${encodeURIComponent(ticketId)}/messages`,
        {
            method: "POST",
            body: JSON.stringify({ text }),
        }
    );
}

export const EMPTY_PROVIDER_PROFILE: ProviderProfileData = {
    id: "",
    fullName: "Loading...",
    email: "",
    mobile: "",
    role: "provider",
    status: "pending",
    bio: "",
    profilePhoto: "",
    location: {
        address: "",
        city: "",
        district: "",
        state: "",
        pinCode: "",
    },
    providerProfile: {
        mainCategory: "",
        additionalCategories: [],
        skills: [],
        yearsExperience: 0,
        expectedCharges: 0,
        serviceArea: "",
        travelRadiusKm: 0,
        isAvailable: false,
        availabilityStatus: "unavailable",
        workingStart: "08:00",
        workingEnd: "20:00",
        serviceDays: [],
        emergencyJobsEnabled: false,
        temporaryOffDate: null,
        kycStatus: "pending",
        kycRemarks: "",
        kycSubmittedAt: "",
        identityDocumentType: "",
        bankAccountName: "",
        bankAccountLast4: "",
        bankIfsc: "",
        bankName: "",
        todayBookingsCount: 0,
        completedJobsCount: 0,
        averageRating: 0,
        totalEarnings: 0,
        pendingSettlements: 0,
    },
};

export interface ProviderConversationItem {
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
    isReadOnly: boolean;
    canSend: boolean;
    readOnlyAt?: string;
    readOnlyReason?: string;
}

export interface ProviderMessageItem {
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

export function getProviderConversations(): Promise<ProviderConversationItem[]> {
    return providerSupportFetch<ProviderConversationItem[]>("/chat/conversations");
}

export function getProviderMessages(
    conversationId?: string
): Promise<ProviderMessageItem[]> {
    const qs = conversationId
        ? `?conversationId=${encodeURIComponent(conversationId)}`
        : "";
    return providerSupportFetch<ProviderMessageItem[]>(`/chat/messages${qs}`);
}

export function sendProviderMessage(data: {
    conversationId: string;
    bookingId?: string;
    recipientId?: string;
    text: string;
}): Promise<ProviderMessageItem> {
    return providerSupportFetch<ProviderMessageItem>("/chat/messages", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function markProviderConversationRead(
    conversationId: string
): Promise<{ updated: number }> {
    return providerSupportFetch<{ updated: number }>(
        `/chat/conversations/${encodeURIComponent(conversationId)}/read`,
        { method: "PATCH" }
    );
}
