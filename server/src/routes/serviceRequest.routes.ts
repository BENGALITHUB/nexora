import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import { createServiceRequestSchema } from "../modules/customers/customer.validation.js";

export const serviceRequestRouter = express.Router();

serviceRequestRouter.use(authenticate);

// POST /api/v1/service-requests
serviceRequestRouter.post(
    "/",
    authorize("customer", "admin"),
    validateBody(createServiceRequestSchema),
    customerController.createServiceRequest.bind(customerController)
);

// GET /api/v1/service-requests
serviceRequestRouter.get(
    "/",
    authorize("customer", "admin"),
    customerController.getServiceRequests.bind(customerController)
);

export default serviceRequestRouter;
