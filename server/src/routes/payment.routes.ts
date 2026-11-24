import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

export const paymentRouter = express.Router();

paymentRouter.use(authenticate);

// GET /api/v1/payments
paymentRouter.get(
    "/",
    authorize("customer", "admin"),
    customerController.getPayments.bind(customerController)
);

export default paymentRouter;
