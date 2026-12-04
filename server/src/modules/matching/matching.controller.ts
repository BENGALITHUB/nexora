import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { matchingService } from "./matching.service.js";
import { adminServiceRequestService } from "../admin/adminServiceRequest.service.js";
import { ServiceOfferModel } from "../providers/provider.model.js";
import {
    manualOfferSchema,
    pauseOrCancelDispatchSchema,
    startDispatchSchema,
    updateMatchingSettingsSchema,
} from "./matching.validation.js";

function getAdminActor(req: Request) {
    if (!req.user) {
        throw new ApiError(401, "UNAUTHORIZED", "Admin authentication required.");
    }
    return {
        id: req.user.userId,
        fullName: req.user.fullName || "NEXORA Admin",
        email: req.user.email || "",
    };
}

function getClientIp(req: Request): string {
    return (
        (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
        req.socket.remoteAddress ||
        "127.0.0.1"
    );
}

export class MatchingController {
    async getOverview(_req: Request, res: Response) {
        const overview = await matchingService.getOverview();
        res.status(200).json({
            success: true,
            data: overview,
        });
    }

    async getSettings(_req: Request, res: Response) {
        const settings = await matchingService.getMatchingSettings();
        res.status(200).json({
            success: true,
            data: settings,
        });
    }

    async updateSettings(req: Request, res: Response) {
        const parsed = updateMatchingSettingsSchema.safeParse(req.body);
        if (!parsed.success) {
            throw new ApiError(
                400,
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message || "Invalid matching settings."
            );
        }
        const admin = getAdminActor(req);
        const settings = await matchingService.updateMatchingSettings(
            admin,
            parsed.data,
            getClientIp(req)
        );
        res.status(200).json({
            success: true,
            message: "Matching settings updated.",
            data: settings,
        });
    }

    async scanProximity(_req: Request, res: Response) {
        const preview = await matchingService.scanProximity();
        res.status(200).json({
            success: true,
            data: preview,
        });
    }

    async startDispatch(req: Request, res: Response) {
        const parsed = startDispatchSchema.safeParse(req.body || {});
        if (!parsed.success) {
            throw new ApiError(
                400,
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message || "Invalid dispatch parameters."
            );
        }
        const admin = getAdminActor(req);
        const offerId = String(req.params?.offerId || "");
        const result = await matchingService.dispatchNextBatch({
            offerId,
            actor: {
                id: admin.id,
                role: "admin",
                name: admin.fullName,
                email: admin.email,
            },
            requestedRound: parsed.data.round,
            allowActiveOverwrite: Boolean(parsed.data.forceRetry),
            ip: getClientIp(req),
        });
        res.status(200).json({
            success: true,
            message: `Dispatch updated for ${offerId}.`,
            data: result,
        });
    }

    async pauseDispatch(req: Request, res: Response) {
        const parsed = pauseOrCancelDispatchSchema.safeParse(req.body || {});
        if (!parsed.success) {
            throw new ApiError(400, "VALIDATION_ERROR", "Invalid pause reason.");
        }
        const admin = getAdminActor(req);
        const offerId = String(req.params?.offerId || "");
        const result = await matchingService.pauseDispatch(
            offerId,
            admin,
            parsed.data.reason || "Paused from Provider Matching console.",
            getClientIp(req)
        );
        res.status(200).json({
            success: true,
            message: `Dispatch paused for ${offerId}.`,
            data: result,
        });
    }

    async cancelDispatch(req: Request, res: Response) {
        const parsed = pauseOrCancelDispatchSchema.safeParse(req.body || {});
        if (!parsed.success) {
            throw new ApiError(400, "VALIDATION_ERROR", "Invalid cancellation reason.");
        }
        const admin = getAdminActor(req);
        const offerId = String(req.params?.offerId || "");
        const result = await adminServiceRequestService.cancelRequest(
            offerId,
            admin,
            parsed.data.reason || "Cancelled from Provider Matching console.",
            getClientIp(req)
        );
        res.status(200).json({
            success: true,
            message: `Dispatch cancelled for ${offerId}.`,
            data: result,
        });
    }

    async searchEligibleProviders(req: Request, res: Response) {
        const offerId = String(req.params?.offerId || "");
        const offer: any = await ServiceOfferModel.findOne({ offerId }).lean();
        if (!offer) {
            throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
        }
        const search = typeof req.query?.search === "string" ? req.query.search : undefined;
        const availableOnly = req.query?.availableOnly !== "false";
        const roundRaw = Number(req.query?.round);
        const round =
            roundRaw === 1 || roundRaw === 2 || roundRaw === 3
                ? (roundRaw as 1 | 2 | 3)
                : undefined;

        const result = await matchingService.discoverEligibleProviders(offer, {
            search,
            availableOnly,
            round,
            includeAdminMapCoordinates: true,
        });
        res.status(200).json({
            success: true,
            data: {
                ...result,
                diagnostics: {
                    offerId: offer.offerId,
                    serviceName: offer.serviceName,
                    category: offer.category,
                    customerName: offer.customerName,
                    address: offer.address,
                    requestedDate: offer.requestedDate,
                    preferredTime: offer.preferredTime,
                    dispatchStatus: offer.dispatchStatus,
                    currentRound: offer.matchingMeta?.currentRound ?? 1,
                    radiusTierKm: offer.matchingMeta?.radiusTierKm ?? 5,
                    noMatchReason: offer.matchingMeta?.noMatchReason || null,
                    selectedRound: round ?? null,
                },
            },
        });
    }

    async manualOfferOrAssign(req: Request, res: Response) {
        const parsed = manualOfferSchema.safeParse(req.body);
        if (!parsed.success) {
            throw new ApiError(
                400,
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message || "Invalid manual assignment request."
            );
        }
        const admin = getAdminActor(req);
        const offerId = String(req.params?.offerId || "");
        const result = await adminServiceRequestService.manualAssignProvider(
            offerId,
            admin,
            parsed.data.providerId,
            parsed.data.mode,
            getClientIp(req)
        );
        res.status(200).json({
            success: true,
            message:
                parsed.data.mode === "OFFER"
                    ? "Manual offer sent to selected provider."
                    : "Provider manually assigned.",
            data: result,
        });
    }

    async triggerEngineTick(_req: Request, res: Response) {
        const stats = await matchingService.processMatchingEngineCycle();
        res.status(200).json({
            success: true,
            data: stats,
        });
    }
}

export const matchingController = new MatchingController();
