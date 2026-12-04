import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { BookingModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { ReviewModel } from "./review.model.js";
import { reviewService } from "./review.service.js";
import { submitReviewSchema } from "./review.validation.js";

function mockBookingFindOne(value: any) {
    return {
        populate: vi.fn().mockReturnValue({
            populate: vi.fn().mockResolvedValue(value),
        }),
    };
}

describe("Batch 1: Two-Way Review System Backend & Eligibility", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("allows both Customer and Provider to review independently on CUSTOMER_CONFIRMED booking regardless of paymentStatus", async () => {
        const customerId = new Types.ObjectId();
        const providerId = new Types.ObjectId();
        const confirmedAt = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000); // 5 days ago -> 25 days left

        const booking: any = {
            bookingId: "BK-REV-1",
            customerId: { _id: customerId, fullName: "Ananya Roy" },
            providerId: { _id: providerId, fullName: "Subrata Karmakar" },
            serviceName: "Inverter Wiring",
            status: "CUSTOMER_CONFIRMED",
            paymentStatus: "PENDING",
            confirmedAt,
            timeline: [{ status: "CUSTOMER_CONFIRMED", timestamp: confirmedAt }],
            save: vi.fn().mockResolvedValue(true),
        };

        // 1. Customer checks eligibility
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: customerId,
            fullName: "Ananya Roy",
            role: "customer",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockReturnValue(mockBookingFindOne(booking) as never);
        vi.spyOn(ReviewModel, "exists").mockResolvedValue(null as never);

        const custElig = await reviewService.checkEligibility(
            customerId.toHexString(),
            "customer",
            "BK-REV-1"
        );
        expect(custElig.eligible).toBe(true);
        expect(custElig.revieweeRole).toBe("provider");
        expect(custElig.remainingDays).toBeGreaterThanOrEqual(24);
        expect(custElig.remainingDays).toBeLessThanOrEqual(26);

        // 2. Customer submits review (paymentStatus still PENDING)
        vi.spyOn(ReviewModel, "create").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
            reviewId: "REV-C1",
            bookingId: "BK-REV-1",
            reviewerId: customerId,
            reviewerRole: "customer",
            reviewerName: "Ananya Roy",
            revieweeId: providerId,
            revieweeRole: "provider",
            revieweeName: "Subrata Karmakar",
            serviceName: "Inverter Wiring",
            rating: 5,
            comment: "Clean work",
            moderationStatus: "PUBLISHED",
            submittedAt: new Date(),
            createdAt: new Date(),
            verifiedBooking: true,
        } as never);
        vi.spyOn(ReviewModel, "aggregate").mockResolvedValueOnce([{ avgRating: 5 }] as never);
        vi.spyOn(UserModel, "updateOne").mockResolvedValueOnce({} as never);

        const custReview = await reviewService.submitReview(customerId.toHexString(), "customer", {
            bookingId: "BK-REV-1",
            rating: 5,
            comment: "Clean work",
        });
        expect(custReview.reviewerRole).toBe("customer");
        expect(custReview.revieweeRole).toBe("provider");
        expect(booking.status).toBe("RATING_COMPLETED");

        // 3. Provider can STILL independently review Customer on the same booking
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: providerId,
            fullName: "Subrata Karmakar",
            role: "provider",
        } as never);
        vi.spyOn(ReviewModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(ReviewModel, "create").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
            reviewId: "REV-P1",
            bookingId: "BK-REV-1",
            reviewerId: providerId,
            reviewerRole: "provider",
            reviewerName: "Subrata Karmakar",
            revieweeId: customerId,
            revieweeRole: "customer",
            revieweeName: "Ananya Roy",
            serviceName: "Inverter Wiring",
            rating: 5,
            comment: "Respectful and clear instructions",
            moderationStatus: "PUBLISHED",
            submittedAt: new Date(),
            createdAt: new Date(),
            verifiedBooking: true,
        } as never);

        const provReview = await reviewService.submitReview(providerId.toHexString(), "provider", {
            bookingId: "BK-REV-1",
            rating: 5,
            comment: "Respectful and clear instructions",
        });
        expect(provReview.reviewerRole).toBe("provider");
        expect(provReview.revieweeRole).toBe("customer");
        expect(provReview.moderationStatus).toBe("PUBLISHED");
    });

    it("rejects reviews after the 30-day submission window expires", async () => {
        const customerId = new Types.ObjectId();
        const providerId = new Types.ObjectId();
        const expiredDate = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: customerId,
            fullName: "Ananya Roy",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockReturnValue(
            mockBookingFindOne({
                bookingId: "BK-OLD",
                customerId: { _id: customerId, fullName: "Ananya Roy" },
                providerId: { _id: providerId, fullName: "Subrata Karmakar" },
                status: "CUSTOMER_CONFIRMED",
                confirmedAt: expiredDate,
            }) as never
        );
        vi.spyOn(ReviewModel, "exists").mockResolvedValue(null as never);

        const elig = await reviewService.checkEligibility(
            customerId.toHexString(),
            "customer",
            "BK-OLD"
        );
        expect(elig.eligible).toBe(false);
        expect(elig.reasonCode).toBe("REVIEW_WINDOW_EXPIRED");
        expect(elig.remainingDays).toBe(0);

        await expect(
            reviewService.submitReview(customerId.toHexString(), "customer", {
                bookingId: "BK-OLD",
                rating: 4,
            })
        ).rejects.toMatchObject({ statusCode: 400, code: "REVIEW_WINDOW_EXPIRED" });
    });

    it("prevents duplicate review submissions (exists check and Mongo 11000 unique compound index)", async () => {
        const customerId = new Types.ObjectId();
        const providerId = new Types.ObjectId();

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: customerId,
            fullName: "Ananya Roy",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockReturnValue(
            mockBookingFindOne({
                bookingId: "BK-DUP",
                customerId: { _id: customerId, fullName: "Ananya Roy" },
                providerId: { _id: providerId, fullName: "Subrata Karmakar" },
                status: "CUSTOMER_CONFIRMED",
                confirmedAt: new Date(),
            }) as never
        );

        vi.spyOn(ReviewModel, "exists").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
            reviewId: "REV-1",
        } as never);
        await expect(
            reviewService.submitReview(customerId.toHexString(), "customer", {
                bookingId: "BK-DUP",
                rating: 5,
            })
        ).rejects.toMatchObject({ statusCode: 409, code: "ALREADY_REVIEWED" });

        // Race hitting Mongo unique index { bookingId, reviewerId }
        vi.spyOn(ReviewModel, "exists").mockResolvedValueOnce(null as never);
        vi.spyOn(ReviewModel, "create").mockRejectedValueOnce({ code: 11000 } as never);
        await expect(
            reviewService.submitReview(customerId.toHexString(), "customer", {
                bookingId: "BK-DUP",
                rating: 5,
            })
        ).rejects.toMatchObject({ statusCode: 409, code: "ALREADY_REVIEWED" });
    });

    it("blocks unauthorized booking access and cancelled/incomplete bookings", async () => {
        const realCustomerId = new Types.ObjectId();
        const otherCustomerId = new Types.ObjectId();
        const realProviderId = new Types.ObjectId();
        const otherProviderId = new Types.ObjectId();

        // Cross-customer access
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: otherCustomerId,
            fullName: "Intruder",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockBookingFindOne({
                bookingId: "BK-AUTH",
                customerId: { _id: realCustomerId, fullName: "Owner" },
                providerId: { _id: realProviderId, fullName: "Pro" },
                status: "CUSTOMER_CONFIRMED",
            }) as never
        );
        await expect(
            reviewService.submitReview(otherCustomerId.toHexString(), "customer", {
                bookingId: "BK-AUTH",
                rating: 1,
            })
        ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });

        // Unassigned provider access
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: otherProviderId,
            fullName: "Other Pro",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockBookingFindOne({
                bookingId: "BK-AUTH",
                customerId: { _id: realCustomerId, fullName: "Owner" },
                providerId: { _id: realProviderId, fullName: "Pro" },
                status: "CUSTOMER_CONFIRMED",
            }) as never
        );
        await expect(
            reviewService.checkEligibility(otherProviderId.toHexString(), "provider", "BK-AUTH")
        ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });

        // Cancelled booking
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: realCustomerId,
            fullName: "Owner",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockBookingFindOne({
                bookingId: "BK-CANCEL",
                customerId: { _id: realCustomerId, fullName: "Owner" },
                providerId: { _id: realProviderId, fullName: "Pro" },
                status: "CANCELLED",
            }) as never
        );
        const cancelElig = await reviewService.checkEligibility(
            realCustomerId.toHexString(),
            "customer",
            "BK-CANCEL"
        );
        expect(cancelElig.eligible).toBe(false);
        expect(cancelElig.reasonCode).toBe("BOOKING_INELIGIBLE_FOR_REVIEW");
    });

    it("fetches submitted and received reviews and validates input ratings", async () => {
        expect(submitReviewSchema.safeParse({ bookingId: "BK-1", rating: 5 }).success).toBe(true);
        expect(submitReviewSchema.safeParse({ bookingId: "BK-1", rating: 0 }).success).toBe(false);
        expect(submitReviewSchema.safeParse({ bookingId: "BK-1", rating: 6 }).success).toBe(false);

        const userId = new Types.ObjectId();
        vi.spyOn(ReviewModel, "find").mockReturnValueOnce({
            sort: vi.fn().mockResolvedValue([
                {
                    _id: new Types.ObjectId(),
                    reviewId: "REV-S1",
                    bookingId: "BK-1",
                    reviewerId: userId,
                    reviewerRole: "provider",
                    reviewerName: "Subrata",
                    revieweeId: new Types.ObjectId(),
                    revieweeRole: "customer",
                    revieweeName: "Ananya",
                    serviceName: "Fan Repair",
                    rating: 5,
                    comment: "Great customer",
                    moderationStatus: "PUBLISHED",
                    createdAt: new Date("2026-12-03T10:00:00Z"),
                },
            ]),
        } as never);

        const submitted = await reviewService.getSubmittedReviews(userId.toHexString());
        expect(submitted).toHaveLength(1);
        expect(submitted[0].reviewerRole).toBe("provider");

        vi.spyOn(ReviewModel, "find").mockReturnValueOnce({
            sort: vi.fn().mockResolvedValue([
                {
                    _id: new Types.ObjectId(),
                    reviewId: "REV-R1",
                    bookingId: "BK-2",
                    reviewerId: new Types.ObjectId(),
                    reviewerRole: "customer",
                    reviewerName: "Riya",
                    revieweeId: userId,
                    revieweeRole: "provider",
                    revieweeName: "Subrata",
                    serviceName: "Wiring",
                    rating: 4,
                    comment: "Punctual",
                    moderationStatus: "PUBLISHED",
                    createdAt: new Date("2026-12-03T11:00:00Z"),
                },
            ]),
        } as never);

        const received = await reviewService.getReceivedReviews(userId.toHexString());
        expect(received.summary.totalReviews).toBe(1);
        expect(received.summary.averageRating).toBe(4);
        expect(received.items[0].revieweeRole).toBe("provider");
    });
});
