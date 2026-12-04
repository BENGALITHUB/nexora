import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import {
    CLOUDINARY_FOLDERS,
    isCloudinaryConfigured,
    uploadBufferToCloudinary,
} from "../../utils/cloudinary.js";
import { manpowerService } from "./manpower.service.js";

function getAuthActor(req: Request) {
    const authUser = (
        req as Request & {
            auth?: {
                user: { id: string; _id?: string; fullName: string; email: string; role: string };
            };
        }
    ).auth?.user;
    if (!authUser) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required.");
    }
    return {
        id: String(authUser.id || authUser._id),
        fullName: String(authUser.fullName || "NEXORA User"),
        email: String(authUser.email || ""),
        role: String(authUser.role),
    };
}

export const manpowerController = {
    async createRequirement(req: Request, res: Response): Promise<void> {
        const actor = getAuthActor(req);
        const files = (req as Request & { files?: Express.Multer.File[] }).files;
        const supportingImages: Array<{
            publicId: string;
            secureUrl?: string;
            resourceType?: string;
        }> = Array.isArray(req.body.supportingImages) ? req.body.supportingImages : [];

        if (Array.isArray(files) && files.length > 0 && isCloudinaryConfigured) {
            const uploaded = await Promise.all(
                files.map((file) =>
                    uploadBufferToCloudinary(file.buffer, {
                        folder: `${CLOUDINARY_FOLDERS.GENERAL}/manpower`,
                        resourceType: "image",
                    })
                )
            );
            for (const asset of uploaded) {
                supportingImages.push({
                    publicId: asset.publicId,
                    secureUrl: asset.secureUrl,
                    resourceType: asset.resourceType,
                });
            }
        }

        const created = await manpowerService.createRequirement(actor.id, {
            ...req.body,
            supportingImages,
        });

        res.status(201).json({
            success: true,
            message: `Manpower requirement ${created.requirementId} saved and submitted for Admin review.`,
            data: created,
        });
    },

    async listCustomerRequirements(req: Request, res: Response): Promise<void> {
        const actor = getAuthActor(req);
        if (actor.role === "admin") {
            const q = req.query ?? {};
            const directory = await manpowerService.adminGetDirectory({
                page: Number(q.page) || 1,
                limit: Number(q.limit) || 25,
                search: typeof q.search === "string" ? q.search : undefined,
                status: typeof q.status === "string" ? q.status : undefined,
            });
            res.status(200).json({ success: true, data: directory });
            return;
        }
        const items = await manpowerService.getCustomerRequirements(actor.id);
        res.status(200).json({ success: true, data: items });
    },

    async getDossier(req: Request, res: Response): Promise<void> {
        const actor = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const data = await manpowerService.getRequirementDossier(id, actor);
        res.status(200).json({ success: true, data });
    },

    async confirmCompletion(req: Request, res: Response): Promise<void> {
        const actor = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const updated = await manpowerService.customerConfirmCompletion(
            id,
            actor.id,
            req.body?.note
        );
        res.status(200).json({
            success: true,
            message: "Work completion confirmed.",
            data: updated,
        });
    },

    async cancelRequirement(req: Request, res: Response): Promise<void> {
        const actor = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const updated = await manpowerService.customerCancelRequirement(
            id,
            actor.id,
            req.body?.reason
        );
        res.status(200).json({
            success: true,
            message: "Manpower requirement cancelled.",
            data: updated,
        });
    },

    async adminGetStats(req: Request, res: Response): Promise<void> {
        getAuthActor(req);
        const stats = await manpowerService.adminGetStats();
        res.status(200).json({ success: true, data: stats });
    },

    async adminGetGeographicAnalytics(req: Request, res: Response): Promise<void> {
        getAuthActor(req);
        const q = req.query ?? {};
        const analytics = await manpowerService.adminGetGeographicAnalytics({
            dateFrom: typeof q.dateFrom === "string" && q.dateFrom ? q.dateFrom : undefined,
            dateTo: typeof q.dateTo === "string" && q.dateTo ? q.dateTo : undefined,
            category: typeof q.category === "string" ? q.category : undefined,
            region: typeof q.region === "string" ? q.region : undefined,
            status: typeof q.status === "string" ? q.status : undefined,
        });
        res.status(200).json({ success: true, data: analytics });
    },

    async adminGetDirectory(req: Request, res: Response): Promise<void> {
        getAuthActor(req);
        const q = req.query ?? {};
        const data = await manpowerService.adminGetDirectory({
            page: Number(q.page) || 1,
            limit: Number(q.limit) || 10,
            search: typeof q.search === "string" ? q.search : undefined,
            status: typeof q.status === "string" ? q.status : undefined,
            category: typeof q.category === "string" ? q.category : undefined,
            region: typeof q.region === "string" ? q.region : undefined,
            sortBy: typeof q.sortBy === "string" ? q.sortBy : undefined,
            sortOrder: q.sortOrder === "asc" ? "asc" : "desc",
        });
        res.status(200).json({ success: true, data });
    },

    async adminReview(req: Request, res: Response): Promise<void> {
        const admin = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
        const updated = await manpowerService.adminReviewRequirement(
            id,
            admin,
            req.body,
            ip
        );
        res.status(200).json({
            success: true,
            message: `Requirement ${id} updated to ${updated.status}.`,
            data: updated,
        });
    },

    async adminBulkAction(req: Request, res: Response): Promise<void> {
        const admin = getAuthActor(req);
        const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
        const { requirementIds, action, reason } = req.body as {
            requirementIds: string[];
            action: "APPROVED" | "REJECTED";
            reason?: string;
        };

        const results: Array<{ requirementId: string; ok: boolean; error?: string }> = [];
        for (const reqId of requirementIds) {
            try {
                await manpowerService.adminReviewRequirement(
                    reqId,
                    admin,
                    { decision: action, reason },
                    ip
                );
                results.push({ requirementId: reqId, ok: true });
            } catch (err) {
                results.push({
                    requirementId: reqId,
                    ok: false,
                    error: err instanceof Error ? err.message : "Failed",
                });
            }
        }
        res.status(200).json({ success: true, data: results });
    },

    async getEligibleWorkers(req: Request, res: Response): Promise<void> {
        getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const roundRaw = Number(req.query?.round);
        const round =
            roundRaw === 1 || roundRaw === 2 || roundRaw === 3
                ? (roundRaw as 1 | 2 | 3)
                : undefined;
        const maxRadiusRaw = Number(req.query?.maxRadiusKm);
        const maxRadiusKm =
            Number.isFinite(maxRadiusRaw) && maxRadiusRaw > 0 ? maxRadiusRaw : undefined;
        const data = await manpowerService.findEligibleWorkers(id, { round, maxRadiusKm });
        res.status(200).json({ success: true, data });
    },

    async sendOffers(req: Request, res: Response): Promise<void> {
        const admin = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const offers = await manpowerService.sendOffersToWorkers(
            id,
            admin,
            req.body.providerIds,
            req.body.offeredDailyWage
        );
        res.status(201).json({
            success: true,
            message: `Sent ${offers.length} manpower assignment offer(s).`,
            data: offers,
        });
    },

    async confirmCrew(req: Request, res: Response): Promise<void> {
        const admin = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
        const data = await manpowerService.adminConfirmCrew(
            id,
            admin,
            req.body.providerIds,
            ip
        );
        res.status(200).json({
            success: true,
            message: `Crew confirmed (${data.requirement.assignedWorkersCount}/${data.requirement.numWorkers}).`,
            data,
        });
    },

    async assignSupervisor(req: Request, res: Response): Promise<void> {
        const admin = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
        const data = await manpowerService.adminAssignSupervisor(
            id,
            admin,
            req.body,
            ip
        );
        res.status(200).json({
            success: true,
            message: "Field supervisor assigned successfully.",
            data,
        });
    },

    async dispatchCrew(req: Request, res: Response): Promise<void> {
        const admin = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
        const data = await manpowerService.adminDispatchCrew(id, admin, ip);
        res.status(200).json({
            success: true,
            message: "Verified labour crew dispatched.",
            data,
        });
    },

    async replaceWorker(req: Request, res: Response): Promise<void> {
        const admin = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
        const data = await manpowerService.adminReplaceWorker(id, admin, req.body, ip);
        res.status(200).json({
            success: true,
            message: "Worker replaced and logged.",
            data,
        });
    },

    async providerGetOffers(req: Request, res: Response): Promise<void> {
        const provider = getAuthActor(req);
        const data = await manpowerService.providerGetOffers(provider.id);
        res.status(200).json({ success: true, data });
    },

    async providerRespondOffer(req: Request, res: Response): Promise<void> {
        const provider = getAuthActor(req);
        const offerId = String((req.params as any)?.offerId || "");
        const data = await manpowerService.providerRespondToOffer(
            offerId,
            provider.id,
            req.body.action,
            req.body.reason
        );
        res.status(200).json({
            success: true,
            message: `Offer ${data.status.toLowerCase()}.`,
            data,
        });
    },

    async providerGetAssignments(req: Request, res: Response): Promise<void> {
        const provider = getAuthActor(req);
        const data = await manpowerService.providerGetAssignments(provider.id);
        res.status(200).json({ success: true, data });
    },

    async recordAttendance(req: Request, res: Response): Promise<void> {
        const actor = getAuthActor(req);
        const assignmentId = String((req.params as any)?.assignmentId || "");
        const data = await manpowerService.recordWorkerAttendance(
            assignmentId,
            {
                id: actor.id,
                role: actor.role === "admin" ? "admin" : "provider",
                fullName: actor.fullName,
            },
            req.body
        );
        res.status(200).json({
            success: true,
            message: "Attendance and progress recorded.",
            data,
        });
    },

    async downloadAgreement(req: Request, res: Response): Promise<void> {
        const actor = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const { buffer, filename } = await manpowerService.generateAgreementPdf(id, actor);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.status(200).send(buffer);
    },

    async downloadWageSlip(req: Request, res: Response): Promise<void> {
        const actor = getAuthActor(req);
        const id = String((req.params as any)?.id || "");
        const { buffer, filename } = await manpowerService.generateWageSlipPdf(id, actor);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.status(200).send(buffer);
    },
};
