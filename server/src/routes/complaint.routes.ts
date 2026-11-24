import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import { createComplaintSchema } from "../modules/customers/customer.validation.js";

export const complaintRouter = express.Router();

complaintRouter.use(authenticate);

// POST /api/v1/complaints
complaintRouter.post(
    "/",
    authorize("customer", "admin"),
    validateBody(createComplaintSchema),
    customerController.createSupportTicket.bind(customerController)
);

// GET /api/v1/complaints
complaintRouter.get(
    "/",
    authorize("customer", "admin"),
    customerController.getSupportTickets.bind(customerController)
);

export default complaintRouter;
