import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { AdminAuditLogModel } from "./adminAuditLog.model.js";
import { PlatformPreferencesModel } from "./platformPreferences.model.js";
import { adminServiceRequestService, deriveDispatchStatus } from "./adminServiceRequest.service.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
} from "../providers/provider.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { UserModel } from "../users/user.model.js";
import { providerService } from "../providers/provider.service.js";
import * as emailService from "../../services/email/email.service.js";

const ADMIN_USER = {
    id: "507f1f77bcf86cd799439011",
    fullName: "NEXORA Admin",
    email: "admin@nexora.in",
};
const CUSTOMER_ID = new Types.ObjectId("507f1f77bcf86cd799439012");
const PROVIDER_1_ID = new Types.ObjectId("507f1f77bcf86cd799439013");
const PROVIDER_2_ID = new Types.ObjectId("507f1f77bcf86cd799439014");

describe("Admin Service Request Management", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(emailService, "sendManpowerEventEmail").mockResolvedValue();
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            matching: { maxDispatchCandidates: 5, providerTimeoutSeconds: 300 },
            commission: { standardCommissionPercent: 10 },
        } as never);
    });

    it("does not display a provider as assigned when only an offer was sent", async () => {
        const mockItems = [
            {
                offerId: "REQ-1001",
                customerName: "Sachin Roy",
                customerPhone: "+919865321456",
                category: "Electrician",
                serviceName: "Inverter Repair",
                description: "Urgent",
                urgency: "TODAY",
                address: "Purbalok",
                city: "Kolkata",
                pinCode: "700099",
                requestedDate: "2026-12-03",
                preferredTime: "11:00 AM",
                status: "PENDING",
                dispatchStatus: "OFFER_SENT",
                reviewStatus: "APPROVED",
                providerId: { fullName: "Rahul Roy" },
                matchingMeta: { providerAssignedName: "Rahul Roy" },
            },
        ];

        vi.spyOn(ServiceOfferModel, "find")
            .mockReturnValueOnce({
                populate: vi.fn().mockReturnValue({
                    populate: vi.fn().mockReturnValue({
                        sort: vi.fn().mockReturnValue({
                            skip: vi.fn().mockReturnValue({
                                limit: vi.fn().mockReturnValue({
                                    lean: vi.fn().mockResolvedValue(mockItems),
                                }),
                            }),
                        }),
                    }),
                }),
            } as never)
            .mockReturnValueOnce({
                select: vi.fn().mockReturnValue({
                    lean: vi.fn().mockResolvedValue(mockItems),
                }),
            } as never);
        vi.spyOn(ServiceOfferModel, "countDocuments").mockResolvedValue(1);

        const res = await adminServiceRequestService.listRequests({ page: 1, limit: 10 });
        expect(res.items[0].assignedProvider).toBe("Unassigned");
        expect(res.items[0].matchingStatus).toBe("OFFER_SENT");
    });

    it("approves once, prevents duplicate approval, and blocks matching on rejected requests", async () => {
        const offerDoc: any = {
            offerId: "REQ-2001",
            customerId: CUSTOMER_ID,
            category: "Electrician",
            address: "Station Road",
            requestedDate: "2026-12-05",
            serviceName: "Fan Repair",
            status: "PENDING",
            reviewStatus: "PENDING_REVIEW",
            dispatchStatus: "PENDING_REVIEW",
            history: [],
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };

        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(offerDoc as never);
        vi.spyOn(UserModel, "findById").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }),
        } as never);

        const approved = await adminServiceRequestService.reviewRequest(
            "REQ-2001",
            ADMIN_USER,
            "APPROVED",
            "Verified"
        );
        expect(approved.reviewStatus).toBe("APPROVED");

        await expect(
            adminServiceRequestService.reviewRequest("REQ-2001", ADMIN_USER, "APPROVED")
        ).rejects.toMatchObject({ code: "ALREADY_APPROVED", statusCode: 409 });

        await expect(
            adminServiceRequestService.reviewRequest("REQ-2001", ADMIN_USER, "REJECTED", "Bad")
        ).rejects.toMatchObject({ code: "REASON_REQUIRED", statusCode: 400 });

        await adminServiceRequestService.reviewRequest(
            "REQ-2001",
            ADMIN_USER,
            "REJECTED",
            "Duplicate invalid request"
        );
        expect(offerDoc.status).toBe("REJECTED");

        await expect(
            adminServiceRequestService.startOrRetryMatching("REQ-2001", ADMIN_USER, 1)
        ).rejects.toMatchObject({ code: "MATCHING_NOT_ALLOWED", statusCode: 409 });
    });

    it("executes matching rounds and records NO_MATCH when no eligible provider exists", async () => {
        const offerDoc: any = {
            offerId: "REQ-3001",
            category: "Plumber",
            serviceName: "Pipe Leak",
            address: "Dinhata",
            latitude: 26.3242,
            longitude: 89.451,
            requestedDate: "2026-12-05",
            preferredTime: "10:00 AM",
            reviewStatus: "APPROVED",
            dispatchStatus: "APPROVED",
            status: "PENDING",
            dispatchOffers: [],
            history: [],
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };

        vi.spyOn(ServiceOfferModel, "findOne")
            .mockResolvedValueOnce(offerDoc as never)
            .mockReturnValueOnce({ lean: vi.fn().mockResolvedValue(offerDoc) } as never);
        vi.spyOn(UserModel, "aggregate").mockResolvedValue([] as never);
        vi.spyOn(UserModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
        } as never);
        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
        } as never);

        const result = await adminServiceRequestService.startOrRetryMatching(
            "REQ-3001",
            ADMIN_USER,
            1
        );
        expect(result.status).toBe("NO_MATCH");
        expect(result.dispatchStatus).toBe("NO_MATCH");
    });

    it("atomically awards acceptance to only one provider and closes competing offers", async () => {
        const provider1 = {
            _id: PROVIDER_1_ID,
            fullName: "Winner Provider",
            role: "provider",
            status: "active",
            providerProfile: { kycStatus: "verified" },
        };
        const pendingOffer: any = {
            offerId: "REQ-4001",
            bookingId: "BK-4001",
            customerId: CUSTOMER_ID,
            customerName: "Ananya",
            customerPhone: "+919000000000",
            serviceName: "AC Service",
            category: "AC Technician",
            address: "Dinhata",
            requestedDate: "2026-12-06",
            preferredTime: "02:00 PM",
            budget: 500,
            status: "PENDING",
            expiresAt: new Date(Date.now() + 60_000),
            dispatchOffers: [
                { providerId: PROVIDER_1_ID, providerName: "Winner Provider", status: "PENDING" },
                { providerId: PROVIDER_2_ID, providerName: "Competing Provider", status: "PENDING" },
            ],
            history: [],
            save: vi.fn().mockResolvedValue(true),
        };

        vi.spyOn(UserModel, "findById").mockResolvedValue(provider1 as never);
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(pendingOffer as never);
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue(pendingOffer as never);

        const existingBooking: any = {
            bookingId: "BK-4001",
            offerId: "REQ-4001",
            status: "REQUESTED",
            timeline: [],
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(BookingModel, "findOne").mockResolvedValue(existingBooking as never);

        const accepted = await providerService.respondToRequest(
            String(PROVIDER_1_ID),
            "REQ-4001",
            "accept"
        );
        expect(accepted.status).toBe("PROVIDER_ACCEPTED");
        expect(pendingOffer.dispatchOffers[0].status).toBe("ACCEPTED");
        expect(pendingOffer.dispatchOffers[1].status).toBe("CLOSED");
        expect(existingBooking.status).toBe("PROVIDER_ACCEPTED");

        // Second provider racing fails atomically with 409
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: PROVIDER_2_ID,
            fullName: "Competing Provider",
            role: "provider",
            status: "active",
            providerProfile: { kycStatus: "verified" },
        } as never);
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(pendingOffer as never);
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue(null as never);

        await expect(
            providerService.respondToRequest(String(PROVIDER_2_ID), "REQ-4001", "accept")
        ).rejects.toMatchObject({ code: "OFFER_ALREADY_ASSIGNED", statusCode: 409 });
    });

    it("synchronizes Admin dispatchStatus with Customer and Provider ServiceOffer/Booking transitions", () => {
        expect(
            deriveDispatchStatus({ status: "NO_MATCH", dispatchStatus: "PENDING_REVIEW" })
        ).toBe("NO_MATCH");

        expect(
            deriveDispatchStatus(
                { status: "ACCEPTED", dispatchStatus: "PROVIDER_ASSIGNED" },
                { status: "PROVIDER_ACCEPTED" }
            )
        ).toBe("PROVIDER_ACCEPTED");

        expect(
            deriveDispatchStatus(
                { status: "ACCEPTED", dispatchStatus: "PROVIDER_ASSIGNED" },
                { status: "PROVIDER_EN_ROUTE" }
            )
        ).toBe("IN_PROGRESS");

        expect(
            deriveDispatchStatus(
                { status: "ACCEPTED", dispatchStatus: "ASSIGNED" },
                { status: "SERVICE_COMPLETED" }
            )
        ).toBe("COMPLETED");

        expect(
            deriveDispatchStatus(
                { status: "ACCEPTED", dispatchStatus: "ASSIGNED" },
                { status: "CUSTOMER_CONFIRMED" }
            )
        ).toBe("CUSTOMER_CONFIRMED");

        expect(
            deriveDispatchStatus(
                { status: "CANCELLED", dispatchStatus: "ASSIGNED" },
                { status: "CANCELLED" }
            )
        ).toBe("CANCELLED");
    });

    it("verifies payment by Admin and then allows Provider to mark work and payment complete", async () => {
        const bookingDoc: any = {
            bookingId: "BK-9001",
            offerId: "REQ-9001",
            customerId: CUSTOMER_ID,
            providerId: PROVIDER_1_ID,
            serviceName: "Inverter Repair",
            amount: 1200,
            paymentMethod: "CASH",
            paymentStatus: "PENDING",
            adminPaymentVerified: false,
            status: "CUSTOMER_CONFIRMED",
            scheduledDate: "2026-12-07",
            timeline: [],
            save: vi.fn().mockResolvedValue(true),
            toObject: function () {
                return this;
            },
        };

        // Provider cannot complete payment before Admin verification
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce(bookingDoc as never);
        await expect(
            providerService.updateBookingStatus(
                PROVIDER_1_ID.toHexString(),
                "BK-9001",
                "PAYMENT_COMPLETED"
            )
        ).rejects.toMatchObject({ statusCode: 409, code: "PAYMENT_NOT_VERIFIED_BY_ADMIN" });

        // Admin verifies the payment
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce(bookingDoc as never);
        const verified = await providerService.adminConfirmBookingPayment(
            ADMIN_USER,
            "BK-9001",
            { transactionRef: "CASH-RCPT-9001", note: "Verified cash receipt" }
        );

        expect(verified.adminPaymentVerified).toBe(true);
        expect(verified.adminPaymentVerifiedBy).toBe(ADMIN_USER.fullName);
        expect(verified.status).toBe("CUSTOMER_CONFIRMED");
        expect(verified.paymentStatus).toBe("PENDING");
        expect(verified.transactionRef).toBe("CASH-RCPT-9001");

        // Provider now clicks Complete -> marks work & payment complete
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce(bookingDoc as never);
        vi.spyOn(ServiceOfferModel, "updateOne").mockResolvedValue({} as never);
        const completed = await providerService.updateBookingStatus(
            PROVIDER_1_ID.toHexString(),
            "BK-9001",
            "PAYMENT_COMPLETED"
        );

        expect(completed.status).toBe("PAYMENT_COMPLETED");
        expect(completed.paymentStatus).toBe("PAID");
        expect(completed.paidAt).toBeInstanceOf(Date);
        expect(bookingDoc.timeline.at(-1).status).toBe("PAYMENT_COMPLETED");

        // Rejects verifying payment before service completion
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce({
            bookingId: "BK-9002",
            status: "PROVIDER_ACCEPTED",
        } as never);
        await expect(
            providerService.adminConfirmBookingPayment(ADMIN_USER, "BK-9002")
        ).rejects.toMatchObject({ statusCode: 409, code: "INVALID_BOOKING_STATE" });
    });
});
