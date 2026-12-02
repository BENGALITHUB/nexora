import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";

export const matchingRouter = express.Router();

// GET /api/v1/matching/professionals
matchingRouter.get(
    "/professionals",
    customerController.getProfessionals.bind(customerController)
);

// GET /api/v1/matching/professionals/:providerId
matchingRouter.get(
    "/professionals/:providerId",
    customerController.getProfessionalDetail.bind(customerController)
);

export default matchingRouter;
