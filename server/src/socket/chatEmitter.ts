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

export function emitCustomerNotification(
    customerId: string,
    payload: {
        id: string;
        type: "BOOKING" | "MATCH" | "PAYMENT" | "SYSTEM" | "MANPOWER";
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
