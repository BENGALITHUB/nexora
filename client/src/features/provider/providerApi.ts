import { env } from "../../config/environment";
import type { SupportTicketMessageItem } from "../../components/support/TicketSupportChatBox";
import {
    INITIAL_PROVIDER_PROFILE,
    INITIAL_BOOKINGS,
    INITIAL_EARNINGS,
    INITIAL_SETTLEMENTS,
    INITIAL_REVIEWS,
    INITIAL_NOTIFICATIONS,
    INITIAL_SUPPORT_TICKETS,
    type ProviderProfileData,
    type IncomingRequestItem,
    type ProviderBookingItem,
    type BookingTimelineItem,
    type EarningsSummary,
    type SettlementLedgerItem,
    type ReviewItem,
    type NotificationItem,
    type SupportTicketItem,
} from "./mockProviderData";

export type {
    ProviderProfileData,
    IncomingRequestItem,
    ProviderBookingItem,
    BookingTimelineItem,
    EarningsSummary,
    SettlementLedgerItem,
    ReviewItem,
    NotificationItem,
    SupportTicketItem,
};

const STORAGE_KEYS = {
    PROFILE: "nexora_provider_profile_v1",
    REQUESTS: "nexora_provider_requests_v1",
    BOOKINGS: "nexora_provider_bookings_v1",
    EARNINGS: "nexora_provider_earnings_v1",
    SETTLEMENTS: "nexora_provider_settlements_v1",
    REVIEWS: "nexora_provider_reviews_v1",
    NOTIFICATIONS: "nexora_provider_notifications_v1",
    SUPPORT: "nexora_provider_support_v1",
};

function getStorage<T>(key: string, fallback: T): T {
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : fallback;
    } catch {
        return fallback;
    }
}

function setStorage<T>(key: string, data: T): void {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch {
        // Ignore quota errors
    }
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

// 1. Fetch Profile
export async function getProviderProfile(): Promise<ProviderProfileData> {
    const res = await fetch(`${env.VITE_API_BASE_URL}/providers/profile`, {
        credentials: "include",
    });
    if (!res.ok) {
        throw new Error("Failed to fetch provider profile.");
    }
    const json = await res.json();
    if (!json.data) {
        throw new Error("Provider profile data is missing.");
    }
    setStorage(STORAGE_KEYS.PROFILE, json.data);
    return json.data as ProviderProfileData;
}

// 2. Update Availability
export async function updateProviderAvailability(data: {
    isAvailable: boolean;
    availabilityStatus?: "available" | "unavailable" | "on_break";
    workingStart?: string;
    workingEnd?: string;
    serviceDays?: string[];
    emergencyJobsEnabled?: boolean;
    temporaryOffDate?: string | null;
}): Promise<ProviderProfileData> {
    try {
        await fetch("/api/v1/providers/availability", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(data),
        });
    } catch {
        // Local fallback
    }

    const current = getStorage<ProviderProfileData>(STORAGE_KEYS.PROFILE, INITIAL_PROVIDER_PROFILE);
    const updated: ProviderProfileData = {
        ...current,
        providerProfile: {
            ...current.providerProfile,
            isAvailable: data.isAvailable,
            ...(data.availabilityStatus && { availabilityStatus: data.availabilityStatus }),
            ...(data.workingStart && { workingStart: data.workingStart }),
            ...(data.workingEnd && { workingEnd: data.workingEnd }),
            ...(data.serviceDays && { serviceDays: data.serviceDays }),
            ...(data.emergencyJobsEnabled !== undefined && { emergencyJobsEnabled: data.emergencyJobsEnabled }),
            ...(data.temporaryOffDate !== undefined && { temporaryOffDate: data.temporaryOffDate }),
        },
    };
    setStorage(STORAGE_KEYS.PROFILE, updated);
    return updated;
}

