import {
    v2 as cloudinary,
    type UploadApiResponse,
    type UploadApiErrorResponse,
} from "cloudinary";
import { Readable } from "node:stream";
import fs from "node:fs/promises";
import multer, { type FileFilterCallback } from "multer";
import type { Request } from "express";
import { env } from "../config/environment.js";

/* -------------------------------------------------------------------------- */
/*                           CLOUDINARY CONFIGURATION                         */
/* -------------------------------------------------------------------------- */

export const isCloudinaryConfigured = Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
    cloudinary.config({
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
        secure: true,
    });
} else {
    console.warn(
        "⚠️ [Cloudinary] Credentials are not configured. Cloudinary operations will fail until CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set in server/.env"
    );
}

/**
 * Asserts that Cloudinary credentials are set before attempting API operations.
 */
function ensureConfigured(): void {
    if (!isCloudinaryConfigured) {
        throw new Error(
            "Cloudinary is not configured. Please define CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in your server/.env"
        );
    }
}

/* -------------------------------------------------------------------------- */
/*                           CONSTANTS & FOLDER SCHEMAS                       */
/* -------------------------------------------------------------------------- */

const BASE_FOLDER = env.CLOUDINARY_FOLDER || "nexora";

export const CLOUDINARY_FOLDERS = {
    AVATARS: `${BASE_FOLDER}/avatars`,
    PROFILES: `${BASE_FOLDER}/profiles`,
    CUSTOMERS: `${BASE_FOLDER}/customers`,
    PROVIDERS: `${BASE_FOLDER}/providers`,
    KYC_DOCUMENTS: `${BASE_FOLDER}/kyc`,
    SERVICES: `${BASE_FOLDER}/services`,
    CATEGORIES: `${BASE_FOLDER}/categories`,
    BRANDING: `${BASE_FOLDER}/branding`,
    LANDING: `${BASE_FOLDER}/landing`,
    CHAT: `${BASE_FOLDER}/chat`,
    REVIEWS: `${BASE_FOLDER}/reviews`,
    REQUESTS: `${BASE_FOLDER}/requests`,
    GENERAL: `${BASE_FOLDER}/general`,
} as const;

export type CloudinaryFolder =
    (typeof CLOUDINARY_FOLDERS)[keyof typeof CLOUDINARY_FOLDERS] | string;

/* -------------------------------------------------------------------------- */
/*                              INTERFACES & TYPES                            */
/* -------------------------------------------------------------------------- */

export interface CloudinaryUploadOptions {
    folder?: CloudinaryFolder;
    publicId?: string;
    resourceType?: "image" | "raw" | "video" | "auto";
    tags?: string[];
    overwrite?: boolean;
    transformation?: Record<string, any> | Record<string, any>[];
    allowedFormats?: string[];
    deliveryType?: "upload" | "authenticated" | "private";
}

export interface CloudinaryFileResult {
    assetId: string;
    publicId: string;
    url: string;
    secureUrl: string;
    format: string;
    resourceType: string;
    bytes: number;
    width?: number;
    height?: number;
    createdAt: string;
}

/* -------------------------------------------------------------------------- */
/*                             CORE UPLOAD UTILS                              */
/* -------------------------------------------------------------------------- */

/**
 * Formats a raw Cloudinary upload response into a normalized file result.
 */
function formatUploadResponse(result: UploadApiResponse): CloudinaryFileResult {
    return {
        assetId: result.asset_id || result.public_id,
        publicId: result.public_id,
        url: result.url,
        secureUrl: result.secure_url,
        format: result.format,
        resourceType: result.resource_type,
        bytes: result.bytes,
        width: result.width,
        height: result.height,
        createdAt: result.created_at,
    };
}

/**
 * Uploads an in-memory file buffer directly to Cloudinary using a Node.js stream.
 * Ideal for Express / Multer memoryStorage uploads.
 */
