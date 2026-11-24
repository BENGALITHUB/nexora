import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import { createManpowerRequirementSchema } from "../modules/customers/customer.validation.js";

export const manpowerRouter = express.Router();

manpowerRouter.use(authenticate);

// POST /api/v1/manpower
manpowerRouter.post(
    "/",
    authorize("customer", "admin"),
    validateBody(createManpowerRequirementSchema),
    customerController.createManpowerRequirement.bind(customerController)
);

// GET /api/v1/manpower
manpowerRouter.get(
    "/",
    authorize("customer", "admin"),
    customerController.getManpowerRequirements.bind(customerController)
);

export default manpowerRouter;
