import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { ongoingEnquiryService } from "./ongoingEnquiry.service.js";
import { adminOngoingEnquiryService } from "./adminOngoingEnquiry.service.js";
import {
    adminEligibleProviderQuerySchema,
    adminOngoingEngagementQuerySchema,
    adminOngoingEnquiryQuerySchema,
} from "./ongoingEnquiry.validation.js";

function getAdminActor(req: Request) {
    const user = (req as Request & { auth?: { user?: Record<string, unknown> } }).auth?.user;
    if (!user || user.role !== "admin" || !user.id) {
        throw new ApiError(403, "FORBIDDEN", "Administrative privilege required.");
    }
    return {
        id: String(user.id),
        fullName: String(user.fullName || "Administrative Operator"),
        email: String(user.email || "admin@nexora.in"),
    };
}

function getRequestIp(req: Request): string {
    return req.ip || req.socket?.remoteAddress || "127.0.0.1";
}

function sendError(next: NextFunction, error: unknown): void {
    next(error);
}

export class AdminOngoingEnquiryController {
    async getOverview(_req: Request, res: Response, next: NextFunction) {
        try {
            getAdminActor(_req);
            res.status(200).json({
                success: true,
                data: await adminOngoingEnquiryService.getOverviewStats(),
            });
        } catch (error) {
            sendError(next, error);
        }
    }

    async listEnquiries(req: Request, res: Response, next: NextFunction) {
        try {
            getAdminActor(req);
            const parsed = adminOngoingEnquiryQuerySchema.safeParse(req.query);
            if (!parsed.success) {
                throw new ApiError(400, "VALIDATION_FAILED", "Invalid enquiry filters.", {
                    issues: parsed.error.issues.map((issue) => issue.message),
                });
            }
            res.status(200).json({
                success: true,
                data: await adminOngoingEnquiryService.listEnquiries(parsed.data),
            });
        } catch (error) {
            sendError(next, error);
        }
    }

    async getEnquiryDetail(req: Request, res: Response, next: NextFunction) {
        try {
            getAdminActor(req);
            const data = await adminOngoingEnquiryService.getEnquiryDetail(
                String(req.params?.enquiryId || "")
            );
            res.status(200).json({ success: true, data });
        } catch (error) {
            sendError(next, error);
        }
    }

    async getAttachmentAccess(req: Request, res: Response, next: NextFunction) {
        try {
            const admin = getAdminActor(req);
            const data = await ongoingEnquiryService.getEnquiryAttachmentAccess(
                admin.id,
                "admin",
                String(req.params?.enquiryId || ""),
                String(req.params?.attachmentId || "")
            );
            res.setHeader("Cache-Control", "private, no-store, max-age=0");
            res.setHeader("Pragma", "no-cache");
            res.status(200).json({ success: true, data });
        } catch (error) {
            sendError(next, error);
        }
    }

    async listEligibleProviders(req: Request, res: Response, next: NextFunction) {
        try {
            getAdminActor(req);
            const parsed = adminEligibleProviderQuerySchema.safeParse(req.query);
            if (!parsed.success) {
                throw new ApiError(400, "VALIDATION_FAILED", "Invalid provider search.");
            }
            res.status(200).json({
                success: true,
                data: await adminOngoingEnquiryService.listEligibleProviders(
                    String(req.params?.enquiryId || ""),
                    parsed.data.search
                ),
            });
        } catch (error) {
            sendError(next, error);
        }
    }

    async extendEnquiry(req: Request, res: Response, next: NextFunction) {
        try {
            const admin = getAdminActor(req);
            const result = await adminOngoingEnquiryService.extendEnquiryDeadline(
                admin,
                String(req.params?.enquiryId || ""),
                req.body.extraDays,
                req.body.reason,
                getRequestIp(req)
            );
            res.status(200).json({ success: true, data: result });
        } catch (error) {
            sendError(next, error);
        }
    }

    async cancelEnquiry(req: Request, res: Response, next: NextFunction) {
        try {
            const admin = getAdminActor(req);
            const result = await adminOngoingEnquiryService.cancelEnquiry(
                admin,
                String(req.params?.enquiryId || ""),
                req.body.reason,
                getRequestIp(req)
            );
            res.status(200).json({ success: true, data: result });
        } catch (error) {
            sendError(next, error);
        }
    }

    async repostEnquiry(req: Request, res: Response, next: NextFunction) {
        try {
            const admin = getAdminActor(req);
            const result = await adminOngoingEnquiryService.repostExpiredEnquiry(
                admin,
                String(req.params?.enquiryId || ""),
                req.body.reason,
                getRequestIp(req)
            );
            res.status(201).json({ success: true, data: result });
        } catch (error) {
            sendError(next, error);
        }
    }

    async inviteProvider(req: Request, res: Response, next: NextFunction) {
        try {
            const admin = getAdminActor(req);
            const result = await adminOngoingEnquiryService.inviteAdditionalProvider(
                admin,
                String(req.params?.enquiryId || ""),
                req.body.providerId,
                req.body.reason,
                getRequestIp(req)
            );
            res.status(201).json({ success: true, data: result });
        } catch (error) {
            sendError(next, error);
        }
    }

    async listEngagements(req: Request, res: Response, next: NextFunction) {
        try {
            getAdminActor(req);
            const parsed = adminOngoingEngagementQuerySchema.safeParse(req.query);
            if (!parsed.success) {
                throw new ApiError(400, "VALIDATION_FAILED", "Invalid engagement filters.");
            }
            res.status(200).json({
                success: true,
                data: await adminOngoingEnquiryService.listEngagements(parsed.data),
            });
        } catch (error) {
            sendError(next, error);
        }
    }

    async updateEngagementStatus(req: Request, res: Response, next: NextFunction) {
        try {
            const admin = getAdminActor(req);
            const result = await adminOngoingEnquiryService.updateEngagementStatus(
                admin,
                String(req.params?.engagementId || ""),
                req.body.status,
                req.body.reason,
                getRequestIp(req)
            );
            res.status(200).json({ success: true, data: result });
        } catch (error) {
            sendError(next, error);
        }
    }
}

export const adminOngoingEnquiryController = new AdminOngoingEnquiryController();
