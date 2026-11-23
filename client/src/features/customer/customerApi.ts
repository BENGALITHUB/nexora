import {
    INITIAL_CUSTOMER_PROFILE,
    INITIAL_CATEGORIES,
    INITIAL_PROFESSIONALS,
    INITIAL_CUSTOMER_REQUESTS,
    INITIAL_CUSTOMER_BOOKINGS,
    INITIAL_MANPOWER_REQUIREMENTS,
    INITIAL_CUSTOMER_MESSAGES,
    INITIAL_CUSTOMER_PAYMENTS,
    INITIAL_CUSTOMER_REVIEWS,
    INITIAL_SAVED_ADDRESSES,
    INITIAL_CUSTOMER_NOTIFICATIONS,
    INITIAL_CUSTOMER_COMPLAINTS,
    type CustomerProfileData,
    type ServiceCategoryItem,
    type ServiceProfessionalItem,
    type CustomerServiceRequestItem,
    type CustomerBookingItem,
    type ManpowerRequirementItem,
    type CustomerMessageItem,
    type CustomerPaymentItem,
    type CustomerReviewItem,
    type CustomerSavedAddressItem,
    type CustomerNotificationItem,
    type CustomerComplaintItem,
} from "./mockCustomerData";

export type {
    CustomerProfileData,
    ServiceCategoryItem,
    ServiceProfessionalItem,
    CustomerServiceRequestItem,
    CustomerBookingItem,
    ManpowerRequirementItem,
    CustomerMessageItem,
    CustomerPaymentItem,
    CustomerReviewItem,
    CustomerSavedAddressItem,
    CustomerNotificationItem,
    CustomerComplaintItem,
};

const STORAGE_KEYS = {
    PROFILE: "nexora_customer_profile_v1",
    REQUESTS: "nexora_customer_requests_v1",
    BOOKINGS: "nexora_customer_bookings_v1",
    MANPOWER: "nexora_customer_manpower_v1",
    MESSAGES: "nexora_customer_messages_v1",
    PAYMENTS: "nexora_customer_payments_v1",
    REVIEWS: "nexora_customer_reviews_v1",
    ADDRESSES: "nexora_customer_addresses_v1",
    NOTIFICATIONS: "nexora_customer_notifications_v1",
    COMPLAINTS: "nexora_customer_complaints_v1",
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
        // Ignore quota limits
    }
}

// 1. Get Customer Profile
export async function getCustomerProfile(): Promise<CustomerProfileData> {
    try {
        const res = await fetch("/api/v1/customers/overview", { credentials: "include" });
        if (res.ok) {
            const json = await res.json();
            if (json.data?.customer) {
                const combined: CustomerProfileData = {
                    ...INITIAL_CUSTOMER_PROFILE,
                    ...json.data.customer,
                    stats: json.data.stats || INITIAL_CUSTOMER_PROFILE.stats,
                };
                setStorage(STORAGE_KEYS.PROFILE, combined);
                return combined;
            }
        }
    } catch {
        // Fallback
    }
    return getStorage<CustomerProfileData>(STORAGE_KEYS.PROFILE, INITIAL_CUSTOMER_PROFILE);
}

// 2. Update Profile
export async function updateCustomerProfile(data: {
    fullName?: string;
    mobile?: string;
    address?: string;
    city?: string;
    pinCode?: string;
}): Promise<CustomerProfileData> {
    const current = getStorage<CustomerProfileData>(STORAGE_KEYS.PROFILE, INITIAL_CUSTOMER_PROFILE);
    const updated: CustomerProfileData = {
        ...current,
        fullName: data.fullName || current.fullName,
        mobile: data.mobile || current.mobile,
        location: {
            ...current.location,
            address: data.address || current.location.address,
            city: data.city || current.location.city,
            pinCode: data.pinCode || current.location.pinCode,
        },
    };
    setStorage(STORAGE_KEYS.PROFILE, updated);
    return updated;
}

// 3. Service Categories
export async function getServiceCategories(): Promise<ServiceCategoryItem[]> {
    try {
        const res = await fetch("/api/v1/customers/categories");
        if (res.ok) {
            const json = await res.json();
            if (json.data && Array.isArray(json.data) && json.data.length > 0) {
                return json.data;
            }
        }
    } catch {
        // Fallback
    }
    return INITIAL_CATEGORIES;
}

