import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { BookingModel, ProviderNotificationModel } from "./provider.model.js";
import { providerService } from "./provider.service.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import {
    START_JOB_OTP_MAX_ATTEMPTS,
    buildStartJobOtpRecord,
    extractCustomerStartJobOtpView,
    sanitizeBookingForNonCustomer,
} from "./startJobOtp.service.js";
import * as chatEmitter from "../../socket/chatEmitter.js";
import * as chatProof from "../chat/chatProof.service.js";

const CUSTOMER_ID = new Types.ObjectId("507f1f77bcf86cd799439021");
const OTHER_CUSTOMER_ID = new Types.ObjectId("507f1f77bcf86cd799439022");
const PROVIDER_ID = new Types.ObjectId("507f1f77bcf86cd799439023");
const OTHER_PROVIDER_ID = new Types.ObjectId("507f1f77bcf86cd799439024");

describe("Secure Start-Job OTP System", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(chatEmitter, "emitProviderScheduleUpdated").mockImplementation(() => {});
        vi.spyOn(chatEmitter, "emitChatEnded").mockImplementation(() => {});
        vi.spyOn(chatProof, "archiveBookingChatProof").mockResolvedValue(undefined as never);
    });

    it("generates a 4-digit crypto OTP on PROVIDER_ARRIVED, decrypts only for owning customer, and excludes OTP from provider/admin views", async () => {
        const bookingDoc: any = {
            bookingId: "BK-OTP-1",
            customerId: CUSTOMER_ID,
            providerId: PROVIDER_ID,
            serviceName: "AC Servicing",
            scheduledDate: "2026-12-08",
            status: "PROVIDER_EN_ROUTE",
            timeline: [],
            save: vi.fn().mockResolvedValue(true),
            toObject: function () {
                return { ...this };
            },
        };

        vi.spyOn(BookingModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(bookingDoc),
        } as never);

        const providerRes = await providerService.updateBookingStatus(
            PROVIDER_ID.toHexString(),
            "BK-OTP-1",
            "PROVIDER_ARRIVED"
        );

        expect(bookingDoc.status).toBe("PROVIDER_ARRIVED");
        expect(bookingDoc.startJobOtp?.otpId).toBeTruthy();
        expect(bookingDoc.startJobOtp?.otpHash).toMatch(/^[a-f0-9]{64}$/);
        expect(bookingDoc.startJobOtp?.encryptedOtp).toBeTruthy();
        expect((providerRes as any).serviceOtp).toBeUndefined();
        expect((providerRes as any).startJobOtp?.otpHash).toBeUndefined();
        expect((providerRes as any).startJobOtp?.encryptedOtp).toBeUndefined();

        // Notification must not leak the OTP in plaintext
        const notifCall = vi.mocked(CustomerNotificationModel.create).mock.calls[0]?.[0] as any;
        const customerView = extractCustomerStartJobOtpView(bookingDoc, CUSTOMER_ID.toHexString());
        expect(customerView).not.toBeNull();
        expect(customerView!.otp).toMatch(/^\d{4}$/);
        expect(notifCall?.message).not.toContain(customerView!.otp);

        // Unauthorized customer or provider cannot decrypt the OTP
        expect(extractCustomerStartJobOtpView(bookingDoc, OTHER_CUSTOMER_ID.toHexString())).toBeNull();
        expect(extractCustomerStartJobOtpView(bookingDoc, PROVIDER_ID.toHexString())).toBeNull();

        const adminSanitized = sanitizeBookingForNonCustomer(bookingDoc.toObject());
        expect(adminSanitized.serviceOtp).toBeUndefined();
    });

    it("verifies correct OTP atomically and blocks concurrent/duplicate consumption", async () => {
        const { otp, record } = buildStartJobOtpRecord({
            bookingId: "BK-OTP-2",
            customerId: CUSTOMER_ID.toHexString(),
            providerId: PROVIDER_ID.toHexString(),
        });

        const bookingDoc: any = {
            bookingId: "BK-OTP-2",
            customerId: CUSTOMER_ID,
            providerId: PROVIDER_ID,
            serviceName: "Electrician Visit",
            scheduledDate: "2026-12-08",
            status: "PROVIDER_ARRIVED",
            startJobOtp: record,
            timeline: [],
        };

        vi.spyOn(BookingModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(bookingDoc),
        } as never);

        const consumedDoc = {
            ...bookingDoc,
            status: "SERVICE_STARTED",
            startJobOtp: { ...record, usedAt: new Date() },
        };
        vi.spyOn(BookingModel, "findOneAndUpdate")
            .mockResolvedValueOnce(consumedDoc as never)
            .mockResolvedValueOnce(null as never);

        const started = await providerService.updateBookingStatus(
            PROVIDER_ID.toHexString(),
            "BK-OTP-2",
            "SERVICE_STARTED",
            otp
        );
        expect(started.status).toBe("SERVICE_STARTED");

        // Concurrent / duplicate attempt fails atomically
        await expect(
            providerService.updateBookingStatus(
                PROVIDER_ID.toHexString(),
                "BK-OTP-2",
                "SERVICE_STARTED",
                otp
            )
        ).rejects.toMatchObject({ statusCode: 409, code: "OTP_ALREADY_USED" });
    });

    it("rejects wrong OTP, enforces max 5 attempts, rejects expired OTP, and rejects unauthorized provider", async () => {
        const { otp, record } = buildStartJobOtpRecord({
            bookingId: "BK-OTP-3",
            customerId: CUSTOMER_ID.toHexString(),
            providerId: PROVIDER_ID.toHexString(),
        });
        const wrongOtp = otp === "1234" ? "5678" : "1234";

        const bookingDoc: any = {
            bookingId: "BK-OTP-3",
            customerId: CUSTOMER_ID,
            providerId: PROVIDER_ID,
            status: "PROVIDER_ARRIVED",
            startJobOtp: record,
            timeline: [],
        };

        vi.spyOn(BookingModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(bookingDoc),
        } as never);
        vi.spyOn(BookingModel, "findOneAndUpdate").mockResolvedValue({
            ...bookingDoc,
            startJobOtp: { ...record, attempts: 1 },
        } as never);

        await expect(
            providerService.updateBookingStatus(
                PROVIDER_ID.toHexString(),
                "BK-OTP-3",
                "SERVICE_STARTED",
                wrongOtp
            )
        ).rejects.toMatchObject({ statusCode: 400, code: "INVALID_OTP" });
        expect(bookingDoc.status).toBe("PROVIDER_ARRIVED");

        // Max attempts reached
        bookingDoc.startJobOtp.attempts = START_JOB_OTP_MAX_ATTEMPTS;
        await expect(
            providerService.updateBookingStatus(
                PROVIDER_ID.toHexString(),
                "BK-OTP-3",
                "SERVICE_STARTED",
                otp
            )
        ).rejects.toMatchObject({ statusCode: 429, code: "OTP_MAX_ATTEMPTS" });

        // Expired OTP
        bookingDoc.startJobOtp.attempts = 0;
        bookingDoc.startJobOtp.expiresAt = new Date(Date.now() - 10_000);
        await expect(
            providerService.updateBookingStatus(
                PROVIDER_ID.toHexString(),
                "BK-OTP-3",
                "SERVICE_STARTED",
                otp
            )
        ).rejects.toMatchObject({ statusCode: 400, code: "OTP_EXPIRED" });

        // Unauthorized provider
        vi.spyOn(BookingModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(null),
        } as never);
        await expect(
            providerService.updateBookingStatus(
                OTHER_PROVIDER_ID.toHexString(),
                "BK-OTP-3",
                "SERVICE_STARTED",
                otp
            )
        ).rejects.toMatchObject({ statusCode: 404, code: "BOOKING_NOT_FOUND" });
    });

    it("enforces resend cooldown, invalidates previous code on resend, and invalidates OTP on cancellation", async () => {
        const { otp: firstOtp, record: firstRecord } = buildStartJobOtpRecord({
            bookingId: "BK-OTP-4",
            customerId: CUSTOMER_ID.toHexString(),
            providerId: PROVIDER_ID.toHexString(),
            now: new Date(Date.now() - 90_000), // 90s ago -> past 60s cooldown
        });

        const bookingDoc: any = {
            bookingId: "BK-OTP-4",
            customerId: CUSTOMER_ID,
            providerId: PROVIDER_ID,
            serviceName: "Plumber Visit",
            scheduledDate: "2026-12-08",
            status: "PROVIDER_ARRIVED",
            startJobOtp: firstRecord,
            timeline: [],
            save: vi.fn().mockResolvedValue(true),
            toObject: function () {
                return { ...this };
            },
        };

        vi.spyOn(BookingModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(bookingDoc),
        } as never);

        // Resend generates new OTP and replaces previous otpId/hash
        await providerService.updateBookingStatus(
            PROVIDER_ID.toHexString(),
            "BK-OTP-4",
            "PROVIDER_ARRIVED"
        );
        expect(bookingDoc.startJobOtp.otpId).not.toBe(firstRecord.otpId);
        expect(bookingDoc.startJobOtp.generationCount).toBe(2);

        // Immediate second resend hits 60s cooldown
        await expect(
            providerService.updateBookingStatus(
                PROVIDER_ID.toHexString(),
                "BK-OTP-4",
                "PROVIDER_ARRIVED"
            )
        ).rejects.toMatchObject({ statusCode: 429, code: "OTP_RESEND_COOLDOWN" });

        // Previous OTP cannot verify against new hash
        if (firstOtp !== extractCustomerStartJobOtpView(bookingDoc, CUSTOMER_ID.toHexString())?.otp) {
            vi.spyOn(BookingModel, "findOneAndUpdate").mockResolvedValue({
                ...bookingDoc,
                startJobOtp: { ...bookingDoc.startJobOtp, attempts: 1 },
            } as never);
            await expect(
                providerService.updateBookingStatus(
                    PROVIDER_ID.toHexString(),
                    "BK-OTP-4",
                    "SERVICE_STARTED",
                    firstOtp
                )
            ).rejects.toMatchObject({ statusCode: 400, code: "INVALID_OTP" });
        }

        // Cancel invalidates active OTP
        await providerService.updateBookingStatus(
            PROVIDER_ID.toHexString(),
            "BK-OTP-4",
            "CANCELLED"
        );
        expect(bookingDoc.startJobOtp.invalidatedAt).toBeInstanceOf(Date);
        expect(bookingDoc.startJobOtp.invalidationReason).toBe("BOOKING_CANCELLED");
    });
});
