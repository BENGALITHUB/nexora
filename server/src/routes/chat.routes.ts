import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import { sendMessageSchema } from "../modules/customers/customer.validation.js";

export const chatRouter = express.Router();

chatRouter.use(authenticate);

// GET /api/v1/chat/messages
chatRouter.get(
    "/messages",
    authorize("customer", "admin"),
    customerController.getMessages.bind(customerController)
);

// POST /api/v1/chat/messages
chatRouter.post(
    "/messages",
    authorize("customer", "admin"),
    validateBody(sendMessageSchema),
    customerController.sendMessage.bind(customerController)
);

export default chatRouter;
