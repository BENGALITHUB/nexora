import { Schema, model, type Document } from "mongoose";
import { CUSTOMER_SERVICE_CATEGORIES } from "../customers/customer.constants.js";

export interface ServiceCategory {
    categoryId: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    subcategories: string[];
    active: boolean;
    order: number;
}

export interface ServiceCategoryDocument extends ServiceCategory, Document {
    createdAt: Date;
    updatedAt: Date;
}

const serviceCategorySchema = new Schema<ServiceCategoryDocument>(
    {
        categoryId: { type: String, required: true, unique: true, index: true },
        name: { type: String, required: true, trim: true, maxlength: 80 },
        slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
        icon: { type: String, default: "Zap" },
        description: { type: String, required: true, trim: true, maxlength: 500 },
        startingPrice: { type: Number, required: true, min: 0 },
        subcategories: { type: [String], default: [] },
        active: { type: Boolean, default: true },
        order: { type: Number, default: 0 },
    },
    { timestamps: true }
);

export const ServiceCategoryModel = model<ServiceCategoryDocument>(
    "AdminServiceCategory",
    serviceCategorySchema
);

/**
 * Seeds the default service categories once if the collection is empty.
 */
export async function ensureSeededCategories(): Promise<void> {
    const count = await ServiceCategoryModel.countDocuments();
    if (count > 0) return;

    const docs = CUSTOMER_SERVICE_CATEGORIES.map((cat, index) => ({
        categoryId: cat.id,
        name: cat.name,
        slug: cat.slug,
        icon: cat.icon,
        description: cat.description,
        startingPrice: cat.startingPrice,
        subcategories: [...cat.subcategories],
        active: true,
        order: index + 1,
    }));

    await ServiceCategoryModel.insertMany(docs, { ordered: false }).catch(() => {
        // Ignore duplicate key races on concurrent startup requests
    });
}
