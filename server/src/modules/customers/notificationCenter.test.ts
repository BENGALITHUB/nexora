import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { customerService } from "./customer.service.js";
import { createCustomerNotification } from "./notificationDispatcher.js";
import { CustomerNotificationModel } from "./customer.model.js";
import { EmailNotificationModel } from "../admin/emailNotification.model.js";
import { UserModel } from "../users/user.model.js";
import * as chatEmitter from "../../socket/chatEmitter.js";
import * as emailService from "../../services/email/email.service.js";
import { renderCustomerEventEmail } from "../../services/email/customerEventEmailTemplate.js";

function mockQuery<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Batch 7: Internal Notification Centre + Verified SMTP Email Outbox", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("renders professional branded customer event email without passwords or OTPs", () => {
        const rendered = renderCustomerEventEmail({
            customerName: "Ananya Roy",
            eventType: "BOOKING_ACCEPTED",
            title: "Booking Confirmed: BK-7001",
            summary: "Subrata Karmakar accepted your Electrician request for 2026-12-08.",
            actionUrl: "http://localhost:5173/customer/bookings/BK-7001",
        });

        expect(rendered.subject).toContain("NEXORA");
        expect(rendered.html).toContain("Provider Assigned &amp; Accepted");
        expect(rendered.html).toContain("http://localhost:5173/customer/bookings/BK-7001");
        expect(rendered.text).not.toMatch(/password|otp/i);
    });

    it("persists notification, emits Socket.IO event, and queues email only for verified email", async () => {
        const custId = new Types.ObjectId();
        const emitSpy = vi
            .spyOn(chatEmitter, "emitCustomerNotification")
            .mockImplementation(() => {});
        const queueSpy = vi
            .spyOn(emailService, "queueCustomerEventEmail")
            .mockResolvedValue({ queued: true, outboxId: "outbox-1" });

        vi.spyOn(CustomerNotificationModel, "findOne").mockReturnValueOnce(
            mockQuery(null) as never
        );
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
            customerId: custId,
            type: "BOOKING",
            title: "Booking Confirmed: BK-7001",
            message: "Provider accepted your request.",
            link: "/customer/bookings/BK-7001",
            read: false,
            emailEventType: "BOOKING_ACCEPTED",
            emailStatus: "PENDING",
            createdAt: new Date("2026-12-02T11:30:00Z"),
        } as never);

        await createCustomerNotification(
            custId,
            "BOOKING",
            "Booking Confirmed: BK-7001",
            "Provider accepted your request.",
            "/customer/bookings/BK-7001",
            {
                emailEventType: "BOOKING_ACCEPTED",
                idempotencyKey: "booking-accept-BK-7001",
            }
        );

        expect(emitSpy).toHaveBeenCalledWith(
            custId.toHexString(),
            expect.objectContaining({
                title: "Booking Confirmed: BK-7001",
                emailEventType: "BOOKING_ACCEPTED",
            })
        );
        expect(queueSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                customerId: custId,
                eventType: "BOOKING_ACCEPTED",
                idempotencyKey: "booking-accept-BK-7001",
            })
        );
    });

    it("keeps internal notification working if SMTP/email outbox fails and skips unverified customer emails", async () => {
        const custId = new Types.ObjectId();
        vi.spyOn(UserModel, "findById").mockReturnValueOnce(
            mockQuery({
                _id: custId,
                email: "unverified@example.com",
                fullName: "Unverified User",
                emailVerified: false,
            }) as never
        );
        const notifUpdateSpy = vi
            .spyOn(CustomerNotificationModel, "updateOne")
            .mockResolvedValue({ modifiedCount: 1 } as never);

        const skipped = await emailService.queueCustomerEventEmail({
            customerId: custId,
            eventType: "SERVICE_REQUEST_SUBMITTED",
            title: "Request Submitted",
            summary: "Your request was logged.",
            link: "/customer/requests",
            idempotencyKey: "req-unverified-1",
            customerNotificationId: "notif-1",
        });

        expect(skipped.queued).toBe(false);
        expect(skipped.reason).toBe("UNVERIFIED_OR_MISSING_EMAIL");
        expect(notifUpdateSpy).toHaveBeenCalled();

        // Duplicate idempotency key does not create duplicate notification
        vi.spyOn(CustomerNotificationModel, "findOne").mockReturnValueOnce(
            mockQuery({ _id: new Types.ObjectId() }) as never
        );
        const createSpy = vi.spyOn(CustomerNotificationModel, "create");
        await createCustomerNotification(
            custId,
            "BOOKING",
            "Duplicate Event",
            "Should not duplicate",
            "/customer/bookings",
            { idempotencyKey: "dup-key-1" }
        );
        expect(createSpy).not.toHaveBeenCalled();

        // Outbox duplicate key (11000) handled safely without throwing
        vi.spyOn(UserModel, "findById").mockReturnValueOnce(
            mockQuery({
                _id: custId,
                email: "verified@example.com",
                fullName: "Verified User",
                emailVerified: true,
            }) as never
        );
        vi.spyOn(EmailNotificationModel, "create").mockRejectedValueOnce({
            code: 11000,
        });
        const dupEmailRes = await emailService.queueCustomerEventEmail({
            customerId: custId,
            eventType: "PAYMENT_COMPLETED",
            title: "Payment Confirmed",
            summary: "Payment received",
            link: "/customer/payments",
            idempotencyKey: "dup-email-key",
        });
        expect(dupEmailRes.queued).toBe(false);
        expect(dupEmailRes.reason).toBe("DUPLICATE_EVENT");
    });

    it("supports paginated notifications, unread filtering, and scoped mark-as-read", async () => {
        const custId = new Types.ObjectId().toHexString();

        vi.spyOn(CustomerNotificationModel, "find").mockReturnValueOnce(
            mockQuery([
                {
                    _id: new Types.ObjectId(),
                    type: "PAYMENT",
                    title: "Payment Confirmed",
                    message: "₹500 paid",
                    link: "/customer/payments",
                    read: false,
                    emailEventType: "PAYMENT_COMPLETED",
                    emailStatus: "SENT",
                    createdAt: new Date("2026-12-02T11:00:00Z"),
                },
            ]) as never
        );
        vi.spyOn(CustomerNotificationModel, "countDocuments")
            .mockResolvedValueOnce(12 as never)
            .mockResolvedValueOnce(4 as never);

        const pageRes = await customerService.getNotifications(custId, {
            paginated: true,
            page: 2,
            limit: 5,
            type: "PAYMENT",
            unreadOnly: true,
        });

        expect((pageRes as any).total).toBe(12);
        expect((pageRes as any).unreadCount).toBe(4);
        expect((pageRes as any).totalPages).toBe(3);
        expect((pageRes as any).items[0].emailStatus).toBe("SENT");

        const updateOneSpy = vi
            .spyOn(CustomerNotificationModel, "updateOne")
            .mockResolvedValueOnce({ modifiedCount: 1 } as never);
        const emitReadSpy = vi
            .spyOn(chatEmitter, "emitCustomerNotificationRead")
            .mockImplementation(() => {});

        await customerService.markNotificationRead(custId, "notif-abc");
        expect(updateOneSpy).toHaveBeenCalledWith(
            { _id: "notif-abc", customerId: custId },
            { $set: { read: true } }
        );
        expect(emitReadSpy).toHaveBeenCalledWith(custId, { notificationId: "notif-abc" });
    });
});
