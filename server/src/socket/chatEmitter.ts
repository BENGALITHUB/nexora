import type { Server as SocketIOServer } from "socket.io";

let ioInstance: SocketIOServer | null = null;

export function setChatIo(io: SocketIOServer): void {
    ioInstance = io;
}

export function emitChatMessage(payload: {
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
}): void {
    if (!ioInstance) return;
    ioInstance.to(`conv:${payload.conversationId}`).emit("chat:message", payload);
    ioInstance.to(`user:${payload.recipientId}`).emit("chat:message", payload);
}

export function emitChatRead(payload: {
    conversationId: string;
    readerId: string;
    readAt: string;
}): void {
    if (!ioInstance) return;
    ioInstance.to(`conv:${payload.conversationId}`).emit("chat:read", payload);
}

export function emitChatEnded(payload: {
    conversationId: string;
    bookingId: string;
    reason: string;
    customerId?: string;
    providerId?: string;
}): void {
    if (!ioInstance) return;
    ioInstance.to(`conv:${payload.conversationId}`).emit("chat:ended", payload);
    if (payload.customerId) {
        ioInstance.to(`user:${payload.customerId}`).emit("chat:ended", payload);
    }
    if (payload.providerId) {
        ioInstance.to(`user:${payload.providerId}`).emit("chat:ended", payload);
    }
}

export function emitCustomerNotification(
    customerId: string,
    payload: {
        id: string;
        type: "BOOKING" | "MATCH" | "PAYMENT" | "SYSTEM" | "MANPOWER" | "ONGOING_ENQUIRY";
        title: string;
        message: string;
        link: string;
        read: boolean;
        createdAt: string;
        emailEventType?: string;
        emailStatus?: string;
    }
): void {
    if (!ioInstance || !customerId) return;
    ioInstance.to(`user:${customerId}`).emit("notification:new", payload);
}

export function emitProviderNotification(
    providerId: string,
    payload: {
        id: string;
        type: "OFFER" | "BOOKING" | "PAYMENT" | "KYC" | "ANNOUNCEMENT" | "ONGOING_ENQUIRY";
        title: string;
        message: string;
        link: string;
        read: boolean;
        createdAt: string;
    }
): void {
    if (!ioInstance || !providerId) return;
    ioInstance.to(`user:${providerId}`).emit("notification:new", payload);
}

export type OngoingEnquirySocketEvent =
    | "ongoing:enquiry-new"
    | "ongoing:proposal-received"
    | "ongoing:proposal-updated"
    | "ongoing:proposal-withdrawn"
    | "ongoing:provider-selected"
    | "ongoing:enquiry-updated"
    | "ongoing:enquiry-expired";

export function emitOngoingEnquiryEvent(
    recipientUserId: string,
    eventName: OngoingEnquirySocketEvent,
    payload: {
        enquiryId: string;
        responseId?: string;
        engagementId?: string;
        status?: string;
        dispatchMode?: string;
        serviceName?: string;
        locality?: string;
        pinCode?: string;
        expiresAt?: string;
        updatedAt: string;
    }
): void {
    if (!ioInstance || !recipientUserId) return;
    ioInstance.to(`user:${recipientUserId}`).emit(eventName, payload);
}

export function emitCustomerNotificationRead(
    customerId: string,
    payload: { notificationId?: string; all?: boolean }
): void {
    if (!ioInstance || !customerId) return;
    ioInstance.to(`user:${customerId}`).emit("notification:read", payload);
}

export type ProviderScheduleEventReason =
    | "BOOKING_ASSIGNED"
    | "OFFER_ACCEPTED"
    | "OFFER_REJECTED"
    | "OFFER_EXPIRED"
    | "BOOKING_CANCELLED"
    | "ADMIN_ASSIGNED"
    | "BOOKING_STATUS_CHANGED"
    | "AVAILABILITY_CHANGED";

export function emitProviderScheduleUpdated(
    providerId: string,
    payload: {
        reason: ProviderScheduleEventReason;
        bookingId?: string;
        offerId?: string;
        scheduledDate?: string;
        updatedAt: string;
    }
): void {
    if (!ioInstance || !providerId) return;
    ioInstance.to(`user:${providerId}`).emit("provider:schedule-updated", payload);
}

export function emitSupportTicketMessage(
    creatorId: string,
    payload: {
        id: string;
        messageId: string;
        ticketId: string;
        senderId: string;
        senderRole: "customer" | "provider" | "admin";
        senderName: string;
        text: string;
        attachments: Array<{
            publicId: string;
            secureUrl: string;
            resourceType: string;
            format?: string;
            originalName?: string;
            mimeType?: string;
            bytes?: number;
        }>;
        sentAt: string;
    }
): void {
    if (!ioInstance) return;
    ioInstance.to(`support:${payload.ticketId}`).emit("support:message", payload);
    if (payload.senderRole === "admin" && creatorId) {
        ioInstance.to(`user:${creatorId}`).emit("support:message", payload);
    }
}

export function emitSupportTicketUpdated(
    ticketId: string,
    payload: {
        ticketId: string;
        status: string;
        resolutionNote?: string;
    }
): void {
    if (!ioInstance) return;
    ioInstance.to(`support:${ticketId}`).emit("support:ticket_updated", payload);
}
