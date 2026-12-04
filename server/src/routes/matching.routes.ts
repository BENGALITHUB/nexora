import express from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { customerController } from "../modules/customers/customer.controller.js";
import { matchingController } from "../modules/matching/matching.controller.js";

export const matchingRouter = express.Router();

// Public / Customer-facing professional discovery
// GET /api/v1/matching/professionals
matchingRouter.get(
    "/professionals",
    customerController.getProfessionals.bind(customerController)
);

// GET /api/v1/matching/professionals/:providerId
matchingRouter.get(
    "/professionals/:providerId",
    customerController.getProfessionalDetail.bind(customerController)
);

// Admin Provider Matching Engine routes
matchingRouter.get(
    "/overview",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.getOverview.bind(matchingController))
);

matchingRouter.get(
    "/settings",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.getSettings.bind(matchingController))
);

matchingRouter.patch(
    "/settings",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.updateSettings.bind(matchingController))
);

matchingRouter.post(
    "/scan-proximity",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.scanProximity.bind(matchingController))
);

matchingRouter.post(
    "/dispatch/:offerId/start",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.startDispatch.bind(matchingController))
);

matchingRouter.post(
    "/dispatch/:offerId/pause",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.pauseDispatch.bind(matchingController))
);

matchingRouter.post(
    "/dispatch/:offerId/cancel",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.cancelDispatch.bind(matchingController))
);

matchingRouter.get(
    "/dispatch/:offerId/providers",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.searchEligibleProviders.bind(matchingController))
);

matchingRouter.post(
    "/dispatch/:offerId/manual-offer",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.manualOfferOrAssign.bind(matchingController))
);

matchingRouter.post(
    "/engine/tick",
    authenticate,
    authorize("admin"),
    asyncHandler(matchingController.triggerEngineTick.bind(matchingController))
);

export default matchingRouter;