// 4. Professionals
export async function getServiceProfessionals(filter?: {
    category?: string;
    search?: string;
}): Promise<ServiceProfessionalItem[]> {
    try {
        const params = new URLSearchParams();
        if (filter?.category && filter.category !== "All") params.append("category", filter.category);
        if (filter?.search) params.append("search", filter.search);

        const res = await fetch(`/api/v1/customers/professionals?${params.toString()}`);
        if (res.ok) {
            const json = await res.json();
            if (json.data && Array.isArray(json.data) && json.data.length > 0) {
                return json.data;
            }
        }
    } catch {
        // Fallback
    }

    let list = INITIAL_PROFESSIONALS;
    if (filter?.category && filter.category !== "All") {
        list = list.filter((p) => p.mainCategory.toLowerCase() === filter.category?.toLowerCase());
    }
    if (filter?.search) {
        const s = filter.search.toLowerCase();
        list = list.filter(
            (p) =>
                p.fullName.toLowerCase().includes(s) ||
                p.mainCategory.toLowerCase().includes(s) ||
                p.skills.some((sk) => sk.toLowerCase().includes(s))
        );
    }
    return list;
}

// 5. Create Service Request
export async function createServiceRequest(data: {
    category: string;
    subcategory?: string;
    serviceName: string;
    description: string;
    address: string;
    city?: string;
    pinCode: string;
    preferredDate: string;
    preferredTime: string;
    urgency?: "STANDARD" | "HIGH" | "EMERGENCY";
    budget?: number;
}): Promise<{ success: boolean; message: string; request?: CustomerServiceRequestItem }> {
    try {
        const res = await fetch("/api/v1/customers/requests", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(data),
        });
        if (res.ok) {
            const json = await res.json();
            return { success: true, message: "Request placed successfully! Matching nearest technicians.", request: json.data };
        }
    } catch {
        // Fallback
    }

    const requests = getStorage<CustomerServiceRequestItem[]>(STORAGE_KEYS.REQUESTS, INITIAL_CUSTOMER_REQUESTS);
    const newReq: CustomerServiceRequestItem = {
        id: `REQ-${Math.floor(100 + Math.random() * 900)}`,
        offerId: `REQ-${Math.floor(100 + Math.random() * 900)}`,
        serviceName: data.serviceName,
        category: data.category,
        subcategory: data.subcategory,
        description: data.description,
        address: `${data.address}, ${data.city || "Dinhata"} - ${data.pinCode}`,
        distanceKm: 1.6,
        urgency: data.urgency || "STANDARD",
        requestedDate: data.preferredDate,
        preferredTime: data.preferredTime,
        budget: data.budget || 500,
        createdAt: "Just now",
        status: "MATCHING",
    };

    requests.unshift(newReq);
    setStorage(STORAGE_KEYS.REQUESTS, requests);

    return {
        success: true,
        message: "Service request submitted! Searching for nearby verified professionals in Dinhata.",
        request: newReq,
    };
}

// 6. Get Requests
export async function getCustomerRequests(): Promise<CustomerServiceRequestItem[]> {
    try {
        const res = await fetch("/api/v1/customers/requests", { credentials: "include" });
        if (res.ok) {
            const json = await res.json();
            if (json.data && Array.isArray(json.data)) return json.data;
        }
    } catch {
        // Fallback
    }
    return getStorage<CustomerServiceRequestItem[]>(STORAGE_KEYS.REQUESTS, INITIAL_CUSTOMER_REQUESTS);
}

