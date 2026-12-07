import { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { BookingModel, ProviderNotificationModel } from "../providers/provider.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { createCustomerNotification } from "../customers/notificationDispatcher.js";
import { UserModel } from "../users/user.model.js";
import { ReviewModel } from "./review.model.js";
import { ModerationRuleModel } from "./moderationRule.model.js";
import { evaluateReviewContent } from "./moderation.engine.js";

export type ReviewerRole = "customer" | "provider";

export const REVIEW_WINDOW_DAYS = 30;
export const REVIEW_WINDOW_MS = REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/**
 * Confirmed service completion statuses eligible for two-way review.
 * Independent of payment status (payment gateway is Coming Soon).
 */
export const REVIEW_ELIGIBLE_BOOKING_STATUSES = [
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
] as const;

const INELIGIBLE_TERMINAL_STATUSES = new Set([
    "CANCELLED",
    "REJECTED",
    "EXPIRED",
    "NO_SHOW",
]);

function extractId(val: any): string {
    if (!val) return "";
    if (typeof val === "object" && val._id) return String(val._id);
    return String(val);
}

function extractName(val: any, fallback: string): string {
    if (val && typeof val === "object" && typeof val.fullName === "string" && val.fullName.trim()) {
        return val.fullName.trim();
    }
    return fallback;
}

function resolveConfirmedAt(booking: any): Date {
    if (booking.confirmedAt) {
        const d = new Date(booking.confirmedAt);
        if (!Number.isNaN(d.getTime())) return d;
    }
    if (Array.isArray(booking.timeline)) {
        const match = [...booking.timeline]
            .reverse()
            .find(
                (t: any) =>
                    t?.status === "CUSTOMER_CONFIRMED" ||
                    t?.status === "PAYMENT_COMPLETED" ||
                    t?.status === "RATING_COMPLETED"
            );
        if (match?.timestamp) {
            const d = new Date(match.timestamp);
            if (!Number.isNaN(d.getTime())) return d;
        }
    }
    if (booking.updatedAt) {
        const d = new Date(booking.updatedAt);
        if (!Number.isNaN(d.getTime())) return d;
    }
    if (booking.createdAt) {
        const d = new Date(booking.createdAt);
        if (!Number.isNaN(d.getTime())) return d;
    }
    return new Date();
}

function formatReviewDto(r: any) {
    const reviewerRole: ReviewerRole = r.reviewerRole || "customer";
    const revieweeRole: ReviewerRole =
        r.revieweeRole || (reviewerRole === "customer" ? "provider" : "customer");
    return {
        id: String(r._id),
        reviewId: r.reviewId,
        bookingId: r.bookingId,
        serviceName: r.serviceName,
        reviewerId: extractId(r.reviewerId || r.customerId),
        reviewerRole,
        reviewerName: r.reviewerName || r.customerName || "NEXORA User",
        revieweeId: extractId(r.revieweeId || r.providerId),
        revieweeRole,
        revieweeName: r.revieweeName || r.providerName || "NEXORA User",
        providerName: r.providerName || (revieweeRole === "provider" ? r.revieweeName : undefined),
        customerName: r.customerName || (revieweeRole === "customer" ? r.revieweeName : undefined),
        rating: r.rating,
        comment: r.filteredComment ?? r.comment ?? "",
        moderationStatus: r.moderationStatus || "PUBLISHED",
        moderationHistory: Array.isArray(r.moderationHistory) ? r.moderationHistory : [],
        revisionRequested: Boolean(r.revisionRequested),
        revisionReason: r.revisionReason || undefined,
        submittedAt: r.submittedAt
            ? new Date(r.submittedAt).toISOString()
            : r.createdAt
              ? new Date(r.createdAt).toISOString()
              : "",
        date: r.createdAt
            ? new Date(r.createdAt).toISOString()
            : r.submittedAt
              ? new Date(r.submittedAt).toISOString()
              : "",
        verifiedBooking: r.verifiedBooking !== false,
        providerReply: r.providerReply || undefined,
    };
}

export class ReviewService {
    private async evaluateEligibilityInternal(
        userId: string,
        role: ReviewerRole,
        bookingId: string
    ) {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new ApiError(404, "USER_NOT_FOUND", "Authenticated user account not found.");
        }

        const booking: any = await BookingModel.findOne({ bookingId })
            .populate("providerId", "fullName")
            .populate("customerId", "fullName");

        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        const bookingCustomerId = extractId(booking.customerId);
        const bookingProviderId = extractId(booking.providerId);

        if (role === "customer" && bookingCustomerId !== String(user._id)) {
            throw new ApiError(
                403,
                "FORBIDDEN",
                "You can only review bookings owned by your customer account."
            );
        }
        if (role === "provider" && bookingProviderId !== String(user._id)) {
            throw new ApiError(
                403,
                "FORBIDDEN",
                "You can only review bookings assigned to your provider account."
            );
        }

        const revieweeRole: ReviewerRole = role === "customer" ? "provider" : "customer";
        const revieweeId = role === "customer" ? bookingProviderId : bookingCustomerId;
        const revieweeName =
            role === "customer"
                ? extractName(booking.providerId, "Service Provider")
                : extractName(booking.customerId, booking.customerName || "Customer");

        const statusStr = String(booking.status || "");
        if (INELIGIBLE_TERMINAL_STATUSES.has(statusStr)) {
            return {
                eligible: false,
                reasonCode: "BOOKING_INELIGIBLE_FOR_REVIEW" as const,
                reason: `Reviews cannot be submitted for bookings in ${statusStr} status.`,
                booking,
                user,
                reviewerRole: role,
                revieweeId,
                revieweeRole,
                revieweeName,
                confirmedAt: null as Date | null,
                expiresAt: null as Date | null,
                remainingDays: 0,
                remainingHours: 0,
                alreadyReviewed: false,
                existingReviewId: null as string | null,
            };
        }

        if (!(REVIEW_ELIGIBLE_BOOKING_STATUSES as readonly string[]).includes(statusStr)) {
            return {
                eligible: false,
                reasonCode: "COMPLETION_CONFIRMATION_REQUIRED" as const,
                reason: "Reviews can only be submitted after the service has been completed and confirmed.",
                booking,
                user,
                reviewerRole: role,
                revieweeId,
                revieweeRole,
                revieweeName,
                confirmedAt: null as Date | null,
                expiresAt: null as Date | null,
                remainingDays: 0,
                remainingHours: 0,
                alreadyReviewed: false,
                existingReviewId: null as string | null,
            };
        }

        if (!revieweeId) {
            return {
                eligible: false,
                reasonCode: "REVIEWEE_NOT_ASSIGNED" as const,
                reason: `No ${revieweeRole} is associated with this booking.`,
                booking,
                user,
                reviewerRole: role,
                revieweeId: "",
                revieweeRole,
                revieweeName,
                confirmedAt: null as Date | null,
                expiresAt: null as Date | null,
                remainingDays: 0,
                remainingHours: 0,
                alreadyReviewed: false,
                existingReviewId: null as string | null,
            };
        }

        const existingReview: any = await ReviewModel.exists({
            bookingId,
            $or: [
                { reviewerId: user._id },
                ...(role === "customer"
                    ? [{ customerId: user._id, reviewerRole: { $exists: false } }]
                    : []),
            ],
        });

        const confirmedAt = resolveConfirmedAt(booking);
        const expiresAt = new Date(confirmedAt.getTime() + REVIEW_WINDOW_MS);
        const now = new Date();
        const remainingMs = Math.max(0, expiresAt.getTime() - now.getTime());
        const remainingDays = remainingMs > 0 ? Math.ceil(remainingMs / 86_400_000) : 0;
        const remainingHours = remainingMs > 0 ? Math.ceil(remainingMs / 3_600_000) : 0;

        if (existingReview) {
            return {
                eligible: false,
                reasonCode: "ALREADY_REVIEWED" as const,
                reason: "You have already reviewed this booking.",
                booking,
                user,
                reviewerRole: role,
                revieweeId,
                revieweeRole,
                revieweeName,
                confirmedAt,
                expiresAt,
                remainingDays,
                remainingHours,
                alreadyReviewed: true,
                existingReviewId: existingReview.reviewId || String(existingReview._id || ""),
            };
        }

        if (remainingMs <= 0) {
            return {
                eligible: false,
                reasonCode: "REVIEW_WINDOW_EXPIRED" as const,
                reason: `The ${REVIEW_WINDOW_DAYS}-day review submission window has expired.`,
                booking,
                user,
                reviewerRole: role,
                revieweeId,
                revieweeRole,
                revieweeName,
                confirmedAt,
                expiresAt,
                remainingDays: 0,
                remainingHours: 0,
                alreadyReviewed: false,
                existingReviewId: null as string | null,
            };
        }

        return {
            eligible: true,
            reasonCode: "ELIGIBLE" as const,
            reason: "Booking is eligible for review.",
            booking,
            user,
            reviewerRole: role,
            revieweeId,
            revieweeRole,
            revieweeName,
            confirmedAt,
            expiresAt,
            remainingDays,
            remainingHours,
            alreadyReviewed: false,
            existingReviewId: null as string | null,
        };
    }

    async checkEligibility(userId: string, role: ReviewerRole, bookingId: string) {
        const res = await this.evaluateEligibilityInternal(userId, role, bookingId);
        return {
            bookingId,
            eligible: res.eligible,
            reasonCode: res.reasonCode,
            reason: res.reason,
            reviewerRole: res.reviewerRole,
            revieweeId: res.revieweeId,
            revieweeRole: res.revieweeRole,
            revieweeName: res.revieweeName,
            confirmedAt: res.confirmedAt ? res.confirmedAt.toISOString() : null,
            expiresAt: res.expiresAt ? res.expiresAt.toISOString() : null,
            remainingDays: res.remainingDays,
            remainingHours: res.remainingHours,
            windowDays: REVIEW_WINDOW_DAYS,
            alreadyReviewed: res.alreadyReviewed,
            existingReviewId: res.existingReviewId,
        };
    }

    async submitReview(
        userId: string,
        role: ReviewerRole,
        data: { bookingId: string; rating: number; comment?: string }
    ) {
        const check = await this.evaluateEligibilityInternal(userId, role, data.bookingId);
        if (!check.eligible) {
            if (check.reasonCode === "ALREADY_REVIEWED") {
                throw new ApiError(409, "ALREADY_REVIEWED", check.reason);
            }
            throw new ApiError(400, check.reasonCode, check.reason);
        }

        const { booking, user, revieweeId, revieweeRole, revieweeName } = check;
        const cleanComment = typeof data.comment === "string" ? data.comment.trim() : "";
        const now = new Date();
        const reviewId = `REV-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;

        // Evaluate written comment against active Admin moderation rules
        let activeRules: any[] = [];
        if (
            cleanComment &&
            (ModerationRuleModel.db.readyState === 1 ||
                Boolean((ModerationRuleModel.find as any)?.mock))
        ) {
            activeRules = await ModerationRuleModel.find({ active: true }).lean();
        }
        const moderationResult = evaluateReviewContent(cleanComment, activeRules);
        const moderationHistory =
            moderationResult.action !== "NONE"
                ? [
                      {
                          status: moderationResult.moderationStatus,
                          previousStatus: "PUBLISHED",
                          actorRole: "system",
                          actorName: "NEXORA Content Filter",
                          reason:
                              moderationResult.action === "HOLD"
                                  ? `Auto-held by rule(s): ${moderationResult.matchedRules
                                        .map((m) => m.term)
                                        .join(", ")}`
                                  : `Auto-masked by rule(s): ${moderationResult.matchedRules
                                        .map((m) => m.term)
                                        .join(", ")}`,
                          timestamp: now,
                      },
                  ]
                : [];

        const customerId =
            role === "customer" ? user._id : new Types.ObjectId(revieweeId);
        const customerName =
            role === "customer" ? user.fullName : revieweeName;
        const providerId =
            role === "provider" ? user._id : new Types.ObjectId(revieweeId);
        const providerName =
            role === "provider" ? user.fullName : revieweeName;

        let review: any;
        try {
            review = await ReviewModel.create({
                reviewId,
                bookingId: data.bookingId,
                reviewerId: user._id,
                reviewerRole: role,
                reviewerName: user.fullName,
                revieweeId: new Types.ObjectId(revieweeId),
                revieweeRole,
                revieweeName,
                customerId,
                customerName,
                providerId,
                providerName,
                serviceName: booking.serviceName,
                rating: data.rating,
                comment: moderationResult.filteredComment,
                originalComment: moderationResult.originalComment,
                filteredComment: moderationResult.filteredComment,
                matchedRules: moderationResult.matchedRules,
                moderatedAt: moderationResult.action !== "NONE" ? now : undefined,
                moderationStatus: moderationResult.moderationStatus,
                submittedAt: now,
                moderationHistory,
                verifiedBooking: true,
            });
        } catch (err: any) {
            if (err?.code === 11000) {
                throw new ApiError(
                    409,
                    "ALREADY_REVIEWED",
                    "You have already reviewed this booking."
                );
            }
            throw err;
        }

        booking.timeline = Array.isArray(booking.timeline) ? booking.timeline : [];
        if (role === "customer") {
            if (booking.status !== "RATING_COMPLETED") {
                booking.status = "RATING_COMPLETED";
            }
            booking.timeline.push({
                status: "RATING_COMPLETED",
                timestamp: now,
                note: `${data.rating}★ review submitted by customer.`,
            });
        } else {
            booking.timeline.push({
                status: booking.status,
                timestamp: now,
                note: `${data.rating}★ review submitted by provider.`,
            });
        }
        await booking.save();

        if (revieweeRole === "provider") {
            await recomputeProviderAverageRating(revieweeId);
        }

        return formatReviewDto(review);
    }

    async reviseReview(
        userId: string,
        _role: ReviewerRole,
        reviewId: string,
        data: { comment: string }
    ) {
        const review: any = await ReviewModel.findOne({ reviewId });
        if (!review) {
            throw new ApiError(404, "REVIEW_NOT_FOUND", "Review not found.");
        }

        const ownerId = extractId(review.reviewerId || review.customerId);
        if (!ownerId || ownerId !== String(userId)) {
            throw new ApiError(
                403,
                "FORBIDDEN",
                "Only the original reviewer can revise this review comment."
            );
        }

        if (!review.revisionRequested && review.moderationStatus !== "REVISION_REQUIRED") {
            throw new ApiError(
                409,
                "REVISION_NOT_REQUESTED",
                "Submitted reviews cannot be edited unless an Admin requests a revision."
            );
        }

        const cleanComment = typeof data.comment === "string" ? data.comment.trim() : "";
        const now = new Date();
        let activeRules: any[] = [];
        if (
            cleanComment &&
            (ModerationRuleModel.db.readyState === 1 ||
                Boolean((ModerationRuleModel.find as any)?.mock))
        ) {
            activeRules = await ModerationRuleModel.find({ active: true }).lean();
        }
        const moderationResult = evaluateReviewContent(cleanComment, activeRules);

        review.revisionHistory = Array.isArray(review.revisionHistory) ? review.revisionHistory : [];
        review.revisionHistory.push({
            previousOriginalComment: review.originalComment || review.comment || "",
            previousFilteredComment: review.filteredComment || review.comment || "",
            revisedOriginalComment: moderationResult.originalComment,
            revisedFilteredComment: moderationResult.filteredComment,
            moderationStatus: moderationResult.moderationStatus,
            reason: review.revisionReason || "User submitted revised review comment",
            revisedAt: now,
        });

        const prevStatus = review.moderationStatus || "REVISION_REQUIRED";
        review.originalComment = moderationResult.originalComment;
        review.filteredComment = moderationResult.filteredComment;
        review.comment = moderationResult.filteredComment;
        review.matchedRules = moderationResult.matchedRules;
        review.moderationStatus = moderationResult.moderationStatus;
        review.moderatedAt = now;
        review.revisionRequested = false;

        review.moderationHistory = Array.isArray(review.moderationHistory)
            ? review.moderationHistory
            : [];
        review.moderationHistory.push({
            status: moderationResult.moderationStatus,
            previousStatus: prevStatus,
            actorId: review.reviewerId,
            actorRole: review.reviewerRole || "customer",
            actorName: review.reviewerName || "Reviewer",
            reason:
                moderationResult.action === "HOLD"
                    ? `Revised comment auto-held by rule(s): ${moderationResult.matchedRules
                          .map((m) => m.term)
                          .join(", ")}`
                    : moderationResult.action === "MASK"
                      ? `Revised comment auto-masked by rule(s): ${moderationResult.matchedRules
                            .map((m) => m.term)
                            .join(", ")}`
                      : "Revised comment submitted and published",
            timestamp: now,
        });

        await review.save();

        const revieweeRole: ReviewerRole =
            review.revieweeRole || (review.reviewerRole === "provider" ? "customer" : "provider");
        const revieweeId = extractId(review.revieweeId || review.providerId);
        if (revieweeRole === "provider" && revieweeId) {
            await recomputeProviderAverageRating(revieweeId);
        }

        return formatReviewDto(review);
    }

    async getSubmittedReviews(userId: string) {
        const oid = Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : userId;
        const reviews = await ReviewModel.find({
            $or: [
                { reviewerId: oid },
                { customerId: oid, reviewerRole: { $exists: false } },
            ],
        }).sort({ createdAt: -1 });
        return reviews.map(formatReviewDto);
    }

    async getReceivedReviews(userId: string) {
        const oid = Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : userId;
        const allEligible = await ReviewModel.find({
            moderationStatus: {
                $in: ["PUBLISHED", "HIDDEN", "FLAGGED", "REVISION_REQUIRED", null],
            },
            $or: [
                { revieweeId: oid },
                { providerId: oid, reviewerRole: { $exists: false } },
            ],
        }).sort({ createdAt: -1 });

        const totalReviews = allEligible.length;
        const averageRating =
            totalReviews > 0
                ? Number(
                      (
                          allEligible.reduce((sum, item: any) => sum + Number(item.rating || 0), 0) /
                          totalReviews
                      ).toFixed(2)
                  )
                : 0;

        const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        for (const r of allEligible) {
            const star = Math.min(5, Math.max(1, Math.round(Number((r as any).rating || 0)))) as
                | 1
                | 2
                | 3
                | 4
                | 5;
            ratingDistribution[star] += 1;
        }

        // Only expose PUBLISHED written comments; HIDDEN comments are excluded while preserving ratings
        const publishedItems = allEligible
            .filter((r: any) => !r.moderationStatus || r.moderationStatus === "PUBLISHED")
            .map(formatReviewDto);

        return {
            summary: {
                totalReviews,
                averageRating,
                ratingDistribution,
            },
            items: publishedItems,
        };
    }

    async dispatchPendingReviewReminders(): Promise<{
        customerRemindersSent: number;
        providerRemindersSent: number;
    }> {
        const now = new Date();
        const cutoff30Days = new Date(now.getTime() - REVIEW_WINDOW_MS);
        const bookings: any[] = await BookingModel.find({
            status: { $in: [...REVIEW_ELIGIBLE_BOOKING_STATUSES] },
            $or: [
                { confirmedAt: { $gte: cutoff30Days, $lte: now } },
                { confirmedAt: null, updatedAt: { $gte: cutoff30Days, $lte: now } },
            ],
        })
            .select("bookingId customerId customerName providerId serviceName confirmedAt updatedAt timeline")
            .limit(200)
            .lean();

        if (bookings.length === 0) {
            return { customerRemindersSent: 0, providerRemindersSent: 0 };
        }

        const bookingIds = bookings.map((b) => b.bookingId);
        const existingReviews: any[] = await ReviewModel.find({
            bookingId: { $in: bookingIds },
        })
            .select("bookingId reviewerId customerId reviewerRole")
            .lean();

        const reviewedPairs = new Set<string>();
        for (const r of existingReviews) {
            const rid = String(r.reviewerId || r.customerId || "");
            if (rid) reviewedPairs.add(`${r.bookingId}:${rid}`);
        }

        let customerRemindersSent = 0;
        let providerRemindersSent = 0;

        for (const b of bookings) {
            const confirmedAt = resolveConfirmedAt(b);
            const expiresAt = new Date(confirmedAt.getTime() + REVIEW_WINDOW_MS);
            const remainingMs = expiresAt.getTime() - now.getTime();
            if (remainingMs <= 0) continue;
            const remainingDays = Math.ceil(remainingMs / 86_400_000);

            const custId = extractId(b.customerId);
            if (custId && !reviewedPairs.has(`${b.bookingId}:${custId}`)) {
                const key = `review-reminder-${b.bookingId}-customer`;
                const alreadySent = await CustomerNotificationModel.exists({
                    customerId: custId,
                    eventKey: key,
                });
                if (!alreadySent) {
                    await createCustomerNotification(
                        custId,
                        "BOOKING",
                        `Reminder: Review ${b.serviceName} (${b.bookingId})`,
                        `You have ${remainingDays} day${remainingDays > 1 ? "s" : ""} left to rate your provider for ${b.serviceName}.`,
                        "/customer/reviews",
                        { idempotencyKey: key }
                    );
                    customerRemindersSent += 1;
                }
            }

            const provId = extractId(b.providerId);
            if (provId && !reviewedPairs.has(`${b.bookingId}:${provId}`)) {
                const provKey = `review-reminder-${b.bookingId}-provider`;
                const reminderLink = `/provider/reviews?bookingId=${encodeURIComponent(b.bookingId)}`;
                const alreadySent = await ProviderNotificationModel.exists({
                    recipientId: provId,
                    $or: [{ eventKey: provKey }, { link: reminderLink }],
                });
                if (!alreadySent) {
                    await ProviderNotificationModel.create({
                        recipientId: provId,
                        type: "BOOKING",
                        title: `Reminder: Review Customer (${b.bookingId})`,
                        message: `You have ${remainingDays} day${remainingDays > 1 ? "s" : ""} left to submit your private review for ${b.serviceName}.`,
                        link: reminderLink,
                        eventKey: provKey,
                        read: false,
                    }).catch(() => undefined);
                    providerRemindersSent += 1;
                }
            }
        }

        return { customerRemindersSent, providerRemindersSent };
    }
}

export async function recomputeProviderAverageRating(providerId: string): Promise<void> {
    if (!providerId || !Types.ObjectId.isValid(providerId)) return;
    const targetProviderId = new Types.ObjectId(providerId);
    const [agg] = await ReviewModel.aggregate([
        {
            $match: {
                moderationStatus: {
                    $in: ["PUBLISHED", "HIDDEN", "FLAGGED", "REVISION_REQUIRED", null],
                },
                $or: [
                    { revieweeId: targetProviderId, revieweeRole: "provider" },
                    { providerId: targetProviderId, reviewerRole: { $exists: false } },
                ],
            },
        },
        { $group: { _id: null, avgRating: { $avg: "$rating" } } },
    ]);
    if (agg) {
        await UserModel.updateOne(
            { _id: targetProviderId },
            { $set: { "providerProfile.averageRating": Number(agg.avgRating.toFixed(2)) } }
        ).catch(() => {});
    }
}

export const reviewService = new ReviewService();
