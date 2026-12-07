import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { customerService } from "./customer.service.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
} from "../providers/provider.model.js";
import {
    CustomerNotificationModel,
    CustomerReviewModel,
} from "./customer.model.js";

function mockQuery<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Batch 5: Booking Management, Filters, Timeline, Confirmation & SRS Cancellation Rules", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
    });

    it("filters customer bookings by exact status and scheduledDate", async () => {
        const customerId = new Types.ObjectId().toHexString();
        const findSpy = vi
            .spyOn(BookingModel, "find")
            .mockReturnValue(mockQuery([]) as never);
        vi.spyOn(CustomerReviewModel, "find").mockReturnValue(mockQuery([]) as never);

        await customerService.getBookings(customerId, {
            status: "PROVIDER_ARRIVED",
            date: "2026-12-05",
        });

        expect(findSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                customerId,
                status: "PROVIDER_ARRIVED",
                scheduledDate: "2026-12-05",
            })
        );
    });

    it("returns full booking detail for owner and rejects cross-customer access with 404", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();

        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                _id: new Types.ObjectId(),
                bookingId: "BK-5001",
                offerId: "REQ-5001",
                customerId: custId,
                providerId: {
                    _id: provId,
                    fullName: "Ramesh Das",
                    mobile: "+919800001111",
                    location: { city: "Dinhata" },
                    providerProfile: {
                        mainCategory: "Electrician",
                        averageRating: 4.8,
                        yearsExperience: 7,
                        serviceArea: "Dinhata Ward 4",
                    },
                },
                serviceName: "MCB Panel Repair",
                category: "Electrician",
                address: "Station Para, Dinhata",
                scheduledDate: "2026-12-04",
                scheduledTime: "10:30",
                amount: 450,
                commission: 45,
                providerNet: 405,
                paymentMethod: "ONLINE",
                paymentStatus: "PAID",
                settlementStatus: "SETTLED",
                status: "PROVIDER_ARRIVED",
                serviceOtp: "8812",
                timeline: [
                    {
                        status: "REQUESTED",
                        timestamp: new Date("2026-12-02T08:00:00Z"),
                        note: "Booking created",
                    },
                    {
                        status: "PROVIDER_ARRIVED",
                        timestamp: new Date("2026-12-02T09:15:00Z"),
                        note: "Technician arrived at site",
                    },
                ],
                createdAt: new Date("2026-12-02T08:00:00Z"),
            }) as never
        );
        vi.spyOn(CustomerReviewModel, "findOne").mockReturnValue(mockQuery(null) as never);
        vi.spyOn(ServiceOfferModel, "findOne").mockReturnValue(
            mockQuery({
                subcategory: "MCB & Wiring",
                description: "Main hall breaker tripping frequently.",
            }) as never
        );

        const detail = await customerService.getBookingById(custId.toHexString(), "BK-5001");
        expect(detail.bookingId).toBe("BK-5001");
        expect(detail.providerName).toBe("Ramesh Das");
        expect(detail.providerRating).toBe(4.8);
        expect(detail.commission).toBe(45);
        expect(detail.providerNet).toBe(405);
        expect(detail.requiresAdminCancellation).toBe(true);
        expect(detail.canCancel).toBe(false);
        expect(detail.timeline).toHaveLength(2);

        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(mockQuery(null) as never);
        await expect(
            customerService.getBookingById(new Types.ObjectId().toHexString(), "BK-5001")
        ).rejects.toThrowError(/Booking not found/i);
    });

    it("confirms SERVICE_COMPLETED booking and rejects confirmation in invalid states", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();
        const saveMock = vi.fn().mockResolvedValue(true);

        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                _id: new Types.ObjectId(),
                bookingId: "BK-5002",
                customerId: custId,
                customerName: "Ananya Roy",
                providerId: { _id: provId, fullName: "Suman Pal", mobile: "+919800002222" },
                serviceName: "Tap Replacement",
                category: "Plumber",
                address: "Main Road",
                scheduledDate: "2026-12-04",
                scheduledTime: "12:00",
                amount: 300,
                paymentMethod: "CASH",
                paymentStatus: "PAID",
                status: "SERVICE_COMPLETED",
                timeline: [],
                save: saveMock,
            }) as never
        );

        const confirmed = await customerService.confirmBookingCompletion(
            custId.toHexString(),
            "BK-5002"
        );
        expect(saveMock).toHaveBeenCalledTimes(1);
        expect(confirmed.status).toBe("CUSTOMER_CONFIRMED");
        expect(confirmed.confirmedAt).toBeTruthy();
        expect(confirmed.timeline.map((t: any) => t.status)).toEqual(
            expect.arrayContaining(["CUSTOMER_CONFIRMED"])
        );

        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                _id: new Types.ObjectId(),
                bookingId: "BK-5003",
                status: "PROVIDER_ACCEPTED",
            }) as never
        );

        await expect(
            customerService.confirmBookingCompletion(custId.toHexString(), "BK-5003")
        ).rejects.toThrowError(/Only bookings marked as completed/i);
    });

    it("enforces SRS cancellation: allows before PROVIDER_ARRIVED with reason, blocks PROVIDER_ARRIVED & SERVICE_STARTED for Admin handling", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();

        // Missing/short reason rejected
        await expect(
            customerService.cancelBooking(custId.toHexString(), "BK-5004", "no")
        ).rejects.toThrowError(/at least 5 characters/i);

        // PROVIDER_ARRIVED blocked for customer self-cancellation
        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                _id: new Types.ObjectId(),
                bookingId: "BK-5004",
                status: "PROVIDER_ARRIVED",
            }) as never
        );
        await expect(
            customerService.cancelBooking(
                custId.toHexString(),
                "BK-5004",
                "Need to reschedule tomorrow"
            )
        ).rejects.toThrowError(/After PROVIDER_ARRIVED, cancellation must be handled by Admin/i);

        // SERVICE_STARTED blocked for customer self-cancellation
        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                _id: new Types.ObjectId(),
                bookingId: "BK-5005",
                status: "SERVICE_STARTED",
            }) as never
        );
        await expect(
            customerService.cancelBooking(
                custId.toHexString(),
                "BK-5005",
                "Need to reschedule tomorrow"
            )
        ).rejects.toThrowError(/After PROVIDER_ARRIVED, cancellation must be handled by Admin/i);

        // PROVIDER_ACCEPTED allowed with reason
        const saveMock = vi.fn().mockResolvedValue(true);
        const offerUpdateSpy = vi
            .spyOn(ServiceOfferModel, "updateOne")
            .mockResolvedValue({ modifiedCount: 1 } as never);

        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                _id: new Types.ObjectId(),
                bookingId: "BK-5006",
                offerId: "REQ-5006",
                customerId: custId,
                customerName: "Ananya Roy",
                providerId: { _id: provId, fullName: "Suman Pal" },
                serviceName: "AC Gas Refill",
                category: "AC Technician",
                address: "College Para",
                scheduledDate: "2026-12-06",
                scheduledTime: "15:00",
                amount: 1200,
                paymentMethod: "CASH",
                paymentStatus: "PENDING",
                status: "PROVIDER_ACCEPTED",
                timeline: [],
                save: saveMock,
            }) as never
        );

        const cancelled = await customerService.cancelBooking(
            custId.toHexString(),
            "BK-5006",
            "Travelling out of town unexpectedly"
        );
        expect(saveMock).toHaveBeenCalledTimes(1);
        expect(offerUpdateSpy).toHaveBeenCalledTimes(1);
        expect(cancelled.status).toBe("CANCELLED");
        expect(cancelled.cancellationDetails?.reason).toBe(
            "Travelling out of town unexpectedly"
        );
        expect(cancelled.cancellationDetails?.cancelledBy).toBe("customer");
        expect(cancelled.canCancel).toBe(false);
    });
});