// 7. Get Bookings
export async function getCustomerBookings(filter = "ALL"): Promise<CustomerBookingItem[]> {
    try {
        const res = await fetch(`/api/v1/customers/bookings?filter=${filter}`, { credentials: "include" });
        if (res.ok) {
            const json = await res.json();
            if (json.data && Array.isArray(json.data) && json.data.length > 0) return json.data;
        }
    } catch {
        // Fallback
    }

    const all = getStorage<CustomerBookingItem[]>(STORAGE_KEYS.BOOKINGS, INITIAL_CUSTOMER_BOOKINGS);
    if (filter === "UPCOMING") {
        return all.filter((b) => ["REQUESTED", "PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED"].includes(b.status));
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

// 8. Confirm Booking Completion
export async function confirmBooking(bookingId: string): Promise<{ success: boolean; message: string }> {
    try {
        const res = await fetch(`/api/v1/customers/bookings/${bookingId}/confirm`, {
            method: "PUT",
            credentials: "include",
        });
        if (res.ok) return { success: true, message: "Thank you for confirming service completion!" };
    } catch {
        // Fallback
    }

    const bookings = getStorage<CustomerBookingItem[]>(STORAGE_KEYS.BOOKINGS, INITIAL_CUSTOMER_BOOKINGS);
    const idx = bookings.findIndex((b) => b.bookingId === bookingId || b.id === bookingId);
    if (idx !== -1) {
        bookings[idx].status = "CUSTOMER_CONFIRMED";
        bookings[idx].paymentStatus = "PAID";
        bookings[idx].timeline.push({
            status: "CUSTOMER_CONFIRMED",
            timestamp: "Just now",
            note: "Customer confirmed satisfactory service completion.",
        });
        setStorage(STORAGE_KEYS.BOOKINGS, bookings);
        return { success: true, message: "Service confirmed! You can now leave a rating and review." };
    }
    return { success: false, message: "Booking not found." };
}

// 9. Cancel Booking
export async function cancelBooking(bookingId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    try {
        const res = await fetch(`/api/v1/customers/bookings/${bookingId}/cancel`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ reason }),
        });
        if (res.ok) return { success: true, message: "Booking cancelled." };
    } catch {
        // Fallback
    }

    const bookings = getStorage<CustomerBookingItem[]>(STORAGE_KEYS.BOOKINGS, INITIAL_CUSTOMER_BOOKINGS);
    const idx = bookings.findIndex((b) => b.bookingId === bookingId || b.id === bookingId);
    if (idx !== -1) {
        bookings[idx].status = "CANCELLED";
        bookings[idx].timeline.push({
            status: "CANCELLED",
            timestamp: "Just now",
            note: reason || "Cancelled by customer.",
        });
        setStorage(STORAGE_KEYS.BOOKINGS, bookings);
        return { success: true, message: "Booking cancelled successfully." };
    }
    return { success: false, message: "Booking not found." };
}

