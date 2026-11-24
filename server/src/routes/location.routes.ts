import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import { savedAddressSchemaValidation } from "../modules/customers/customer.validation.js";

export const locationRouter = express.Router();

locationRouter.use(authenticate);

// GET /api/v1/locations/addresses
locationRouter.get(
    "/addresses",
    authorize("customer", "admin"),
    customerController.getSavedAddresses.bind(customerController)
);

// POST /api/v1/locations/addresses
locationRouter.post(
    "/addresses",
    authorize("customer", "admin"),
    validateBody(savedAddressSchemaValidation),
    customerController.saveAddress.bind(customerController)
);

// DELETE /api/v1/locations/addresses/:addressId
locationRouter.delete(
    "/addresses/:addressId",
    authorize("customer", "admin"),
    customerController.deleteAddress.bind(customerController)
);

export default locationRouter;