export async function uploadBufferToCloudinary(
    buffer: Buffer,
    options: CloudinaryUploadOptions = {}
): Promise<CloudinaryFileResult> {
    ensureConfigured();

    const folder = options.folder || CLOUDINARY_FOLDERS.GENERAL;
    const resourceType = options.resourceType || "auto";

    return new Promise<CloudinaryFileResult>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder,
                public_id: options.publicId,
                resource_type: resourceType,
                overwrite: options.overwrite ?? true,
                tags: options.tags,
                transformation: options.transformation,
                allowed_formats: options.allowedFormats,
                type: options.deliveryType,
            },
            (error?: UploadApiErrorResponse, result?: UploadApiResponse) => {
                if (error || !result) {
                    return reject(
                        new Error(
                            `Cloudinary buffer upload failed: ${error?.message || "Unknown error"}`
                        )
                    );
                }
                resolve(formatUploadResponse(result));
            }
        );

        // Stream the buffer through the Cloudinary upload stream
        Readable.from(buffer).pipe(uploadStream);
    });
}

/**
 * Uploads a file from local disk to Cloudinary and optionally removes the local temporary file.
 */
export async function uploadFilePathToCloudinary(
    filePath: string,
    options: CloudinaryUploadOptions = {},
    autoDeleteLocal = true
): Promise<CloudinaryFileResult> {
    ensureConfigured();

    const folder = options.folder || CLOUDINARY_FOLDERS.GENERAL;
    const resourceType = options.resourceType || "auto";

    try {
        const result = await cloudinary.uploader.upload(filePath, {
            folder,
            public_id: options.publicId,
            resource_type: resourceType,
            overwrite: options.overwrite ?? true,
            tags: options.tags,
            transformation: options.transformation,
            allowed_formats: options.allowedFormats,
            type: options.deliveryType,
        });

        return formatUploadResponse(result);
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Unknown error";
        throw new Error(
            `Cloudinary file upload failed (${filePath}): ${message}`
        );
    } finally {
        if (autoDeleteLocal) {
            try {
                await fs.unlink(filePath);
            } catch {
                // Silently ignore if file was already removed or didn't exist
            }
        }
    }
}

/**
 * Unified smart upload utility.
 * Accepts:
 *  - A Multer file object (from memoryStorage `file.buffer` or diskStorage `file.path`)
 *  - A raw Buffer
 *  - A file path string, base64 data URI, or remote HTTP URL
 */
export async function uploadToCloudinary(
    file: Express.Multer.File | Buffer | string,
    options: CloudinaryUploadOptions = {}
): Promise<CloudinaryFileResult> {
    // 1. Multer file
    if (typeof file === "object" && "fieldname" in file) {
        const multerFile = file as Express.Multer.File;
        if (multerFile.buffer) {
            return uploadBufferToCloudinary(multerFile.buffer, options);
        }
        if (multerFile.path) {
            return uploadFilePathToCloudinary(multerFile.path, options, true);
        }
        throw new Error(
            "Provided Multer file contains neither a buffer nor a disk path."
        );
    }

    // 2. Raw Buffer
    if (Buffer.isBuffer(file)) {
        return uploadBufferToCloudinary(file, options);
    }

    // 3. String (Local path, Base64 data URI, or Remote URL)
    if (typeof file === "string") {
        return uploadFilePathToCloudinary(file, options, false);
    }

    throw new Error("Unsupported file input type for uploadToCloudinary.");
}

/**
 * Uploads multiple files in parallel.
 */
export async function uploadMultipleToCloudinary(
    files: (Express.Multer.File | Buffer | string)[],
    options: CloudinaryUploadOptions = {}
): Promise<CloudinaryFileResult[]> {
    return Promise.all(files.map((file) => uploadToCloudinary(file, options)));
}

/* -------------------------------------------------------------------------- */
/*                            DELETE & MANAGEMENT                             */
/* -------------------------------------------------------------------------- */

/**
 * Deletes a single resource from Cloudinary by its public ID.
 */
