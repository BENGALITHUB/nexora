import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import { sendMessageSchema } from "../modules/customers/customer.validation.js";

export const chatRouter = express.Router();

chatRouter.use(authenticate);

// GET /api/v1/chat/conversations
chatRouter.get(
    "/conversations",
    authorize("customer", "provider"),
    customerController.getConversations.bind(customerController)
);

// GET /api/v1/chat/messages
chatRouter.get(
    "/messages",
    authorize("customer", "provider"),
    customerController.getMessages.bind(customerController)
);

// POST /api/v1/chat/messages
chatRouter.post(
    "/messages",
    authorize("customer", "provider"),
    validateBody(sendMessageSchema),
    customerController.sendMessage.bind(customerController)
);

// PATCH /api/v1/chat/conversations/:conversationId/read
chatRouter.patch(
    "/conversations/:conversationId/read",
    authorize("customer", "provider"),
    customerController.markConversationRead.bind(customerController)
);

export default chatRouter;
