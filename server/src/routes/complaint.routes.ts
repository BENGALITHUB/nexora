import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { memoryDocumentUpload } from "../middleware/upload.js";
import { validateBody } from "../middleware/validate.js";
import { createComplaintSchema } from "../modules/customers/customer.validation.js";

export const complaintRouter = express.Router();

complaintRouter.use(authenticate);

// POST /api/v1/complaints
complaintRouter.post(
    "/",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    memoryDocumentUpload.array("attachments", 3),
    validateBody(createComplaintSchema),
    customerController.createSupportTicket.bind(customerController)
);

// GET /api/v1/complaints
complaintRouter.get(
    "/",
    authorize("customer", "admin"),
    customerController.getSupportTickets.bind(customerController)
);

complaintRouter.get(
    "/:ticketId/messages",
    authorize("customer", "admin"),
    customerController.getSupportTicketMessages.bind(customerController)
);

complaintRouter.post(
    "/:ticketId/messages",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    memoryDocumentUpload.array("attachments", 3),
    customerController.sendSupportTicketMessage.bind(customerController)
);

export default complaintRouter;