export async function deleteFromCloudinary(
    publicIdOrUrl: string,
    resourceType: "image" | "raw" | "video" = "image"
): Promise<{ result: string }> {
    ensureConfigured();

    const publicId = extractPublicId(publicIdOrUrl);
    try {
        const response = await cloudinary.uploader.destroy(publicId, {
            resource_type: resourceType,
        });
        return response;
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Unknown error";
        throw new Error(
            `Failed to delete asset from Cloudinary (${publicId}): ${message}`
        );
    }
}

/**
 * Deletes multiple assets from Cloudinary in a single API call.
 */
export async function deleteMultipleFromCloudinary(
    publicIdsOrUrls: string[],
    resourceType: "image" | "raw" | "video" = "image"
): Promise<{ deleted: Record<string, string> }> {
    ensureConfigured();

    const publicIds = publicIdsOrUrls.map((item) => extractPublicId(item));
    try {
        const response = await cloudinary.api.delete_resources(publicIds, {
            resource_type: resourceType,
        });
        return response;
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Unknown error";
        throw new Error(
            `Failed to delete multiple assets from Cloudinary: ${message}`
        );
    }
}

/**
 * Extracts the Cloudinary `public_id` from a full Cloudinary URL.
 * If given an existing public ID, it returns it unchanged.
 *
 * Example:
 *  Input:  "https://res.cloudinary.com/cloudname/image/upload/v123456789/nexora/avatars/user_1.jpg"
 *  Output: "nexora/avatars/user_1"
 */
export function extractPublicId(urlOrPublicId: string): string {
    if (
        !urlOrPublicId.startsWith("http://") &&
        !urlOrPublicId.startsWith("https://")
    ) {
        return urlOrPublicId;
    }

    try {
        const parsed = new URL(urlOrPublicId);
        const parts = parsed.pathname.split("/");
        const uploadIndex = parts.indexOf("upload");

        if (uploadIndex === -1) {
            return urlOrPublicId;
        }

        let relevantParts = parts.slice(uploadIndex + 1);

        // Skip version prefix if present (e.g. v1712345678)
        if (relevantParts[0] && /^v\d+$/.test(relevantParts[0])) {
            relevantParts = relevantParts.slice(1);
        }

        const fullPathWithExt = relevantParts.join("/");
        // Strip file extension (.jpg, .png, .pdf, etc.)
        const lastDotIndex = fullPathWithExt.lastIndexOf(".");
        return lastDotIndex !== -1
            ? fullPathWithExt.substring(0, lastDotIndex)
            : fullPathWithExt;
    } catch {
        return urlOrPublicId;
    }
}

/* -------------------------------------------------------------------------- */
/*                         DYNAMIC URL TRANSFORMATIONS                        */
/* -------------------------------------------------------------------------- */

export interface ImageTransformationOptions {
    width?: number;
    height?: number;
    crop?: "fill" | "fit" | "limit" | "thumb" | "scale";
    gravity?: "face" | "center" | "auto";
    quality?: "auto" | number;
    format?: "auto" | "webp" | "png" | "jpg";
}

/**
 * Generates an optimized, CDN-cached image URL using on-the-fly Cloudinary transformations.
 */
export function getOptimizedImageUrl(
    publicIdOrUrl: string,
    options: ImageTransformationOptions = {}
): string {
    ensureConfigured();

    const publicId = extractPublicId(publicIdOrUrl);
    return cloudinary.url(publicId, {
        secure: true,
        transformation: [
            {
                width: options.width,
                height: options.height,
                crop: options.crop || "fill",
                gravity: options.gravity,
                quality: options.quality || "auto",
                fetch_format: options.format || "auto",
            },
        ],
    });
}

/**
 * Preset: Standardized avatar (square crop, face detection, auto-format).
 */
export function getAvatarUrl(publicIdOrUrl: string, size = 250): string {
    return getOptimizedImageUrl(publicIdOrUrl, {
        width: size,
        height: size,
        crop: "fill",
        gravity: "face",
        quality: "auto",
        format: "auto",
    });
}

