import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { customerService } from "./customer.service.js";
import { createReviewSchema } from "./customer.validation.js";
import { BookingModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { CustomerReviewModel } from "./customer.model.js";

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

describe("Batch 8: SRS Review Eligibility (PAYMENT_COMPLETED only), Optional Comment & Duplicate Prevention", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("validates 1-5 rating and allows optional written comment in createReviewSchema", () => {
        expect(createReviewSchema.safeParse({ bookingId: "BK-101", rating: 5 }).success).toBe(true);
        expect(
            createReviewSchema.safeParse({ bookingId: "BK-101", rating: 4, comment: "" }).success
        ).toBe(true);
        expect(createReviewSchema.safeParse({ bookingId: "BK-101", rating: 0 }).success).toBe(false);
        expect(createReviewSchema.safeParse({ bookingId: "BK-101", rating: 6 }).success).toBe(false);
    });

    it("rejects reviews on SERVICE_COMPLETED or CUSTOMER_CONFIRMED bookings before PAYMENT_COMPLETED", async () => {
        const custId = new Types.ObjectId();
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Meera Dey",
        } as never);
        vi.spyOn(CustomerReviewModel, "exists").mockResolvedValue(null as never);

        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                bookingId: "BK-801",
                customerId: custId,
                status: "SERVICE_COMPLETED",
            }) as never
        );
        await expect(
            customerService.createReview(custId.toHexString(), {
                bookingId: "BK-801",
                rating: 5,
                comment: "Great",
            })
        ).rejects.toThrowError(/PAYMENT_COMPLETED/i);

        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                bookingId: "BK-802",
                customerId: custId,
                status: "CUSTOMER_CONFIRMED",
            }) as never
        );
        await expect(
            customerService.createReview(custId.toHexString(), {
                bookingId: "BK-802",
                rating: 5,
                comment: "",
            })
        ).rejects.toThrowError(/PAYMENT_COMPLETED/i);
    });

    it("prevents duplicate reviews and enforces customer ownership", async () => {
        const custId = new Types.ObjectId();
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Meera Dey",
        } as never);

        // Cross-customer booking -> 404
        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(mockQuery(null) as never);
        await expect(
            customerService.createReview(custId.toHexString(), {
                bookingId: "BK-OTHER",
                rating: 4,
            })
        ).rejects.toThrowError(/not found/i);

        // Already reviewed -> 409
        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                bookingId: "BK-803",
                customerId: custId,
                status: "PAYMENT_COMPLETED",
            }) as never
        );
        vi.spyOn(CustomerReviewModel, "exists").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
        } as never);
        await expect(
            customerService.createReview(custId.toHexString(), {
                bookingId: "BK-803",
                rating: 5,
            })
        ).rejects.toThrowError(/already reviewed/i);
    });

    it("submits review on PAYMENT_COMPLETED booking with optional empty comment and updates aggregate rating", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();
        const saveMock = vi.fn().mockResolvedValue(true);

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Meera Dey",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                bookingId: "BK-804",
                customerId: custId,
                providerId: { _id: provId, fullName: "Subrata Karmakar" },
                serviceName: "Inverter Setup",
                status: "PAYMENT_COMPLETED",
                timeline: [],
                save: saveMock,
            }) as never
        );
        vi.spyOn(CustomerReviewModel, "exists").mockResolvedValueOnce(null as never);
        vi.spyOn(CustomerReviewModel, "create").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
            reviewId: "REV-804",
            bookingId: "BK-804",
            serviceName: "Inverter Setup",
            providerName: "Subrata Karmakar",
            rating: 5,
            comment: "",
            verifiedBooking: true,
            createdAt: new Date("2026-12-02T12:00:00Z"),
        } as never);
        vi.spyOn(CustomerReviewModel, "aggregate").mockResolvedValueOnce([
            { _id: provId, avgRating: 4.9 },
        ] as never);
        const userUpdateSpy = vi
            .spyOn(UserModel, "updateOne")
            .mockResolvedValueOnce({ modifiedCount: 1 } as never);

        const created = await customerService.createReview(custId.toHexString(), {
            bookingId: "BK-804",
            rating: 5,
            comment: "",
        });

        expect(created.rating).toBe(5);
        expect(created.comment).toBe("");
        expect(saveMock).toHaveBeenCalledTimes(1);
        expect(userUpdateSpy).toHaveBeenCalledWith(
            { _id: provId },
            { $set: { "providerProfile.averageRating": 4.9 } }
        );
    });
});
