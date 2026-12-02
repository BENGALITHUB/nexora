import express from "express";
import { categoryController } from "../modules/categories/category.controller.js";

export const categoryRouter = express.Router();

// GET /api/v1/categories
categoryRouter.get("/", categoryController.listCategories.bind(categoryController));

// GET /api/v1/categories/search?q=...
categoryRouter.get(
    "/search",
    categoryController.searchCatalogue.bind(categoryController)
);

// GET /api/v1/categories/:slug
categoryRouter.get(
    "/:slug",
    categoryController.getCategoryDetail.bind(categoryController)
);

export default categoryRouter;
