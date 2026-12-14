import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { BookingModel, ProviderNotificationModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { ReviewModel } from "./review.model.js";
import { recomputeProviderAverageRating, reviewService } from "./review.service.js";

describe("Batch 5: Rating Aggregation, Hidden Comment Preservation & Review Reminders", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("includes HIDDEN review ratings in averageRating & 1-5 distribution while excluding HIDDEN comments from public items", async () => {
        const providerId = new Types.ObjectId();

        vi.spyOn(ReviewModel, "find").mockReturnValueOnce({
            sort: vi.fn().mockResolvedValue([
                {
                    _id: new Types.ObjectId(),
                    reviewId: "REV-1",
                    bookingId: "BK-1",
                    reviewerId: new Types.ObjectId(),
                    reviewerRole: "customer",
                    reviewerName: "Ananya",
                    revieweeId: providerId,
                    revieweeRole: "provider",
                    revieweeName: "Subrata",
                    serviceName: "Wiring",
                    rating: 5,
                    comment: "Great",
                    filteredComment: "Great",
                    moderationStatus: "PUBLISHED",
                    verifiedBooking: true,
                    createdAt: new Date(),
                },
                {
                    _id: new Types.ObjectId(),
                    reviewId: "REV-2",
                    bookingId: "BK-2",
                    reviewerId: new Types.ObjectId(),
                    reviewerRole: "customer",
                    reviewerName: "Riya",
                    revieweeId: providerId,
                    revieweeRole: "provider",
                    revieweeName: "Subrata",
                    serviceName: "Fan",
                    rating: 1,
                    comment: "Hidden offensive text",
                    filteredComment: "Hidden offensive text",
                    moderationStatus: "HIDDEN",
                    verifiedBooking: true,
                    createdAt: new Date(),
                },
            ]),
        } as never);

        const received = await reviewService.getReceivedReviews(providerId.toHexString());
        // Aggregate includes both 5★ (PUBLISHED) and 1★ (HIDDEN) -> avg 3.0, totalReviews 2
        expect(received.summary.totalReviews).toBe(2);
        expect(received.summary.averageRating).toBe(3);
        expect(received.summary.ratingDistribution).toEqual({ 5: 1, 4: 0, 3: 0, 2: 0, 1: 1 });
        // Public/received items hide the HIDDEN comment
        expect(received.items).toHaveLength(1);
        expect(received.items[0].reviewId).toBe("REV-1");

        const aggSpy = vi
            .spyOn(ReviewModel, "aggregate")
            .mockResolvedValueOnce([{ avgRating: 3 }] as never);
        const userUpdateSpy = vi
            .spyOn(UserModel, "updateOne")
            .mockResolvedValueOnce({} as never);
        await recomputeProviderAverageRating(providerId.toHexString());
        expect(aggSpy).toHaveBeenCalledWith(
            expect.arrayContaining([
                expect.objectContaining({
                    $match: expect.objectContaining({
                        moderationStatus: {
                            $in: ["PUBLISHED", "HIDDEN", "FLAGGED", "REVISION_REQUIRED", null],
                        },
                    }),
                }),
            ])
        );
        expect(userUpdateSpy).toHaveBeenCalledWith(
            { _id: providerId },
            { $set: { "providerProfile.averageRating": 3 } }
        );
    });

    it("dispatches review reminders to eligible customers & providers and avoids duplicates", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();
        const confirmedAt = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000); // 10 days ago

        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                    lean: vi.fn().mockResolvedValue([
                        {
                            bookingId: "BK-REM-1",
                            customerId: custId,
                            customerName: "Ananya",
                            providerId: provId,
                            serviceName: "AC Servicing",
                            confirmedAt,
                            timeline: [],
                        },
                    ]),
                }),
            }),
        } as never);
        vi.spyOn(ReviewModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([]),
            }),
        } as never);

        // First run: neither reminded yet -> sends 1 customer + 1 provider reminder
        vi.spyOn(CustomerNotificationModel, "exists").mockResolvedValueOnce(null as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
            type: "BOOKING",
            title: "Reminder",
            message: "Msg",
            link: "/customer/reviews",
            read: false,
        } as never);
        vi.spyOn(ProviderNotificationModel, "exists").mockResolvedValueOnce(null as never);
        const provCreateSpy = vi
            .spyOn(ProviderNotificationModel, "create")
            .mockResolvedValueOnce({} as never);

        const first = await reviewService.dispatchPendingReviewReminders();
        expect(first).toEqual({ customerRemindersSent: 1, providerRemindersSent: 1 });
        expect(provCreateSpy).toHaveBeenCalledTimes(1);

        // Second run: already reminded -> sends 0 duplicates
        vi.spyOn(CustomerNotificationModel, "exists").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
        } as never);
        vi.spyOn(ProviderNotificationModel, "exists").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
        } as never);

        const second = await reviewService.dispatchPendingReviewReminders();
        expect(second).toEqual({ customerRemindersSent: 0, providerRemindersSent: 0 });
    });
});