// 3. Update Profile & Skills & Rate Card
export async function updateProviderProfile(data: Partial<ProviderProfileData["providerProfile"]> & {
    fullName?: string;
    mobile?: string;
    bio?: string;
    address?: string;
    city?: string;
    pinCode?: string;
}): Promise<ProviderProfileData> {
    try {
        await fetch("/api/v1/providers/profile", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(data),
        });
    } catch {
        // Local fallback
    }

    const current = getStorage<ProviderProfileData>(STORAGE_KEYS.PROFILE, INITIAL_PROVIDER_PROFILE);
    const updated: ProviderProfileData = {
        ...current,
        fullName: data.fullName || current.fullName,
        mobile: data.mobile || current.mobile,
        bio: data.bio || current.bio,
        location: {
            ...current.location,
            address: data.address || current.location.address,
            city: data.city || current.location.city,
            pinCode: data.pinCode || current.location.pinCode,
        },
        providerProfile: {
            ...current.providerProfile,
            ...data,
        },
    };
    setStorage(STORAGE_KEYS.PROFILE, updated);
    return updated;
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
}): Promise<{ success: boolean; message: string }> {
    try {
        const res = await fetch("/api/v1/providers/kyc/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(data),
        });
        if (res.ok) {
            const json = await res.json();
            return { success: true, message: json.data?.message || "KYC submitted successfully." };
        }
    } catch {
        // Fall back to local update
    }

    const current = getStorage<ProviderProfileData>(STORAGE_KEYS.PROFILE, INITIAL_PROVIDER_PROFILE);
    const updated: ProviderProfileData = {
        ...current,
        providerProfile: {
            ...current.providerProfile,
            identityDocumentType: data.identityDocumentType,
            bankAccountName: data.bankAccountName,
            bankAccountLast4: data.bankAccountNumber.slice(-4),
            bankIfsc: data.bankIfsc,
            bankName: data.bankName,
            kycStatus: "pending",
            kycRemarks: data.remarks || "Dossier under verification by Cooch Behar regional desk.",
            kycSubmittedAt: new Date().toISOString(),
        },
    };
    setStorage(STORAGE_KEYS.PROFILE, updated);

    // Also add notification
    const notifications = getStorage<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    notifications.unshift({
        id: `NOTIF-${Date.now()}`,
        type: "KYC",
        title: "KYC Verification Resubmitted",
        message: "Your updated documents are queued for verification. Confirmation email has been sent.",
        link: "/provider/kyc",
        read: false,
        createdAt: "Just now",
    });
    setStorage(STORAGE_KEYS.NOTIFICATIONS, notifications);

    return {
        success: true,
        message: "KYC documents submitted successfully. Status updated to Pending.",
    };
}

// 5. Incoming Requests
export async function getIncomingRequests(): Promise<IncomingRequestItem[]> {
    const res = await fetch("/api/v1/providers/requests", { credentials: "include" });
    if (!res.ok) {
        throw new Error("Failed to fetch incoming service requests.");
    }
    const json = await res.json();
    return Array.isArray(json.data) ? json.data : [];
}

