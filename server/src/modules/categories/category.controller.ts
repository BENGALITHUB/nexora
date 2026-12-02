import type { NextFunction, Request, Response } from "express";
import { categoryService } from "./category.service.js";

export class CategoryController {
    async listCategories(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const q =
                typeof req.query?.q === "string" ? req.query.q : undefined;
            const data = await categoryService.getActiveCatalogue(q);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async searchCatalogue(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const q =
                typeof req.query?.q === "string" ? req.query.q : undefined;
            const data = await categoryService.searchCatalogue(q);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getCategoryDetail(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const slug = String((req.params as Record<string, string>).slug || "");
            const data = await categoryService.getCategoryBySlugOrId(slug);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }
}

export const categoryController = new CategoryController();
