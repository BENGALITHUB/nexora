import crypto from "node:crypto";
import fs from "node:fs/promises";
import {
    uploadToCloudinary,
    deleteFromCloudinary,
    type CloudinaryFileResult,
    type CloudinaryFolder,
    CLOUDINARY_FOLDERS,
} from "../../utils/cloudinary.js";
import { MediaModel, type MediaDocument } from "./media.model.js";
import { ApiError } from "../../utils/apiError.js";

export interface UploadMediaParams {
    file: Express.Multer.File | Buffer | string;
    folder?: CloudinaryFolder;
    usage?: string;
    originalName?: string;
    deliveryType?: "upload" | "authenticated" | "private";
    isPublic?: boolean;
    relatedEntityId?: any;
    relatedEntityType?: string;
    uploadedBy?: any;
    tags?: string[];
    metadata?: Record<string, unknown>;
    checkDuplicateChecksum?: boolean;
}

/**
 * Computes a SHA-256 hex checksum for a given file buffer, TypedArray, ArrayBuffer, or local file path.
 */
export async function computeChecksum(
    input: Buffer | string | Uint8Array | ArrayBuffer | any
): Promise<string> {
    if (Buffer.isBuffer(input) || input instanceof Uint8Array || ArrayBuffer.isView(input)) {
        const view = input as ArrayBufferView;
        return crypto
            .createHash("sha256")
            .update(Buffer.from(view.buffer, view.byteOffset, view.byteLength))
            .digest("hex");
    }
    if (input instanceof ArrayBuffer) {
        return crypto.createHash("sha256").update(Buffer.from(input)).digest("hex");
    }
    if (typeof input === "string") {
        const buffer = await fs.readFile(input);
        return crypto.createHash("sha256").update(buffer).digest("hex");
    }
    throw new Error("Invalid input provided for checksum computation.");
}

/**
 * Uploads a file to Cloudinary and persists its metadata to MongoDB.
 * Implements strict compensation: if MongoDB persistence fails after Cloudinary upload,
 * the orphaned Cloudinary asset is automatically destroyed to maintain consistency.
 */
export async function uploadAndPersistMedia(
    params: UploadMediaParams
): Promise<MediaDocument> {
    const {
        file,
        folder = CLOUDINARY_FOLDERS.GENERAL,
        usage,
        originalName: customOriginalName,
        deliveryType = "upload",
        isPublic = true,
        relatedEntityId,
        relatedEntityType,
        uploadedBy,
        tags = [],
        metadata = {},
        checkDuplicateChecksum = true,
    } = params;

    let originalName = customOriginalName;
    let checksum: string | undefined;

    // 1. Extract metadata and compute checksum if buffer or path is available
    if (typeof file === "object" && file !== null && "buffer" in file && !Buffer.isBuffer(file) && !(file instanceof Uint8Array) && !(file instanceof ArrayBuffer)) {
        checksum = await computeChecksum((file as any).buffer);
        originalName = originalName || (file as Express.Multer.File).originalname;
    } else if (Buffer.isBuffer(file) || file instanceof Uint8Array || ArrayBuffer.isView(file) || file instanceof ArrayBuffer) {
        checksum = await computeChecksum(file);
    } else if (typeof file === "string" && !file.startsWith("http") && !file.startsWith("data:")) {
        try {
            checksum = await computeChecksum(file);
        } catch {
            // Path might be remote or temporary
        }
    }

    // 2. Check for duplicate media if checksum exists and duplicate check is enabled
    if (checkDuplicateChecksum && checksum) {
        const query: Record<string, unknown> = { checksum };
        if (usage) query.usage = usage;
        if (folder) query.folder = folder;

        const existing = await MediaModel.findOne(query);
        if (existing) {
            return existing;
        }
    }

    // 3. Upload to Cloudinary
    let uploadResult: CloudinaryFileResult;
    try {
        uploadResult = await uploadToCloudinary(file, {
            folder,
            deliveryType,
            tags,
        });
    } catch (uploadError) {
        const message =
            uploadError instanceof Error
                ? uploadError.message
                : "Failed to upload image to cloud storage.";
        throw new ApiError(502, "CLOUDINARY_UPLOAD_FAILED", `Cloudinary upload failed: ${message}`);
    }

    // 4. Persist to MongoDB with compensating rollback on failure
    try {
        const media = await MediaModel.create({
            assetId: uploadResult.assetId || uploadResult.publicId,
            publicId: uploadResult.publicId,
            secureUrl: uploadResult.secureUrl,
            resourceType: (uploadResult.resourceType as any) || "image",
            format: uploadResult.format,
            width: uploadResult.width,
            height: uploadResult.height,
            bytes: uploadResult.bytes,
            checksum,
            originalName,
            usage,
            folder,
            deliveryType,
            isPublic,
            relatedEntityId,
            relatedEntityType,
            uploadedBy,
            tags,
            metadata,
        });

        return media;
    } catch (mongoError) {
        // Compensating action: Delete the newly created Cloudinary asset to avoid orphaned files
        try {
            console.error(
                `⚠️ [Media Compensation] MongoDB persistence failed. Compensating by destroying orphaned Cloudinary asset: ${uploadResult.publicId}`
            );
            await deleteFromCloudinary(
                uploadResult.publicId,
                uploadResult.resourceType as any
            );
        } catch (compensationError) {
            console.error(
                `🚨 [Media Compensation Error] Failed to delete orphaned Cloudinary asset (${uploadResult.publicId}):`,
                compensationError
            );
        }

        const message =
            mongoError instanceof Error
                ? mongoError.message
                : "Failed to record media in database.";
        throw new ApiError(500, "MEDIA_METADATA_STORAGE_FAILED", `Media metadata storage failed: ${message}`);
    }
}

