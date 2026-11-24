import express from "express";
import { providerController } from "../modules/providers/provider.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

export const notificationRouter = express.Router();

notificationRouter.use(authenticate);

// GET /api/v1/notifications
notificationRouter.get(
    "/",
    authorize("provider", "customer", "admin"),
    providerController.getNotifications.bind(providerController)
);

// PUT /api/v1/notifications/:id/read
notificationRouter.put(
    "/:id/read",
    authorize("provider", "customer", "admin"),
    providerController.markNotificationRead.bind(providerController)
);

export default notificationRouter;