// 10. Manpower Requirements
export async function createManpowerRequirement(data: {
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
    const list = getStorage<ManpowerRequirementItem[]>(STORAGE_KEYS.MANPOWER, INITIAL_MANPOWER_REQUIREMENTS);
    const newReq: ManpowerRequirementItem = {
        id: `MAN-${Math.floor(1000 + Math.random() * 9000)}`,
        requirementId: `MAN-${Math.floor(1000 + Math.random() * 9000)}`,
        workType: data.workType,
        numWorkers: data.numWorkers,
        description: data.description,
        address: data.address,
        city: data.city || "Dinhata",
        pinCode: data.pinCode,
        requiredDate: data.requiredDate,
        durationDays: data.durationDays || 1,
        budgetEstimated: data.budgetEstimated || 1500,
        status: "SUBMITTED",
        createdAt: "Just now",
    };
    list.unshift(newReq);
    setStorage(STORAGE_KEYS.MANPOWER, list);
    return newReq;
}

export async function getManpowerRequirements(): Promise<ManpowerRequirementItem[]> {
    return getStorage<ManpowerRequirementItem[]>(STORAGE_KEYS.MANPOWER, INITIAL_MANPOWER_REQUIREMENTS);
}

// 11. Payments
export async function getCustomerPayments(): Promise<CustomerPaymentItem[]> {
    return getStorage<CustomerPaymentItem[]>(STORAGE_KEYS.PAYMENTS, INITIAL_CUSTOMER_PAYMENTS);
}

// 12. Reviews
export async function submitReview(data: {
    bookingId: string;
    serviceName: string;
    providerName: string;
    rating: number;
    comment: string;
}): Promise<CustomerReviewItem> {
    const list = getStorage<CustomerReviewItem[]>(STORAGE_KEYS.REVIEWS, INITIAL_CUSTOMER_REVIEWS);
    const newRev: CustomerReviewItem = {
        id: `REV-${Date.now()}`,
        reviewId: `REV-${Math.floor(1000 + Math.random() * 9000)}`,
        bookingId: data.bookingId,
        serviceName: data.serviceName,
        providerName: data.providerName,
        rating: data.rating,
        comment: data.comment,
        date: "Today",
        verifiedBooking: true,
    };
    list.unshift(newRev);
    setStorage(STORAGE_KEYS.REVIEWS, list);
    return newRev;
}

export async function getCustomerReviews(): Promise<CustomerReviewItem[]> {
    return getStorage<CustomerReviewItem[]>(STORAGE_KEYS.REVIEWS, INITIAL_CUSTOMER_REVIEWS);
}

// 13. Messages
export async function getCustomerMessages(conversationId?: string): Promise<CustomerMessageItem[]> {
    const msgs = getStorage<CustomerMessageItem[]>(STORAGE_KEYS.MESSAGES, INITIAL_CUSTOMER_MESSAGES);
    if (conversationId) return msgs.filter((m) => m.conversationId === conversationId);
    return msgs;
}

export async function sendCustomerMessage(data: {
    conversationId: string;
    bookingId?: string;
    recipientId: string;
    text: string;
}): Promise<CustomerMessageItem> {
    const msgs = getStorage<CustomerMessageItem[]>(STORAGE_KEYS.MESSAGES, INITIAL_CUSTOMER_MESSAGES);
    const newMsg: CustomerMessageItem = {
        id: `MSG-${Date.now()}`,
        messageId: `MSG-${Date.now()}`,
        conversationId: data.conversationId,
        bookingId: data.bookingId,
        senderId: "CUST-DIN-4912",
        senderRole: "customer",
        senderName: "Ananya Ghosh",
        recipientId: data.recipientId,
        text: data.text,
        sentAt: "Just now",
        read: true,
    };
    msgs.push(newMsg);
    setStorage(STORAGE_KEYS.MESSAGES, msgs);
    return newMsg;
}

// 14. Saved Addresses
export async function getSavedAddresses(): Promise<CustomerSavedAddressItem[]> {
    return getStorage<CustomerSavedAddressItem[]>(STORAGE_KEYS.ADDRESSES, INITIAL_SAVED_ADDRESSES);
}

export async function saveAddress(data: Omit<CustomerSavedAddressItem, "id" | "addressId">): Promise<CustomerSavedAddressItem> {
    const list = getStorage<CustomerSavedAddressItem[]>(STORAGE_KEYS.ADDRESSES, INITIAL_SAVED_ADDRESSES);
    const newAddr: CustomerSavedAddressItem = {
        id: `ADDR-${Date.now()}`,
        addressId: `ADDR-${Date.now()}`,
        ...data,
    };
    if (data.isDefault) {
        list.forEach((a) => (a.isDefault = false));
    }
    list.push(newAddr);
    setStorage(STORAGE_KEYS.ADDRESSES, list);
    return newAddr;
}

export async function deleteAddress(addressId: string): Promise<void> {
    const list = getStorage<CustomerSavedAddressItem[]>(STORAGE_KEYS.ADDRESSES, INITIAL_SAVED_ADDRESSES);
    setStorage(
        STORAGE_KEYS.ADDRESSES,
        list.filter((a) => a.addressId !== addressId && a.id !== addressId)
    );
}

// 15. Notifications
export async function getCustomerNotifications(): Promise<CustomerNotificationItem[]> {
    return getStorage<CustomerNotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_CUSTOMER_NOTIFICATIONS);
}

export async function markNotificationRead(id?: string): Promise<void> {
    const list = getStorage<CustomerNotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_CUSTOMER_NOTIFICATIONS);
    const updated = list.map((n) => (id ? (n.id === id ? { ...n, read: true } : n) : { ...n, read: true }));
    setStorage(STORAGE_KEYS.NOTIFICATIONS, updated);
}

// 16. Support Complaints
export async function getCustomerSupportTickets(): Promise<CustomerComplaintItem[]> {
    return getStorage<CustomerComplaintItem[]>(STORAGE_KEYS.COMPLAINTS, INITIAL_CUSTOMER_COMPLAINTS);
}

export async function createComplaint(data: {
    category: CustomerComplaintItem["category"];
    subject: string;
    description: string;
    bookingId?: string;
}): Promise<CustomerComplaintItem> {
    const list = getStorage<CustomerComplaintItem[]>(STORAGE_KEYS.COMPLAINTS, INITIAL_CUSTOMER_COMPLAINTS);
    const newTicket: CustomerComplaintItem = {
        id: `TKT-${Date.now()}`,
        ticketId: `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
        category: data.category,
        subject: data.subject,
        description: data.description,
        bookingId: data.bookingId,
        status: "OPEN",
        createdAt: "Today",
    };
    list.unshift(newTicket);
    setStorage(STORAGE_KEYS.COMPLAINTS, list);
    return newTicket;
}
