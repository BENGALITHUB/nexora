import express from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import {
    ongoingEnquiryController,
    updateOngoingEngagementStatusSchema,
} from "../modules/ongoingEnquiries/index.js";

export const ongoingEngagementRouter = express.Router();

ongoingEngagementRouter.use(authenticate);

ongoingEngagementRouter.get(
    "/customer",
    authorize("customer"),
    ongoingEnquiryController.listCustomerEngagements.bind(ongoingEnquiryController)
);

ongoingEngagementRouter.get(
    "/provider",
    authorize("provider"),
    ongoingEnquiryController.listProviderEngagements.bind(ongoingEnquiryController)
);

ongoingEngagementRouter.patch(
    "/:engagementId/status",
    requireTrustedOrigin,
    authorize("customer", "provider"),
    validateBody(updateOngoingEngagementStatusSchema),
    ongoingEnquiryController.updateEngagementStatus.bind(ongoingEnquiryController)
);

export default ongoingEngagementRouter;
