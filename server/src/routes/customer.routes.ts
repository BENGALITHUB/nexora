import express from "express";
import { categoryController } from "../modules/categories/category.controller.js";
import { customerController } from "../modules/customers/customer.controller.js";
import { locationController } from "../modules/locations/location.controller.js";
import { resolveLocationSchema } from "../modules/locations/location.validation.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import { memoryDocumentUpload } from "../middleware/upload.js";
import { memoryUpload, requestMediaUpload } from "../middleware/upload.js";
import {
    createServiceRequestSchema,
    cancelServiceRequestSchema,
    cancelBookingSchema,
    createManpowerRequirementSchema,
    createReviewSchema,
    createComplaintSchema,
    savedAddressSchemaValidation,
    sendMessageSchema,
    updateCustomerProfileSchema,
    updateCustomerSettingsSchema,
} from "../modules/customers/customer.validation.js";

export const customerRouter = express.Router();

// Publicly readable catalog & regions endpoints (service exploration)
customerRouter.get(
    "/categories",
    customerController.getCategories.bind(customerController)
);

customerRouter.get(
    "/categories/search",
    categoryController.searchCatalogue.bind(categoryController)
);

customerRouter.get(
    "/categories/:slug",
    categoryController.getCategoryDetail.bind(categoryController)
);

customerRouter.get(
    "/locations",
    customerController.getAvailableLocations.bind(customerController)
);

customerRouter.get(
    "/locations/search",
    locationController.searchLocations.bind(locationController)
);

customerRouter.get(
    "/locations/check-pincode",
    locationController.checkPinCode.bind(locationController)
);

customerRouter.post(
    "/locations/resolve",
    requireTrustedOrigin,
    validateBody(resolveLocationSchema),
    locationController.resolveLocation.bind(locationController)
);

customerRouter.get(
    "/professionals",
    customerController.getProfessionals.bind(customerController)
);

customerRouter.get(
    "/professionals/:providerId",
    customerController.getProfessionalDetail.bind(customerController)
);

// Authenticated customer endpoints
customerRouter.use(authenticate);

customerRouter.get(
    "/overview",
    authorize("customer", "admin"),
    customerController.getCustomerOverview.bind(customerController)
);

customerRouter.get(
    "/profile",
    authorize("customer", "admin"),
    customerController.getProfile.bind(customerController)
);

customerRouter.patch(
    "/profile",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(updateCustomerProfileSchema),
    customerController.updateProfile.bind(customerController)
);

customerRouter.put(
    "/profile",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(updateCustomerProfileSchema),
    customerController.updateProfile.bind(customerController)
);

customerRouter.post(
    "/profile/avatar",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    memoryUpload.single("avatar"),
    customerController.uploadAvatar.bind(customerController)
);

customerRouter.get(
    "/settings",
    authorize("customer", "admin"),
    customerController.getSettings.bind(customerController)
);

customerRouter.patch(
    "/settings",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(updateCustomerSettingsSchema),
    customerController.updateSettings.bind(customerController)
);

customerRouter.put(
    "/settings",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(updateCustomerSettingsSchema),
    customerController.updateSettings.bind(customerController)
);

customerRouter.post(
    "/providers/:providerId/check-serviceability",
    customerController.checkProviderServiceability.bind(customerController)
);

customerRouter.post(
    "/requests",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    requestMediaUpload.array("attachments", 3),
    validateBody(createServiceRequestSchema),
    customerController.createServiceRequest.bind(customerController)
);

customerRouter.get(
    "/requests",
    authorize("customer", "admin"),
    customerController.getServiceRequests.bind(customerController)
);

customerRouter.patch(
    "/requests/:offerId/cancel",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(cancelServiceRequestSchema),
    customerController.cancelServiceRequest.bind(customerController)
);

customerRouter.get(
    "/bookings",
    authorize("customer", "admin"),
    customerController.getBookings.bind(customerController)
);

customerRouter.get(
    "/bookings/:bookingId",
    authorize("customer", "admin"),
    customerController.getBookingById.bind(customerController)
);

customerRouter.put(
    "/bookings/:bookingId/confirm",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    customerController.confirmBookingCompletion.bind(customerController)
);

customerRouter.put(
    "/bookings/:bookingId/cancel",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(cancelBookingSchema),
    customerController.cancelBooking.bind(customerController)
);

customerRouter.post(
    "/manpower",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(createManpowerRequirementSchema),
    customerController.createManpowerRequirement.bind(customerController)
);

customerRouter.get(
    "/manpower",
    authorize("customer", "admin"),
    customerController.getManpowerRequirements.bind(customerController)
);

customerRouter.get(
    "/payments",
    authorize("customer", "admin"),
    customerController.getPayments.bind(customerController)
);

customerRouter.post(
    "/reviews",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(createReviewSchema),
    customerController.createReview.bind(customerController)
);

customerRouter.get(
    "/reviews",
    authorize("customer", "admin"),
    customerController.getReviews.bind(customerController)
);

customerRouter.get(
    "/conversations",
    authorize("customer", "admin"),
    customerController.getConversations.bind(customerController)
);

customerRouter.get(
    "/messages",
    authorize("customer", "admin"),
    customerController.getMessages.bind(customerController)
);

customerRouter.post(
    "/messages",
    requireTrustedOrigin,
    authorize("customer", "provider"),
    validateBody(sendMessageSchema),
    customerController.sendMessage.bind(customerController)
);

customerRouter.patch(
    "/messages/:conversationId/read",
    requireTrustedOrigin,
    authorize("customer", "provider"),
    customerController.markConversationRead.bind(customerController)
);

customerRouter.get(
    "/addresses",
    authorize("customer", "admin"),
    customerController.getSavedAddresses.bind(customerController)
);

customerRouter.post(
    "/addresses",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    validateBody(savedAddressSchemaValidation),
    customerController.saveAddress.bind(customerController)
);

customerRouter.patch(
    "/addresses/:addressId/default",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    customerController.setDefaultAddress.bind(customerController)
);

customerRouter.delete(
    "/addresses/:addressId",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    customerController.deleteAddress.bind(customerController)
);

customerRouter.get(
    "/notifications",
    authorize("customer", "admin"),
    customerController.getNotifications.bind(customerController)
);

customerRouter.put(
    "/notifications/read",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    customerController.markNotificationRead.bind(customerController)
);

customerRouter.put(
    "/notifications/:id/read",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    customerController.markNotificationRead.bind(customerController)
);

customerRouter.post(
    "/support",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    memoryDocumentUpload.array("attachments", 3),
    validateBody(createComplaintSchema),
    customerController.createSupportTicket.bind(customerController)
);

customerRouter.get(
    "/support",
    authorize("customer", "admin"),
    customerController.getSupportTickets.bind(customerController)
);

customerRouter.get(
    "/support/:ticketId/messages",
    authorize("customer", "admin"),
    customerController.getSupportTicketMessages.bind(customerController)
);

customerRouter.post(
    "/support/:ticketId/messages",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    memoryDocumentUpload.array("attachments", 3),
    customerController.sendSupportTicketMessage.bind(customerController)
);

export default customerRouter;
