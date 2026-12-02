import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import { cancelBookingSchema } from "../modules/customers/customer.validation.js";

export const bookingRouter = express.Router();

bookingRouter.use(authenticate);

// GET /api/v1/bookings
bookingRouter.get(
    "/",
    authorize("customer", "admin"),
    customerController.getBookings.bind(customerController)
);

// GET /api/v1/bookings/:bookingId
bookingRouter.get(
    "/:bookingId",
    authorize("customer", "admin"),
    customerController.getBookingById.bind(customerController)
);

// PUT /api/v1/bookings/:bookingId/confirm
bookingRouter.put(
    "/:bookingId/confirm",
    authorize("customer", "admin"),
    customerController.confirmBookingCompletion.bind(customerController)
);

// PUT /api/v1/bookings/:bookingId/cancel
bookingRouter.put(
    "/:bookingId/cancel",
    authorize("customer", "admin"),
    validateBody(cancelBookingSchema),
    customerController.cancelBooking.bind(customerController)
);

export default bookingRouter;
