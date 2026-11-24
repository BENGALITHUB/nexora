import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import {
    createServiceRequestSchema,
    createManpowerRequirementSchema,
    createReviewSchema,
    createComplaintSchema,
    savedAddressSchemaValidation,
    sendMessageSchema,
} from "../modules/customers/customer.validation.js";

export const customerRouter = express.Router();

// Publicly readable endpoints (service exploration)
customerRouter.get(
    "/categories",
    customerController.getCategories.bind(customerController)
);

customerRouter.get(
    "/professionals",
    customerController.getProfessionals.bind(customerController)
);

// Authenticated customer endpoints
customerRouter.use(authenticate);

customerRouter.get(
    "/overview",
    authorize("customer", "admin"),
    customerController.getCustomerOverview.bind(customerController)
);

customerRouter.post(
    "/requests",
    authorize("customer", "admin"),
    validateBody(createServiceRequestSchema),
    customerController.createServiceRequest.bind(customerController)
);

customerRouter.get(
    "/requests",
    authorize("customer", "admin"),
    customerController.getServiceRequests.bind(customerController)
);

customerRouter.get(
    "/bookings",
    authorize("customer", "admin"),
    customerController.getBookings.bind(customerController)
);

customerRouter.put(
    "/bookings/:bookingId/confirm",
    authorize("customer", "admin"),
    customerController.confirmBookingCompletion.bind(customerController)
);

customerRouter.put(
    "/bookings/:bookingId/cancel",
    authorize("customer", "admin"),
    customerController.cancelBooking.bind(customerController)
);

customerRouter.post(
    "/manpower",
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
    "/messages",
    authorize("customer", "admin"),
    customerController.getMessages.bind(customerController)
);

customerRouter.post(
    "/messages",
    authorize("customer", "admin"),
    validateBody(sendMessageSchema),
    customerController.sendMessage.bind(customerController)
);

customerRouter.get(
    "/addresses",
    authorize("customer", "admin"),
    customerController.getSavedAddresses.bind(customerController)
);

customerRouter.post(
    "/addresses",
    authorize("customer", "admin"),
    validateBody(savedAddressSchemaValidation),
    customerController.saveAddress.bind(customerController)
);

customerRouter.delete(
    "/addresses/:addressId",
    authorize("customer", "admin"),
    customerController.deleteAddress.bind(customerController)
);

customerRouter.post(
    "/support",
    authorize("customer", "admin"),
    validateBody(createComplaintSchema),
    customerController.createSupportTicket.bind(customerController)
);

customerRouter.get(
    "/support",
    authorize("customer", "admin"),
    customerController.getSupportTickets.bind(customerController)
);

export default customerRouter;
