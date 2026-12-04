import { Types } from "mongoose";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import {
    emitCustomerNotification,
    emitOngoingEnquiryEvent,
    emitProviderNotification,
    type OngoingEnquirySocketEvent,
} from "../../socket/chatEmitter.js";

function isDuplicateKeyError(err: unknown): boolean {
    return (err as { code?: number })?.code === 11000;
}

export async function notifyProviderOngoingEnquiry(params: {
    providerId: string;
    eventKey: string;
    title: string;
    message: string;
    link?: string;
    socketEvent: OngoingEnquirySocketEvent;
    socketPayload: {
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
    };
}): Promise<{ persisted: boolean; emitted: boolean }> {
    let persisted = false;
    let doc: any = null;
    try {
        doc = await ProviderNotificationModel.create({
            recipientId: new Types.ObjectId(params.providerId),
            type: "ONGOING_ENQUIRY",
            title: params.title,
            message: params.message,
            link: params.link || "/provider/requests",
            eventKey: params.eventKey,
        });
        persisted = true;
    } catch (err) {
        if (!isDuplicateKeyError(err)) {
            console.error("[OngoingEnquiry] Failed to persist provider notification:", err);
        }
        return { persisted: false, emitted: false };
    }

    try {
        emitProviderNotification(params.providerId, {
            id: String(doc._id),
            type: "ONGOING_ENQUIRY",
            title: params.title,
            message: params.message,
            link: params.link || "/provider/requests",
            read: false,
            createdAt: (doc.createdAt || new Date()).toISOString(),
        });
        emitOngoingEnquiryEvent(
            params.providerId,
            params.socketEvent,
            params.socketPayload
        );
        return { persisted, emitted: true };
    } catch {
        return { persisted, emitted: false };
    }
}

export async function notifyCustomerOngoingEnquiry(params: {
    customerId: string;
    eventKey: string;
    title: string;
    message: string;
    link?: string;
    socketEvent: OngoingEnquirySocketEvent;
    socketPayload: {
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
    };
}): Promise<{ persisted: boolean; emitted: boolean }> {
    let persisted = false;
    let doc: any = null;
    try {
        doc = await CustomerNotificationModel.create({
            customerId: new Types.ObjectId(params.customerId),
            type: "ONGOING_ENQUIRY",
            title: params.title,
            message: params.message,
            link: params.link || "/customer/requests",
            eventKey: params.eventKey,
        });
        persisted = true;
    } catch (err) {
        if (!isDuplicateKeyError(err)) {
            console.error("[OngoingEnquiry] Failed to persist customer notification:", err);
        }
        return { persisted: false, emitted: false };
    }

    try {
        emitCustomerNotification(params.customerId, {
            id: String(doc._id),
            type: "ONGOING_ENQUIRY",
            title: params.title,
            message: params.message,
            link: params.link || "/customer/requests",
            read: false,
            createdAt: (doc.createdAt || new Date()).toISOString(),
        });
        emitOngoingEnquiryEvent(
            params.customerId,
            params.socketEvent,
            params.socketPayload
        );
        return { persisted, emitted: true };
    } catch {
        return { persisted, emitted: false };
    }
}
