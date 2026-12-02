import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { locationController } from "../modules/locations/location.controller.js";
import { resolveLocationSchema } from "../modules/locations/location.validation.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import { savedAddressSchemaValidation } from "../modules/customers/customer.validation.js";

export const locationRouter = express.Router();

// GET /api/v1/locations/regions (publicly readable active service districts & pin codes)
locationRouter.get(
    "/regions",
    locationController.listRegions.bind(locationController)
);

// GET /api/v1/locations/search?q=...
locationRouter.get(
    "/search",
    locationController.searchLocations.bind(locationController)
);

// GET /api/v1/locations/check-pincode?pinCode=...
locationRouter.get(
    "/check-pincode",
    locationController.checkPinCode.bind(locationController)
);

// POST /api/v1/locations/resolve (gps | search | pin | map | manual)
locationRouter.post(
    "/resolve",
    requireTrustedOrigin,
    validateBody(resolveLocationSchema),
    locationController.resolveLocation.bind(locationController)
);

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
