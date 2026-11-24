import { Schema, model, type Document } from "mongoose";

export interface IMedia {
    assetId: string;
    publicId: string;
    secureUrl: string;
    resourceType: "image" | "raw" | "video" | "auto";
    format?: string;
    width?: number;
    height?: number;
    bytes: number;
    checksum?: string;
    originalName?: string;
    usage?: string;
    folder: string;
    deliveryType: "upload" | "authenticated" | "private";
    isPublic: boolean;
    relatedEntityId?: Schema.Types.ObjectId;
    relatedEntityType?: string;
    uploadedBy?: Schema.Types.ObjectId;
    tags?: string[];
    metadata?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
}

export type MediaDocument = Document & IMedia;

const mediaSchema = new Schema<MediaDocument>(
    {
        assetId: {
            type: String,
            required: true,
            index: true,
        },
        publicId: {
            type: String,
            required: true,
            unique: true,
            index: true,
            trim: true,
        },
        secureUrl: {
            type: String,
            required: true,
            trim: true,
        },
        resourceType: {
            type: String,
            enum: ["image", "raw", "video", "auto"],
            default: "image",
            required: true,
        },
        format: {
            type: String,
            lowercase: true,
            trim: true,
        },
        width: {
            type: Number,
        },
        height: {
            type: Number,
        },
        bytes: {
            type: Number,
            required: true,
            min: 0,
        },
        checksum: {
            type: String,
            index: true,
            trim: true,
        },
        originalName: {
            type: String,
            trim: true,
        },
        usage: {
            type: String,
            index: true,
            trim: true,
        },
        folder: {
            type: String,
            required: true,
            index: true,
            trim: true,
        },
        deliveryType: {
            type: String,
            enum: ["upload", "authenticated", "private"],
            default: "upload",
            required: true,
        },
        isPublic: {
            type: Boolean,
            default: true,
            index: true,
        },
        relatedEntityId: {
            type: Schema.Types.ObjectId,
            index: true,
        },
        relatedEntityType: {
            type: String,
            trim: true,
        },
        uploadedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            index: true,
        },
        tags: {
            type: [String],
            default: [],
        },
        metadata: {
            type: Schema.Types.Mixed,
            default: {},
        },
    },
    {
        timestamps: true,
    }
);

mediaSchema.index({ usage: 1, isPublic: 1 });
mediaSchema.index({ relatedEntityId: 1, relatedEntityType: 1 });
mediaSchema.index({ checksum: 1, folder: 1 });

export const MediaModel = model<MediaDocument>("Media", mediaSchema);
