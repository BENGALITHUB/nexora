import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { requestMediaUpload } from "../middleware/upload.js";
import { validateBody } from "../middleware/validate.js";
import {
    cancelServiceRequestSchema,
    createServiceRequestSchema,
} from "../modules/customers/customer.validation.js";

export const serviceRequestRouter = express.Router();

serviceRequestRouter.use(authenticate);

// POST /api/v1/service-requests
serviceRequestRouter.post(
    "/",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    requestMediaUpload.array("attachments", 3),
    validateBody(createServiceRequestSchema),
    customerController.createServiceRequest.bind(customerController)
);

// GET /api/v1/service-requests
serviceRequestRouter.get(
    "/",
    authorize("customer", "admin"),
    customerController.getServiceRequests.bind(customerController)
);

// PATCH /api/v1/service-requests/:offerId/cancel
serviceRequestRouter.patch(
    "/:offerId/cancel",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(cancelServiceRequestSchema),
    customerController.cancelServiceRequest.bind(customerController)
);

export default serviceRequestRouter;