export async function respondToRequest(
    offerId: string,
    action: "accept" | "reject",
    reason?: string
): Promise<{ success: boolean; message: string; bookingId?: string }> {
    const res = await fetch(`/api/v1/providers/requests/${encodeURIComponent(offerId)}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, reason }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
        return {
            success: true,
            message:
                json.data?.message ||
                (action === "accept" ? "Request accepted!" : "Request declined."),
            bookingId: json.data?.bookingId,
        };
    }
    return {
        success: false,
        message: json.message || json.error?.message || "Unable to respond to this offer.",
    };
}

// 6. Bookings
export async function getProviderBookings(filter = "ALL"): Promise<ProviderBookingItem[]> {
    try {
        const res = await fetch(`/api/v1/providers/bookings?filter=${filter}`, { credentials: "include" });
        if (res.ok) {
            const json = await res.json();
            if (json.data && Array.isArray(json.data) && json.data.length > 0) {
                return json.data;
            }
        }
    } catch {
        // Fallback
    }

    const all = getStorage<ProviderBookingItem[]>(STORAGE_KEYS.BOOKINGS, INITIAL_BOOKINGS);
    if (filter === "UPCOMING") {
        return all.filter((b) => ["PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED"].includes(b.status));
    }
    if (filter === "IN_PROGRESS") {
        return all.filter((b) => ["PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED", "SERVICE_STARTED"].includes(b.status));
    }
    if (filter === "COMPLETED") {
        return all.filter((b) =>
            ["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"].includes(b.status)
        );
    }
    if (filter === "CANCELLED") {
        return all.filter((b) => b.status === "CANCELLED");
    }
    return all;
}

export async function updateBookingStatus(
    bookingId: string,
    nextStatus: ProviderBookingItem["status"],
    otp?: string,
    note?: string
): Promise<{ success: boolean; message: string }> {
    try {
        const res = await fetch(`/api/v1/providers/bookings/${bookingId}/status`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ status: nextStatus, otp, note }),
        });
        if (res.ok) {
            return { success: true, message: `Status updated to ${nextStatus}` };
        }
    } catch {
        // Local fallback
    }

    const bookings = getStorage<ProviderBookingItem[]>(STORAGE_KEYS.BOOKINGS, INITIAL_BOOKINGS);
    const idx = bookings.findIndex((b) => b.bookingId === bookingId || b.id === bookingId);
    if (idx !== -1) {
        if (nextStatus === "SERVICE_STARTED" && otp && otp !== bookings[idx].serviceOtp) {
            return { success: false, message: "Invalid 4-digit start OTP provided by customer." };
        }
        bookings[idx].status = nextStatus;
        if (nextStatus === "PAYMENT_COMPLETED" || nextStatus === "SERVICE_COMPLETED") {
            bookings[idx].paymentStatus = "PAID";
        }
        bookings[idx].timeline.push({
            status: nextStatus,
            timestamp: "Just now",
            note: note || `Progressed to ${nextStatus}`,
        });
        setStorage(STORAGE_KEYS.BOOKINGS, bookings);
        return { success: true, message: `Booking updated to ${nextStatus.replace(/_/g, " ")}` };
    }
    return { success: false, message: "Booking not found." };
}

// 7. Earnings
export async function getProviderEarnings(): Promise<EarningsSummary> {
    try {
        const res = await fetch("/api/v1/providers/earnings", { credentials: "include" });
        if (res.ok) {
            const json = await res.json();
            if (json.data) return { ...INITIAL_EARNINGS, ...json.data };
        }
    } catch {
        // Fallback
    }
    return getStorage<EarningsSummary>(STORAGE_KEYS.EARNINGS, INITIAL_EARNINGS);
}

// 8. Settlements
export async function getProviderSettlements(): Promise<SettlementLedgerItem[]> {
    return getStorage<SettlementLedgerItem[]>(STORAGE_KEYS.SETTLEMENTS, INITIAL_SETTLEMENTS);
}

// 9. Reviews
export async function getProviderReviews(): Promise<ReviewItem[]> {
    return getStorage<ReviewItem[]>(STORAGE_KEYS.REVIEWS, INITIAL_REVIEWS);
}

// 10. Notifications
export async function getProviderNotifications(): Promise<NotificationItem[]> {
    try {
        const res = await fetch("/api/v1/providers/notifications", { credentials: "include" });
        if (res.ok) {
            const json = await res.json();
            if (json.data && Array.isArray(json.data) && json.data.length > 0) {
                return json.data;
            }
        }
    } catch {
        // Fallback
    }
    return getStorage<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
}

export async function markNotificationRead(id?: string): Promise<void> {
    try {
        if (id) {
            await fetch(`/api/v1/providers/notifications/${id}/read`, { method: "PUT", credentials: "include" });
        } else {
            await fetch("/api/v1/providers/notifications/read-all", { method: "PUT", credentials: "include" });
        }
    } catch {
        // Fallback
    }

    const items = getStorage<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const updated = items.map((n) => (id ? (n.id === id ? { ...n, read: true } : n) : { ...n, read: true }));
    setStorage(STORAGE_KEYS.NOTIFICATIONS, updated);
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
    try {
        const items = await providerSupportFetch<SupportTicketItem[]>("/providers/support");
        setStorage(STORAGE_KEYS.SUPPORT, items);
        return items;
    } catch {
        return getStorage<SupportTicketItem[]>(STORAGE_KEYS.SUPPORT, INITIAL_SUPPORT_TICKETS);
    }
}

export async function createSupportTicket(data: {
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

// 12. Booking-Linked Customer Chat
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
