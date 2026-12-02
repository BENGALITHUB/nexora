export const DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE = 24;

export const CHAT_ACTIVE_BOOKING_STATUSES = [
    "PROVIDER_ACCEPTED",
    "PROVIDER_EN_ROUTE",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
] as const;

export const CHAT_CLOSED_BOOKING_STATUSES = [
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
    "CANCELLED",
] as const;

export interface BookingChatAccessState {
    isParticipant: boolean;
    chatEnabled: boolean;
    isReadOnly: boolean;
    canSend: boolean;
    readOnlyAt?: string;
    readOnlyReason?: string;
    disabledReason?: string;
}

export function extractBookingIdFromConversation(
    conversationId?: string,
    bookingId?: string
): string | undefined {
    const direct = typeof bookingId === "string" ? bookingId.trim() : "";
    if (direct) return direct;
    const conv = typeof conversationId === "string" ? conversationId.trim() : "";
    if (conv.startsWith("CONV-") && conv.length > 5) {
        return conv.slice(5);
    }
    return undefined;
}

function resolveRefId(val: unknown): string {
    if (!val) return "";
    if (typeof val === "object" && "_id" in (val as Record<string, unknown>)) {
        return String((val as Record<string, unknown>)._id);
    }
    return String(val);
}

function resolveClosureDate(booking: any): Date | null {
    if (Array.isArray(booking.timeline)) {
        for (let i = booking.timeline.length - 1; i >= 0; i -= 1) {
            const entry = booking.timeline[i];
            if (
                entry &&
                (CHAT_CLOSED_BOOKING_STATUSES as readonly string[]).includes(entry.status) &&
                entry.timestamp
            ) {
                const parsed = new Date(entry.timestamp);
                if (!Number.isNaN(parsed.getTime())) return parsed;
            }
        }
    }
    if (booking.cancellation?.cancelledAt) {
        const parsed = new Date(booking.cancellation.cancelledAt);
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    if (booking.paidAt) {
        const parsed = new Date(booking.paidAt);
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    if (booking.confirmedAt) {
        const parsed = new Date(booking.confirmedAt);
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    if (booking.updatedAt) {
        const parsed = new Date(booking.updatedAt);
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return null;
}

export function evaluateBookingChatAccess(
    booking: any,
    userId: string,
    readOnlyHoursAfterClosure = DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE,
    now: Date = new Date()
): BookingChatAccessState {
    const customerId = resolveRefId(booking?.customerId);
    const providerId = resolveRefId(booking?.providerId);
    const uid = String(userId || "");

    const isParticipant = Boolean(uid) && (uid === customerId || uid === providerId);
    if (!isParticipant) {
        return {
            isParticipant: false,
            chatEnabled: false,
            isReadOnly: true,
            canSend: false,
            disabledReason:
                "Only the customer and assigned provider of this booking can access this conversation.",
        };
    }

    const hasProvider = Boolean(providerId);
    const status = String(booking?.status || "");
    const wasAcceptedBeforeCancel =
        status === "CANCELLED" &&
        Array.isArray(booking?.timeline) &&
        booking.timeline.some((t: any) =>
            (CHAT_ACTIVE_BOOKING_STATUSES as readonly string[]).includes(String(t?.status))
        );

    const chatEnabled =
        hasProvider &&
        ((CHAT_ACTIVE_BOOKING_STATUSES as readonly string[]).includes(status) ||
            wasAcceptedBeforeCancel);

    if (!chatEnabled) {
        return {
            isParticipant: true,
            chatEnabled: false,
            isReadOnly: true,
            canSend: false,
            disabledReason: "Chat is enabled only after the provider accepts the booking.",
        };
    }

    const isClosed = (CHAT_CLOSED_BOOKING_STATUSES as readonly string[]).includes(status);
    if (!isClosed) {
        return {
            isParticipant: true,
            chatEnabled: true,
            isReadOnly: false,
            canSend: true,
        };
    }

    const closedAt = resolveClosureDate(booking);
    if (!closedAt) {
        return {
            isParticipant: true,
            chatEnabled: true,
            isReadOnly: false,
            canSend: true,
        };
    }

    const hours =
        typeof readOnlyHoursAfterClosure === "number" && Number.isFinite(readOnlyHoursAfterClosure)
            ? Math.max(0, readOnlyHoursAfterClosure)
            : DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE;
    const readOnlyAtDate = new Date(closedAt.getTime() + hours * 3_600_000);
    const isReadOnly = now.getTime() >= readOnlyAtDate.getTime();

    return {
        isParticipant: true,
        chatEnabled: true,
        isReadOnly,
        canSend: !isReadOnly,
        readOnlyAt: readOnlyAtDate.toISOString(),
        readOnlyReason: isReadOnly
            ? `Chat is read-only because the ${hours}-hour post-booking messaging window has ended.`
            : undefined,
    };
}
