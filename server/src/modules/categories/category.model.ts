import mongoose, { Schema, model, type Document, type Model } from "mongoose";

export interface ServiceItemRecord {
    id: string;
    name: string;
    slug: string;
    description: string;
    basePrice: number;
    estimatedDuration: string;
    active: boolean;
    keywords: string[];
}

export interface SubcategoryRecord {
    id: string;
    name: string;
    slug: string;
    description: string;
    active: boolean;
    services: ServiceItemRecord[];
}

export interface CategoryQuestionRecord {
    id: string;
    prompt: string;
    type: "select" | "text" | "boolean";
    options?: string[];
    required?: boolean;
    placeholder?: string;
}

export interface ServiceCategoryDocument extends Document {
    categoryId: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    active: boolean;
    displayOrder: number;
    subcategories: SubcategoryRecord[];
    questions: CategoryQuestionRecord[];
    createdAt: Date;
    updatedAt: Date;
}

const serviceItemSchema = new Schema<ServiceItemRecord>(
    {
        id: { type: String, required: true, index: true },
        name: { type: String, required: true, trim: true },
        slug: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        basePrice: { type: Number, required: true, min: 0 },
        estimatedDuration: { type: String, required: true, trim: true },
        active: { type: Boolean, default: true },
        keywords: [{ type: String, trim: true }],
    },
    { _id: false }
);

const subcategorySchema = new Schema<SubcategoryRecord>(
    {
        id: { type: String, required: true, index: true },
        name: { type: String, required: true, trim: true },
        slug: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        active: { type: Boolean, default: true },
        services: { type: [serviceItemSchema], default: [] },
    },
    { _id: false }
);

const categoryQuestionSchema = new Schema<CategoryQuestionRecord>(
    {
        id: { type: String, required: true },
        prompt: { type: String, required: true, trim: true },
        type: {
            type: String,
            enum: ["select", "text", "boolean"],
            required: true,
        },
        options: [{ type: String, trim: true }],
        required: { type: Boolean, default: false },
        placeholder: { type: String, trim: true },
    },
    { _id: false }
);

const serviceCategorySchema = new Schema<ServiceCategoryDocument>(
    {
        categoryId: { type: String, required: true, unique: true, index: true },
        name: { type: String, required: true, trim: true },
        slug: { type: String, required: true, unique: true, index: true },
        icon: { type: String, required: true, default: "Users" },
        description: { type: String, required: true, trim: true },
        startingPrice: { type: Number, required: true, min: 0 },
        active: { type: Boolean, default: true, index: true },
        displayOrder: { type: Number, default: 1, index: true },
        subcategories: { type: [subcategorySchema], default: [] },
        questions: { type: [categoryQuestionSchema], default: [] },
    },
    { timestamps: true }
);

export const ServiceCategoryModel =
    (mongoose.models.ServiceCatalogue as Model<ServiceCategoryDocument>) ||
    model<ServiceCategoryDocument>(
        "ServiceCatalogue",
        serviceCategorySchema,
        "servicecatalogues"
    );
