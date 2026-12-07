import express from "express";
import { providerController } from "../modules/providers/provider.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { memoryUpload, memoryDocumentUpload } from "../middleware/upload.js";
import { validateBody } from "../middleware/validate.js";
import {
    updateAvailabilitySchema,
    updateProfileSchema,
    submitKycSchema,
    adminUpdateKycSchema,
    respondRequestSchema,
    updateBookingStatusSchema,
    bookingDirectionsSchema,
    createSupportTicketSchema,
} from "../modules/providers/provider.validation.js";

export const providerRouter = express.Router();

// Protect all provider routes with authentication
providerRouter.use(authenticate);

// Provider Profile & Operational Setup
providerRouter.get(
    "/profile",
    authorize("provider", "admin"),
    providerController.getProfile.bind(providerController)
);

providerRouter.put(
    "/availability",
    requireTrustedOrigin,
    authorize("provider"),
    validateBody(updateAvailabilitySchema),
    providerController.updateAvailability.bind(providerController)
);

providerRouter.put(
    "/profile",
    requireTrustedOrigin,
    authorize("provider"),
    validateBody(updateProfileSchema),
    providerController.updateProfile.bind(providerController)
);

providerRouter.patch(
    "/profile",
    requireTrustedOrigin,
    authorize("provider"),
    validateBody(updateProfileSchema),
    providerController.updateProfile.bind(providerController)
);

providerRouter.post(
    "/profile/avatar",
    requireTrustedOrigin,
    authorize("provider"),
    memoryUpload.single("avatar"),
    providerController.uploadAvatar.bind(providerController)
);

// KYC Verification
providerRouter.post(
    "/kyc/submit",
    authorize("provider"),
    validateBody(submitKycSchema),
    providerController.submitKyc.bind(providerController)
);

// Admin KYC Review Transition (triggers Google SMTP Email Notification)
providerRouter.put(
    "/kyc/:providerId/status",
    authorize("admin"),
    validateBody(adminUpdateKycSchema),
    providerController.adminUpdateKycStatus.bind(providerController)
);

// Incoming Service Requests
providerRouter.get(
    "/requests",
    authorize("provider"),
    providerController.getIncomingRequests.bind(providerController)
);

providerRouter.post(
    "/requests/:offerId/respond",
    authorize("provider"),
    validateBody(respondRequestSchema),
    providerController.respondToRequest.bind(providerController)
);

// Schedule (Daily / Weekly dynamic intervals)
providerRouter.get(
    "/schedule",
    authorize("provider"),
    providerController.getSchedule.bind(providerController)
);

// Bookings & Lifecycle
providerRouter.get(
    "/bookings",
    authorize("provider"),
    providerController.getBookings.bind(providerController)
);

providerRouter.put(
    "/bookings/:bookingId/status",
    authorize("provider"),
    validateBody(updateBookingStatusSchema),
    providerController.updateBookingStatus.bind(providerController)
);

providerRouter.get(
    "/bookings/:bookingId/location",
    authorize("provider"),
    providerController.getBookingLocation.bind(providerController)
);

providerRouter.post(
    "/bookings/:bookingId/directions",
    authorize("provider"),
    validateBody(bookingDirectionsSchema),
    providerController.getBookingDirections.bind(providerController)
);

// Financials & Settlements
providerRouter.get(
    "/earnings",
    authorize("provider"),
    providerController.getEarnings.bind(providerController)
);

// In-App Notifications
providerRouter.get(
    "/notifications",
    authorize("provider"),
    providerController.getNotifications.bind(providerController)
);

providerRouter.put(
    "/notifications/:id/read",
    authorize("provider"),
    providerController.markNotificationRead.bind(providerController)
);

providerRouter.put(
    "/notifications/read-all",
    authorize("provider"),
    providerController.markNotificationRead.bind(providerController)
);

// Grievance & Support Tickets
providerRouter.post(
    "/support",
    requireTrustedOrigin,
    authorize("provider"),
    memoryDocumentUpload.array("attachments", 3),
    validateBody(createSupportTicketSchema),
    providerController.createSupportTicket.bind(providerController)
);

providerRouter.get(
    "/support",
    authorize("provider"),
    providerController.getSupportTickets.bind(providerController)
);

providerRouter.get(
    "/support/:ticketId/messages",
    authorize("provider"),
    providerController.getSupportTicketMessages.bind(providerController)
);

providerRouter.post(
    "/support/:ticketId/messages",
    requireTrustedOrigin,
    authorize("provider"),
    memoryDocumentUpload.array("attachments", 3),
    providerController.sendSupportTicketMessage.bind(providerController)
);

export default providerRouter;
