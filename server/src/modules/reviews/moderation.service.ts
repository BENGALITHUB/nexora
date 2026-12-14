import { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { recordAuditLog } from "../admin/adminAuditLog.model.js";
import { sendReviewWarningEmail } from "../../services/email/email.service.js";
import { createCustomerNotification } from "../customers/notificationDispatcher.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { normalizeRuleTerm } from "./moderation.engine.js";
import { ReviewModel } from "./review.model.js";
import { recomputeProviderAverageRating } from "./review.service.js";
import {
    ModerationRuleModel,
    type ModerationAction,
    type ModerationSeverity,
} from "./moderationRule.model.js";
import {
    UserWarningModel,
    type WarningViolationCategory,
} from "./userWarning.model.js";

function formatRuleDto(r: any) {
    return {
        id: String(r._id),
        ruleId: r.ruleId,
        term: r.term,
        normalizedTerm: r.normalizedTerm,
        isPhrase: Boolean(r.isPhrase),
        severity: r.severity as ModerationSeverity,
        action: r.action as ModerationAction,
        active: Boolean(r.active),
        notes: r.notes || "",
        createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : undefined,
        updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : undefined,
    };
}

export class ModerationService {
    async listRules(filters?: {
        search?: string;
        status?: "all" | "active" | "inactive";
        action?: ModerationAction | "all";
        severity?: ModerationSeverity | "all";
    }) {
        const query: Record<string, any> = {};
        if (filters?.status === "active") query.active = true;
        if (filters?.status === "inactive") query.active = false;
        if (filters?.action && filters.action !== "all") query.action = filters.action;
        if (filters?.severity && filters.severity !== "all") query.severity = filters.severity;
        if (filters?.search?.trim()) {
            const safe = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            query.$or = [
                { term: { $regex: safe, $options: "i" } },
                { notes: { $regex: safe, $options: "i" } },
                { ruleId: { $regex: safe, $options: "i" } },
            ];
        }

        const rules = await ModerationRuleModel.find(query).sort({ createdAt: -1 }).lean();
        return rules.map(formatRuleDto);
    }

    async createRule(
        admin: { id: string; fullName: string; email: string; ip?: string },
        data: {
            term: string;
            severity?: ModerationSeverity;
            action: ModerationAction;
            active?: boolean;
            notes?: string;
        }
    ) {
        const trimmedTerm = data.term.trim();
        const { normalizedTerm, isPhrase } = normalizeRuleTerm(trimmedTerm);
        if (!normalizedTerm) {
            throw new ApiError(400, "INVALID_TERM", "Moderation term must contain alphanumeric characters.");
        }

        const existing = await ModerationRuleModel.findOne({ normalizedTerm });
        if (existing) {
            throw new ApiError(
                409,
                "RULE_ALREADY_EXISTS",
                `A moderation rule for "${trimmedTerm}" already exists.`
            );
        }

        const ruleId = `MOD-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;
        const created = await ModerationRuleModel.create({
            ruleId,
            term: trimmedTerm,
            normalizedTerm,
            isPhrase,
            severity: data.severity || (data.action === "HOLD" ? "HIGH" : "MEDIUM"),
            action: data.action,
            active: data.active !== false,
            notes: data.notes?.trim() || "",
            createdBy: Types.ObjectId.isValid(admin.id) ? new Types.ObjectId(admin.id) : undefined,
            updatedBy: Types.ObjectId.isValid(admin.id) ? new Types.ObjectId(admin.id) : undefined,
        });

        await recordAuditLog({
            admin: { id: admin.id, fullName: admin.fullName, email: admin.email },
            action: "CREATE_MODERATION_RULE",
            module: "Review Moderation",
            recordId: created.ruleId,
            reason: `Created ${created.action} rule for "${created.term}" (${created.severity})`,
            details: { term: created.term, action: created.action, severity: created.severity },
            ip: admin.ip || "127.0.0.1",
        }).catch(() => undefined);

        return formatRuleDto(created);
    }

    async updateRule(
        admin: { id: string; fullName: string; email: string; ip?: string },
        ruleId: string,
        data: {
            term?: string;
            severity?: ModerationSeverity;
            action?: ModerationAction;
            active?: boolean;
            notes?: string;
        }
    ) {
        const rule: any = await ModerationRuleModel.findOne({ ruleId });
        if (!rule) {
            throw new ApiError(404, "RULE_NOT_FOUND", "Moderation rule not found.");
        }

        if (data.term !== undefined) {
            const trimmedTerm = data.term.trim();
            const { normalizedTerm, isPhrase } = normalizeRuleTerm(trimmedTerm);
            if (!normalizedTerm) {
                throw new ApiError(400, "INVALID_TERM", "Moderation term must contain alphanumeric characters.");
            }
            const conflict = await ModerationRuleModel.findOne({
                normalizedTerm,
                ruleId: { $ne: ruleId },
            });
            if (conflict) {
                throw new ApiError(
                    409,
                    "RULE_ALREADY_EXISTS",
                    `Another moderation rule for "${trimmedTerm}" already exists.`
                );
            }
            rule.term = trimmedTerm;
            rule.normalizedTerm = normalizedTerm;
            rule.isPhrase = isPhrase;
        }

        if (data.severity !== undefined) rule.severity = data.severity;
        if (data.action !== undefined) rule.action = data.action;
        if (data.active !== undefined) rule.active = data.active;
        if (data.notes !== undefined) rule.notes = data.notes.trim();
        if (Types.ObjectId.isValid(admin.id)) {
            rule.updatedBy = new Types.ObjectId(admin.id);
        }

        await rule.save();

        await recordAuditLog({
            admin: { id: admin.id, fullName: admin.fullName, email: admin.email },
            action: "UPDATE_MODERATION_RULE",
            module: "Review Moderation",
            recordId: rule.ruleId,
            reason: `Updated moderation rule "${rule.term}" (${rule.action}, active=${rule.active})`,
            details: data,
            ip: admin.ip || "127.0.0.1",
        }).catch(() => undefined);

        return formatRuleDto(rule);
    }

    async getModerationDashboard(filters?: {
        search?: string;
        status?: string;
        reviewerRole?: string;
        rating?: number;
    }) {
        const query: Record<string, any> = {};
        if (filters?.status && filters.status !== "ALL") {
            query.moderationStatus = filters.status;
        }
        if (filters?.reviewerRole && filters.reviewerRole !== "ALL") {
            query.reviewerRole = filters.reviewerRole;
        }
        if (typeof filters?.rating === "number" && filters.rating >= 1 && filters.rating <= 5) {
            query.rating = filters.rating;
        }
        if (filters?.search?.trim()) {
            const safe = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            query.$or = [
                { reviewId: { $regex: safe, $options: "i" } },
                { bookingId: { $regex: safe, $options: "i" } },
                { serviceName: { $regex: safe, $options: "i" } },
                { reviewerName: { $regex: safe, $options: "i" } },
                { revieweeName: { $regex: safe, $options: "i" } },
                { originalComment: { $regex: safe, $options: "i" } },
                { comment: { $regex: safe, $options: "i" } },
            ];
        }

        const [
            itemsRaw,
            totalReviews,
            flaggedComments,
            awaitingModeration,
            hiddenComments,
            warningsIssued,
            warningsByUser,
        ] = await Promise.all([
            ReviewModel.find(query).sort({ createdAt: -1 }).limit(200).lean(),
            ReviewModel.countDocuments({}),
            ReviewModel.countDocuments({ moderationStatus: "FLAGGED" }),
            ReviewModel.countDocuments({
                moderationStatus: { $in: ["FLAGGED", "REVISION_REQUIRED"] },
            }),
            ReviewModel.countDocuments({
                moderationStatus: { $in: ["HIDDEN", "REMOVED"] },
            }),
            UserWarningModel.countDocuments({}),
            UserWarningModel.aggregate<{ _id: any; count: number }>([
                { $group: { _id: "$userId", count: { $sum: 1 } } },
            ]).catch(() => [] as Array<{ _id: any; count: number }>),
        ]);

        const warningCountMap = new Map(
            warningsByUser.map((w) => [String(w._id), w.count])
        );

        const items = itemsRaw.map((r: any) => {
            const reviewerId = String(r.reviewerId || r.customerId || "");
            const revieweeId = String(r.revieweeId || r.providerId || "");
            const reviewerRole = r.reviewerRole || "customer";
            const revieweeRole =
                r.revieweeRole || (reviewerRole === "customer" ? "provider" : "customer");
            return {
                id: String(r._id),
                reviewId: r.reviewId,
                bookingId: r.bookingId,
                serviceName: r.serviceName,
                reviewerId,
                reviewerRole,
                reviewerName: r.reviewerName || r.customerName || "User",
                revieweeId,
                revieweeRole,
                revieweeName: r.revieweeName || r.providerName || "User",
                rating: r.rating,
                originalComment: r.originalComment ?? r.comment ?? "",
                filteredComment: r.filteredComment ?? r.comment ?? "",
                moderationStatus: r.moderationStatus || "PUBLISHED",
                matchedRules: Array.isArray(r.matchedRules) ? r.matchedRules : [],
                moderatedAt: r.moderatedAt ? new Date(r.moderatedAt).toISOString() : null,
                revisionRequested: Boolean(r.revisionRequested),
                revisionReason: r.revisionReason || null,
                moderationHistory: Array.isArray(r.moderationHistory) ? r.moderationHistory : [],
                revisionHistory: Array.isArray(r.revisionHistory) ? r.revisionHistory : [],
                submittedAt: r.submittedAt
                    ? new Date(r.submittedAt).toISOString()
                    : r.createdAt
                      ? new Date(r.createdAt).toISOString()
                      : "",
                reviewerWarningsCount: warningCountMap.get(reviewerId) || 0,
            };
        });

        return {
            summary: {
                totalReviews,
                flaggedComments,
                awaitingModeration,
                hiddenComments,
                warningsIssued,
            },
            items,
        };
    }

    async hideReviewComment(
        admin: { id: string; fullName: string; email: string; ip?: string },
        reviewId: string,
        reason: string
    ) {
        const review: any = await ReviewModel.findOne({ reviewId });
        if (!review) {
            throw new ApiError(404, "REVIEW_NOT_FOUND", "Review not found.");
        }

        const prevStatus = review.moderationStatus || "PUBLISHED";
        const now = new Date();
        review.moderationStatus = "HIDDEN";
        review.moderatedAt = now;
        review.moderationHistory = Array.isArray(review.moderationHistory)
            ? review.moderationHistory
            : [];
        review.moderationHistory.push({
            status: "HIDDEN",
            previousStatus: prevStatus,
            actorId: Types.ObjectId.isValid(admin.id) ? new Types.ObjectId(admin.id) : undefined,
            actorRole: "admin",
            actorName: admin.fullName,
            reason: reason.trim(),
            timestamp: now,
        });
        await review.save();

        const revieweeRole =
            review.revieweeRole || (review.reviewerRole === "provider" ? "customer" : "provider");
        const revieweeId = String(review.revieweeId || review.providerId || "");
        if (revieweeRole === "provider" && revieweeId) {
            await recomputeProviderAverageRating(revieweeId);
        }

        await recordAuditLog({
            admin: { id: admin.id, fullName: admin.fullName, email: admin.email },
            action: "HIDE_REVIEW_COMMENT",
            module: "Review Moderation",
            recordId: review.reviewId,
            reason: reason.trim(),
            details: { bookingId: review.bookingId, previousStatus: prevStatus, ratingPreserved: review.rating },
            ip: admin.ip || "127.0.0.1",
        });

        return { reviewId: review.reviewId, moderationStatus: review.moderationStatus, rating: review.rating };
    }

    async restoreReviewComment(
        admin: { id: string; fullName: string; email: string; ip?: string },
        reviewId: string,
        reason?: string
    ) {
        const review: any = await ReviewModel.findOne({ reviewId });
        if (!review) {
            throw new ApiError(404, "REVIEW_NOT_FOUND", "Review not found.");
        }

        const prevStatus = review.moderationStatus || "HIDDEN";
        const now = new Date();
        const auditReason = reason?.trim() || "Restored by Admin moderation review";
        review.moderationStatus = "PUBLISHED";
        review.revisionRequested = false;
        review.moderatedAt = now;
        review.moderationHistory = Array.isArray(review.moderationHistory)
            ? review.moderationHistory
            : [];
        review.moderationHistory.push({
            status: "PUBLISHED",
            previousStatus: prevStatus,
            actorId: Types.ObjectId.isValid(admin.id) ? new Types.ObjectId(admin.id) : undefined,
            actorRole: "admin",
            actorName: admin.fullName,
            reason: auditReason,
            timestamp: now,
        });
        await review.save();

        const revieweeRole =
            review.revieweeRole || (review.reviewerRole === "provider" ? "customer" : "provider");
        const revieweeId = String(review.revieweeId || review.providerId || "");
        if (revieweeRole === "provider" && revieweeId) {
            await recomputeProviderAverageRating(revieweeId);
        }

        await recordAuditLog({
            admin: { id: admin.id, fullName: admin.fullName, email: admin.email },
            action: "RESTORE_REVIEW_COMMENT",
            module: "Review Moderation",
            recordId: review.reviewId,
            reason: auditReason,
            details: { bookingId: review.bookingId, previousStatus: prevStatus, ratingPreserved: review.rating },
            ip: admin.ip || "127.0.0.1",
        });

        return { reviewId: review.reviewId, moderationStatus: review.moderationStatus, rating: review.rating };
    }

    async requestReviewRevision(
        admin: { id: string; fullName: string; email: string; ip?: string },
        reviewId: string,
        reason: string
    ) {
        const review: any = await ReviewModel.findOne({ reviewId });
        if (!review) {
            throw new ApiError(404, "REVIEW_NOT_FOUND", "Review not found.");
        }

        const prevStatus = review.moderationStatus || "PUBLISHED";
        const now = new Date();
        const cleanReason = reason.trim();
        review.moderationStatus = "REVISION_REQUIRED";
        review.revisionRequested = true;
        review.revisionReason = cleanReason;
        review.revisionRequestedAt = now;
        review.revisionRequestedBy = Types.ObjectId.isValid(admin.id)
            ? new Types.ObjectId(admin.id)
            : undefined;
        review.moderatedAt = now;
        review.moderationHistory = Array.isArray(review.moderationHistory)
            ? review.moderationHistory
            : [];
        review.moderationHistory.push({
            status: "REVISION_REQUIRED",
            previousStatus: prevStatus,
            actorId: Types.ObjectId.isValid(admin.id) ? new Types.ObjectId(admin.id) : undefined,
            actorRole: "admin",
            actorName: admin.fullName,
            reason: cleanReason,
            timestamp: now,
        });
        await review.save();

        const reviewerId = String(review.reviewerId || review.customerId || "");
        const reviewerRole = review.reviewerRole || "customer";
        if (reviewerId) {
            if (reviewerRole === "provider") {
                await ProviderNotificationModel.create({
                    recipientId: new Types.ObjectId(reviewerId),
                    type: "ANNOUNCEMENT",
                    title: `Review Revision Requested (${review.bookingId})`,
                    message: `Admin requested a comment revision: ${cleanReason}`,
                    link: "/provider/reviews",
                    read: false,
                }).catch(() => undefined);
            } else {
                await createCustomerNotification(
                    reviewerId,
                    "SYSTEM",
                    `Review Revision Requested (${review.bookingId})`,
                    `Admin requested a comment revision: ${cleanReason}`,
                    "/customer/reviews"
                ).catch(() => undefined);
            }
        }

        await recordAuditLog({
            admin: { id: admin.id, fullName: admin.fullName, email: admin.email },
            action: "REQUEST_REVIEW_REVISION",
            module: "Review Moderation",
            recordId: review.reviewId,
            reason: cleanReason,
            details: { bookingId: review.bookingId, reviewerId, reviewerRole },
            ip: admin.ip || "127.0.0.1",
        });

        return {
            reviewId: review.reviewId,
            moderationStatus: review.moderationStatus,
            revisionRequested: true,
            revisionReason: cleanReason,
        };
    }

    async issueUserWarning(
        admin: { id: string; fullName: string; email: string; ip?: string },
        reviewId: string,
        data: {
            violationCategory: WarningViolationCategory;
            reason: string;
            message?: string;
        }
    ) {
        const review: any = await ReviewModel.findOne({ reviewId });
        if (!review) {
            throw new ApiError(404, "REVIEW_NOT_FOUND", "Review not found.");
        }

        const targetUserId = String(review.reviewerId || review.customerId || "");
        const targetUser: any = targetUserId ? await UserModel.findById(targetUserId) : null;
        if (!targetUser) {
            throw new ApiError(404, "USER_NOT_FOUND", "Reviewer user account not found.");
        }

        const userRole: "customer" | "provider" =
            targetUser.role === "provider" || review.reviewerRole === "provider"
                ? "provider"
                : "customer";
        const now = new Date();
        const warningId = `WARN-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;

        let emailSent = false;
        if (targetUser.emailVerified && targetUser.email) {
            emailSent = await sendReviewWarningEmail({
                recipient: targetUser.email,
                recipientName: targetUser.fullName || review.reviewerName || "NEXORA User",
                violationCategory: data.violationCategory,
                reason: data.reason.trim(),
                message: data.message?.trim(),
                bookingId: review.bookingId,
            });
        }

        const warning = await UserWarningModel.create({
            warningId,
            userId: targetUser._id,
            userRole,
            userName: targetUser.fullName || review.reviewerName || "NEXORA User",
            reviewId: review.reviewId,
            bookingId: review.bookingId,
            violationCategory: data.violationCategory,
            reason: data.reason.trim(),
            message: data.message?.trim() || "",
            issuedBy: Types.ObjectId.isValid(admin.id)
                ? new Types.ObjectId(admin.id)
                : targetUser._id,
            issuedByName: admin.fullName,
            emailSent,
            issuedAt: now,
        });

        if (userRole === "provider") {
            await ProviderNotificationModel.create({
                recipientId: targetUser._id,
                type: "ANNOUNCEMENT",
                title: `Policy Warning: ${data.violationCategory.replace(/_/g, " ")}`,
                message: `${data.reason.trim()}${data.message?.trim() ? ` — ${data.message.trim()}` : ""}`,
                link: "/provider/reviews",
                read: false,
            }).catch(() => undefined);
        } else {
            await createCustomerNotification(
                targetUser._id,
                "SYSTEM",
                `Policy Warning: ${data.violationCategory.replace(/_/g, " ")}`,
                `${data.reason.trim()}${data.message?.trim() ? ` — ${data.message.trim()}` : ""}`,
                "/customer/reviews"
            ).catch(() => undefined);
        }

        await recordAuditLog({
            admin: { id: admin.id, fullName: admin.fullName, email: admin.email },
            action: "ISSUE_USER_WARNING",
            module: "Review Moderation",
            recordId: warningId,
            reason: data.reason.trim(),
            details: {
                targetUserId: String(targetUser._id),
                userRole,
                reviewId: review.reviewId,
                bookingId: review.bookingId,
                violationCategory: data.violationCategory,
                emailSent,
            },
            ip: admin.ip || "127.0.0.1",
        });

        return {
            warningId: warning.warningId,
            userId: String(targetUser._id),
            userRole,
            userName: warning.userName,
            reviewId: warning.reviewId,
            bookingId: warning.bookingId,
            violationCategory: warning.violationCategory,
            reason: warning.reason,
            message: warning.message,
            emailSent,
            issuedAt: now.toISOString(),
        };
    }

    async getUserWarnings(userId: string) {
        const oid = Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : userId;
        const list = await UserWarningModel.find({ userId: oid })
            .sort({ issuedAt: -1 })
            .lean();
        return list.map((w: any) => ({
            id: String(w._id),
            warningId: w.warningId,
            userId: String(w.userId),
            userRole: w.userRole,
            userName: w.userName,
            reviewId: w.reviewId,
            bookingId: w.bookingId,
            violationCategory: w.violationCategory,
            reason: w.reason,
            message: w.message || "",
            issuedByName: w.issuedByName,
            emailSent: Boolean(w.emailSent),
            issuedAt: w.issuedAt ? new Date(w.issuedAt).toISOString() : "",
        }));
    }
}

export const moderationService = new ModerationService();
