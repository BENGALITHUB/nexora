import express from "express";
import { customerController } from "../modules/customers/customer.controller.js";

export const categoryRouter = express.Router();

// GET /api/v1/categories
categoryRouter.get("/", customerController.getCategories.bind(customerController));

export default categoryRouter;