/**
 * Resolves a stored Cloudinary asset into a browser-accessible URL,
 * generating a signed URL when the asset uses Cloudinary's `authenticated` delivery type.
 */
export function resolveAssetUrl(
    asset?: {
        publicId?: string | null;
        secureUrl?: string | null;
        resourceType?: string | null;
    } | null
): string | undefined {
    if (!asset) return undefined;

    const { publicId, secureUrl, resourceType } = asset;
    if (
        isCloudinaryConfigured &&
        publicId &&
        !publicId.startsWith("mock_") &&
        (!secureUrl || secureUrl.includes("/authenticated/"))
    ) {
        return cloudinary.url(publicId, {
            secure: true,
            sign_url: true,
            type: "authenticated",
            resource_type:
                (resourceType as "image" | "raw" | "video" | "auto") || "image",
        });
    }

    return secureUrl ?? undefined;
}

export const DEFAULT_ATTACHMENT_TTL_SECONDS = 15 * 60;

/**
 * Generates a short-lived, time-limited Cloudinary download URL using
 * `cloudinary.utils.private_download_url` for `authenticated` assets.
 */
export function generateTimeLimitedAssetUrl(
    asset: {
        publicId?: string | null;
        format?: string | null;
        resourceType?: string | null;
        originalName?: string | null;
    },
    ttlSeconds: number = DEFAULT_ATTACHMENT_TTL_SECONDS
): { url: string; expiresAt: number; expiresInSeconds: number } {
    if (!asset?.publicId) {
        throw new Error("ATTACHMENT_PUBLIC_ID_MISSING");
    }
    if (!isCloudinaryConfigured || asset.publicId.startsWith("mock_")) {
        throw new Error("CLOUDINARY_NOT_CONFIGURED");
    }

    const clampedTtl = Math.max(60, Math.min(ttlSeconds, 30 * 60));
    const expiresAt = Math.floor(Date.now() / 1000) + clampedTtl;
    const extFromName =
        asset.originalName && asset.originalName.includes(".")
            ? asset.originalName.split(".").pop()?.toLowerCase() || ""
            : "";
    const format = asset.format || extFromName || "";
    const resourceType =
        (asset.resourceType as "image" | "raw" | "video") || "image";

    const url = cloudinary.utils.private_download_url(asset.publicId, format, {
        resource_type: resourceType,
        type: "authenticated",
        expires_at: expiresAt,
        attachment: false,
    });

    return { url, expiresAt, expiresInSeconds: clampedTtl };
}

/* -------------------------------------------------------------------------- */
/*                    MULTER UPLOAD MIDDLEWARE INTEGRATION                    */
/* -------------------------------------------------------------------------- */

const allowedMimeTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

/**
 * Standard file filter for multer to restrict uploaded MIME types.
 */
function fileFilter(
    _req: Request,
    file: Express.Multer.File,
    callback: FileFilterCallback
): void {
    if (allowedMimeTypes.has(file.mimetype)) {
        callback(null, true);
    } else {
        callback(
            new Error(
                `Unsupported file type: ${file.mimetype}. Allowed types: JPEG, PNG, WEBP, GIF, SVG, PDF, DOC, DOCX`
            )
        );
    }
}

/**
 * Pre-configured in-memory Multer instance for handling uploads before streaming to Cloudinary.
 */
export const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    },
    fileFilter,
});

/* -------------------------------------------------------------------------- */
/*                               DEFAULT EXPORT                              */
/* -------------------------------------------------------------------------- */

export default {
    cloudinary,
    isCloudinaryConfigured,
    CLOUDINARY_FOLDERS,
    uploadToCloudinary,
    uploadBufferToCloudinary,
    uploadFilePathToCloudinary,
    uploadMultipleToCloudinary,
    deleteFromCloudinary,
    deleteMultipleFromCloudinary,
    extractPublicId,
    getOptimizedImageUrl,
    getAvatarUrl,
    memoryUpload,
};
