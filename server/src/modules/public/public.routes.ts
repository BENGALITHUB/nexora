import express, { type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { ApiError } from "../../utils/apiError.js";
import { sharedIpRateLimit } from "../auth/rateLimit.service.js";
import { findNearbyPublicProviders } from "./publicProviders.service.js";

const nearbyProvidersQuerySchema = z
    .object({
        lat: z.coerce.number().finite().min(-90).max(90),
        lng: z.coerce.number().finite().min(-180).max(180),
        radiusKm: z.coerce
            .number()
            .finite()
            .refine((v) => v === 5 || v === 10 || v === 20, {
                message: "radiusKm must be 5, 10, or 20.",
            })
            .default(10),
        service: z.string().trim().max(120).optional(),
        availableNow: z
            .enum(["true", "false"])
            .optional()
            .transform((val) => (val === undefined ? undefined : val === "true")),
        minRating: z.coerce.number().finite().min(0).max(5).optional(),
        limit: z.coerce.number().int().min(1).max(50).default(30),
    })
    .refine((data) => !(data.lat === 0 && data.lng === 0), {
        message: "Valid non-zero coordinates are required.",
    });

const publicRouter = express.Router();

publicRouter.get(
    "/providers/nearby",
    sharedIpRateLimit("public-nearby-providers", 60, 60_000),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const parsed = nearbyProvidersQuerySchema.safeParse(req.query);
            if (!parsed.success) {
                throw new ApiError(
                    400,
                    "INVALID_SEARCH_PARAMETERS",
                    parsed.error.issues[0]?.message || "Invalid location or filter parameters.",
                    parsed.error.issues.map((issue) => ({
                        path: issue.path.join("."),
                        message: issue.message,
                    }))
                );
            }

            const result = await findNearbyPublicProviders(parsed.data);
            res.status(200).json({
                success: true,
                data: result,
                message: "Nearby service providers loaded.",
            });
        } catch (err) {
            next(err);
        }
    }
);

export { publicRouter };
