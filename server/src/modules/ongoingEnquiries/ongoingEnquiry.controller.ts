import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { ongoingEnquiryService } from "./ongoingEnquiry.service.js";

function getAuthContext(req: Request): {
    userId: string;
    role: "customer" | "provider" | "admin";
} {
    const authUser = (req as any).auth?.user;
    const userId = authUser?.id || String(authUser?._id || "");
    const role = authUser?.role;
    if (!userId || !["customer", "provider", "admin"].includes(role)) {
        throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
    }
    return { userId, role };
}

export class OngoingEnquiryController {
    async createEnquiry(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const files = Array.isArray(req.files)
                ? (req.files as Express.Multer.File[])
                : [];
            const data = await ongoingEnquiryService.createEnquiry(
                userId,
                req.body,
                files
            );
            res.status(201).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async listCustomerEnquiries(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.listCustomerEnquiries(userId);
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async getCustomerEnquiryDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.getCustomerEnquiryDetail(
                userId,
                String(req.params?.enquiryId || "")
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async getEnquiryAttachmentAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId, role } = getAuthContext(req);
            const data = await ongoingEnquiryService.getEnquiryAttachmentAccess(
                userId,
                role,
                String(req.params?.enquiryId || ""),
                String(req.params?.attachmentId || "")
            );
            res.setHeader("Cache-Control", "private, no-store, max-age=0");
            res.setHeader("Pragma", "no-cache");
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async cancelEnquiry(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId, role } = getAuthContext(req);
            const data = await ongoingEnquiryService.cancelEnquiry(
                userId,
                String(req.params?.enquiryId || ""),
                String(req.body.reason || ""),
                role === "admin" ? "admin" : "customer"
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async extendEnquiryDeadline(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.extendEnquiryDeadline(
                userId,
                String(req.params?.enquiryId || ""),
                req.body?.extraDays
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async repostEnquiry(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.repostEnquiry(
                userId,
                String(req.params?.enquiryId || ""),
                req.body || {}
            );
            res.status(201).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async selectProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.selectProposal(
                userId,
                String(req.params?.enquiryId || ""),
                String(req.body.responseId || "")
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async listProviderEnquiries(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.listProviderEnquiries(userId);
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async listProviderProposalHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.listProviderProposalHistory(userId);
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async expressInterest(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.expressInterest(
                userId,
                String(req.params?.enquiryId || ""),
                req.body?.message
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async submitOrUpdateProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.submitOrUpdateProposal(
                userId,
                String(req.params?.enquiryId || ""),
                req.body
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async declineEnquiry(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.declineEnquiry(
                userId,
                String(req.params?.enquiryId || "")
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async withdrawProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.withdrawProposal(
                userId,
                String(req.params?.enquiryId || "")
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async listCustomerEngagements(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.listEngagements(userId, "customer");
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async listProviderEngagements(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId } = getAuthContext(req);
            const data = await ongoingEnquiryService.listEngagements(userId, "provider");
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }

    async updateEngagementStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { userId, role } = getAuthContext(req);
            const data = await ongoingEnquiryService.updateEngagementStatus(
                userId,
                role,
                String(req.params?.engagementId || ""),
                req.body.status,
                req.body.reason
            );
            res.status(200).json({ success: true, data });
        } catch (err) {
            next(err);
        }
    }
}

export const ongoingEnquiryController = new OngoingEnquiryController();
