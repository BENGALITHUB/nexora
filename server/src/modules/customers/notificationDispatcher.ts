import mongoose, { type Types } from "mongoose";
import { CustomerNotificationModel } from "./customer.model.js";
import { emitCustomerNotification } from "../../socket/chatEmitter.js";
import {
    queueCustomerEventEmail,
    type CustomerEmailEventType,
} from "../../services/email/email.service.js";

export type CustomerNotificationCategory =
    | "BOOKING"
    | "MATCH"
    | "PAYMENT"
    | "SYSTEM"
    | "MANPOWER";

export interface DispatchCustomerNotificationOptions {
    emailEventType?: CustomerEmailEventType;
    idempotencyKey?: string;
    emailSummary?: string;
}

export async function createCustomerNotification(
    customerId: Types.ObjectId | string,
    type: CustomerNotificationCategory,
    title: string,
    message: string,
    link: string,
    options?: DispatchCustomerNotificationOptions
): Promise<void> {
    const cidStr = String(customerId || "");
    if (!cidStr) return;

    try {
        if (
            options?.idempotencyKey &&
            (mongoose.connection.readyState === 1 ||
                Boolean((CustomerNotificationModel.findOne as any)?.mock))
        ) {
            const existing = await CustomerNotificationModel.findOne({
                customerId,
                eventKey: options.idempotencyKey,
            }).lean();
            if (existing) {
                return;
            }
        }

        const created = await CustomerNotificationModel.create({
            customerId,
            type,
            title,
            message,
            link,
            read: false,
            emailEventType: options?.emailEventType,
            emailStatus: options?.emailEventType ? "PENDING" : "NOT_APPLICABLE",
            eventKey: options?.idempotencyKey,
        });

        const dto = {
            id: String(created._id),
            type: created.type as CustomerNotificationCategory,
            title: created.title,
            message: created.message,
            link: created.link || "/customer/overview",
            read: Boolean(created.read),
            createdAt: created.createdAt
                ? new Date(created.createdAt).toISOString()
                : new Date().toISOString(),
            emailEventType: created.emailEventType || undefined,
            emailStatus: created.emailStatus || undefined,
        };

        emitCustomerNotification(cidStr, dto);

        if (options?.emailEventType) {
            const emailKey =
                options.idempotencyKey ||
                `notif-${dto.id}-${options.emailEventType}`;
            void queueCustomerEventEmail({
                customerId,
                eventType: options.emailEventType,
                title,
                summary: options.emailSummary || message,
                link,
                idempotencyKey: emailKey,
                customerNotificationId: dto.id,
            }).catch(() => {});
        }
    } catch (err: any) {
        if (err?.code === 11000) return;
        // Non-blocking notification persistence
    }
}
