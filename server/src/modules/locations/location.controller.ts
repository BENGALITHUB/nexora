import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { locationService } from "./location.service.js";
import { pinCodeParamSchema } from "./location.validation.js";

export class LocationController {
    async listRegions(
        _req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const data = await locationService.listSupportedRegions();
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async searchLocations(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const q = String((req.query as Record<string, unknown>)?.q || "");
            const data = await locationService.searchSupportedLocations(q);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async checkPinCode(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const parsed = pinCodeParamSchema.safeParse({
                pinCode: String((req.query as Record<string, unknown>)?.pinCode || ""),
            });
            if (!parsed.success) {
                throw new ApiError(
                    400,
                    "INVALID_PIN_CODE",
                    parsed.error.issues[0]?.message || "Enter a valid 6-digit PIN code."
                );
            }
            const data = await locationService.checkPinCodeSupport(parsed.data.pinCode);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async resolveLocation(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const data = await locationService.resolveLocation(req.body);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }
}

export const locationController = new LocationController();
