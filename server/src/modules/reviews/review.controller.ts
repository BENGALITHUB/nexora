import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { reviewService, type ReviewerRole } from "./review.service.js";
import { moderationService } from "./moderation.service.js";

function getAuthenticatedReviewer(req: Request): { userId: string; role: ReviewerRole } {
    const authUser = (req as any).auth?.user;
    const userId = authUser?.id || String(authUser?._id || "");
    const role = authUser?.role;
    if (!userId || (role !== "customer" && role !== "provider")) {
        throw new ApiError(
            403,
            "FORBIDDEN",
            "Only authenticated customers or providers can access review actions."
        );
    }
    return { userId, role };
}

export class ReviewController {
    async checkEligibility(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId, role } = getAuthenticatedReviewer(req);
            const bookingId = String(req.params?.bookingId || "");
            const data = await reviewService.checkEligibility(userId, role, bookingId);
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async submitReview(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId, role } = getAuthenticatedReviewer(req);
            const data = await reviewService.submitReview(userId, role, req.body);
            res.status(201).json({
                success: true,
                message: "Review submitted successfully.",
                data,
            });
        } catch (err) {
            next(err);
        }
    }

    async getSubmittedReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthenticatedReviewer(req);
            const data = await reviewService.getSubmittedReviews(userId);
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async getReceivedReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthenticatedReviewer(req);
            const data = await reviewService.getReceivedReviews(userId);
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async reviseReview(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId, role } = getAuthenticatedReviewer(req);
            const reviewId = String(req.params?.reviewId || "");
            const data = await reviewService.reviseReview(userId, role, reviewId, req.body);
            res.status(200).json({
                success: true,
                message: "Revised review submitted.",
                data,
            });
        } catch (err) {
            next(err);
        }
    }

    async listModerationRules(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const search = typeof req.query?.search === "string" ? req.query.search : undefined;
            const status =
                req.query?.status === "active" || req.query?.status === "inactive"
                    ? req.query.status
                    : "all";
            const action =
                req.query?.action === "MASK" || req.query?.action === "HOLD"
                    ? req.query.action
                    : "all";
            const severity =
                typeof req.query?.severity === "string" &&
                ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(req.query.severity)
                    ? (req.query.severity as any)
                    : "all";
            const data = await moderationService.listRules({ search, status, action, severity });
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async createModerationRule(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const authUser = (req as any).auth?.user;
            const data = await moderationService.createRule(
                {
                    id: authUser?.id || String(authUser?._id || ""),
                    fullName: authUser?.fullName || "Admin",
                    email: authUser?.email || "",
                    ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
                },
                req.body
            );
            res.status(201).json({
                success: true,
                message: `Moderation rule "${data.term}" created.`,
                data,
            });
        } catch (err) {
            next(err);
        }
    }

    async updateModerationRule(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const authUser = (req as any).auth?.user;
            const ruleId = String(req.params?.ruleId || "");
            const data = await moderationService.updateRule(
                {
                    id: authUser?.id || String(authUser?._id || ""),
                    fullName: authUser?.fullName || "Admin",
                    email: authUser?.email || "",
                    ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
                },
                ruleId,
                req.body
            );
            res.status(200).json({
                success: true,
                message: `Moderation rule "${data.term}" updated.`,
                data,
            });
        } catch (err) {
            next(err);
        }
    }

    async getAdminModerationDashboard(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const search = typeof req.query?.search === "string" ? req.query.search : undefined;
            const status = typeof req.query?.status === "string" ? req.query.status : undefined;
            const reviewerRole =
                typeof req.query?.reviewerRole === "string" ? req.query.reviewerRole : undefined;
            const ratingRaw =
                typeof req.query?.rating === "string" ? Number(req.query.rating) : undefined;
            const rating =
                typeof ratingRaw === "number" && !Number.isNaN(ratingRaw) ? ratingRaw : undefined;

            const data = await moderationService.getModerationDashboard({
                search,
                status,
                reviewerRole,
                rating,
            });
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async hideReviewComment(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const authUser = (req as any).auth?.user;
            const reviewId = String(req.params?.reviewId || "");
            const data = await moderationService.hideReviewComment(
                {
                    id: authUser?.id || String(authUser?._id || ""),
                    fullName: authUser?.fullName || "Admin",
                    email: authUser?.email || "",
                    ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
                },
                reviewId,
                String(req.body?.reason || "")
            );
            res.status(200).json({
                success: true,
                message: "Written review comment hidden from public display.",
                data,
            });
        } catch (err) {
            next(err);
        }
    }

    async restoreReviewComment(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const authUser = (req as any).auth?.user;
            const reviewId = String(req.params?.reviewId || "");
            const data = await moderationService.restoreReviewComment(
                {
                    id: authUser?.id || String(authUser?._id || ""),
                    fullName: authUser?.fullName || "Admin",
                    email: authUser?.email || "",
                    ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
                },
                reviewId,
                typeof req.body?.reason === "string" ? req.body.reason : undefined
            );
            res.status(200).json({
                success: true,
                message: "Written review comment restored to published status.",
                data,
            });
        } catch (err) {
            next(err);
        }
    }

    async requestReviewRevision(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const authUser = (req as any).auth?.user;
            const reviewId = String(req.params?.reviewId || "");
            const data = await moderationService.requestReviewRevision(
                {
                    id: authUser?.id || String(authUser?._id || ""),
                    fullName: authUser?.fullName || "Admin",
                    email: authUser?.email || "",
                    ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
                },
                reviewId,
                String(req.body?.reason || "")
            );
            res.status(200).json({
                success: true,
                message: "Revision requested from original reviewer.",
                data,
            });
        } catch (err) {
            next(err);
        }
    }

    async issueUserWarning(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const authUser = (req as any).auth?.user;
            const reviewId = String(req.params?.reviewId || "");
            const data = await moderationService.issueUserWarning(
                {
                    id: authUser?.id || String(authUser?._id || ""),
                    fullName: authUser?.fullName || "Admin",
                    email: authUser?.email || "",
                    ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
                },
                reviewId,
                req.body
            );
            res.status(201).json({
                success: true,
                message: `Warning ${data.warningId} issued to ${data.userName}.`,
                data,
            });
        } catch (err) {
            next(err);
        }
    }

    async getUserWarnings(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = String(req.params?.userId || "");
            const data = await moderationService.getUserWarnings(userId);
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }
}

export const reviewController = new ReviewController();