/**
 * Replaces an existing media document with a new upload.
 * Deletes the old Cloudinary asset only after the new asset is confirmed in MongoDB.
 */
export async function replaceMedia(
    existingMediaId: string,
    newFile: Express.Multer.File | Buffer | string,
    params: Omit<UploadMediaParams, "file"> = {}
): Promise<MediaDocument> {
    const existing = await MediaModel.findById(existingMediaId);
    if (!existing) {
        throw new ApiError(404, "MEDIA_NOT_FOUND", "Existing media not found to replace.");
    }

    const oldPublicId = existing.publicId;
    const oldResourceType = existing.resourceType;

    // Upload new media with same folder/usage defaults unless overridden
    const newMedia = await uploadAndPersistMedia({
        file: newFile,
        folder: params.folder || (existing.folder as CloudinaryFolder),
        usage: params.usage || existing.usage,
        isPublic: params.isPublic !== undefined ? params.isPublic : existing.isPublic,
        deliveryType: params.deliveryType || existing.deliveryType,
        relatedEntityId: params.relatedEntityId || existing.relatedEntityId,
        relatedEntityType: params.relatedEntityType || existing.relatedEntityType,
        uploadedBy: params.uploadedBy || existing.uploadedBy,
        tags: params.tags || existing.tags,
        metadata: params.metadata || existing.metadata,
        checkDuplicateChecksum: false,
    });

    // Verify if old publicId is referenced by other active media records before deleting
    const countWithOldPublicId = await MediaModel.countDocuments({
        publicId: oldPublicId,
        _id: { $ne: existing._id },
    });

    if (countWithOldPublicId === 0 && oldPublicId !== newMedia.publicId) {
        try {
            await deleteFromCloudinary(oldPublicId, oldResourceType as any);
        } catch (error) {
            console.warn(
                `⚠️ Could not delete old Cloudinary asset during replacement (${oldPublicId}):`,
                error
            );
        }
    }

    // Remove or archive the replaced record
    await MediaModel.findByIdAndDelete(existing._id);

    return newMedia;
}

/**
 * Safely deletes a media item from MongoDB and Cloudinary.
 */
export async function deleteMedia(mediaId: string): Promise<boolean> {
    const media = await MediaModel.findById(mediaId);
    if (!media) {
        return false;
    }

    const { publicId, resourceType } = media;

    // Delete record from MongoDB
    await MediaModel.findByIdAndDelete(mediaId);

    // If no other records share this publicId, remove from Cloudinary
    const referencesRemaining = await MediaModel.countDocuments({ publicId });
    if (referencesRemaining === 0) {
        try {
            await deleteFromCloudinary(publicId, resourceType as any);
        } catch (error) {
            console.warn(
                `⚠️ Could not delete asset from Cloudinary (${publicId}):`,
                error
            );
        }
    }

    return true;
}

/**
 * Retrieves public media manifest as a map of usage -> { secureUrl, publicId, width, height }
 */
export async function getPublicMediaManifest(): Promise<
    Record<
        string,
        {
            secureUrl: string;
            publicId: string;
            width?: number;
            height?: number;
            format?: string;
        }
    >
> {
    const publicMedia = await MediaModel.find({ isPublic: true })
        .select("usage publicId secureUrl width height format")
        .lean();

    const manifest: Record<
        string,
        {
            secureUrl: string;
            publicId: string;
            width?: number;
            height?: number;
            format?: string;
        }
    > = {};

    for (const item of publicMedia) {
        if (item.usage) {
            manifest[item.usage] = {
                secureUrl: item.secureUrl,
                publicId: item.publicId,
                width: item.width,
                height: item.height,
                format: item.format,
            };
        }
    }

    return manifest;
}

