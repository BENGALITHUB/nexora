import multer, { type FileFilterCallback } from "multer";
import type { Request } from "express";
import path from "node:path";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import { existsSync, mkdirSync } from "node:fs";
import { env } from "../config/environment.js";
import { ApiError } from "../utils/apiError.js";

// Dedicated server-side temporary upload directory
export const TEMP_UPLOAD_DIR = path.resolve(process.cwd(), ".temp-uploads");

if (!existsSync(TEMP_UPLOAD_DIR)) {
    try {
        mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
    } catch {
        // Handled if already exists or permission issues
    }
}

export const ALLOWED_IMAGE_MIMES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/svg+xml",
]);

export const ALLOWED_DOC_MIMES = new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const ALLOWED_VIDEO_MIMES = new Set([
    "video/mp4",
    "video/webm",
    "video/quicktime",
]);

export const ALLOWED_REQUEST_MEDIA_MIMES = new Set([
    ...ALLOWED_IMAGE_MIMES,
    ...ALLOWED_VIDEO_MIMES,
]);

export const ALL_ALLOWED_MIMES = new Set([
    ...ALLOWED_IMAGE_MIMES,
    ...ALLOWED_DOC_MIMES,
]);

/**
 * Validates file magic bytes to verify genuine file type and prevent MIME spoofing.
 */
export function validateMagicBytes(buffer: Buffer, mimetype: string): boolean {
    if (!buffer || buffer.length < 4) return false;

    // JPEG: FF D8 FF
    if (mimetype === "image/jpeg") {
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }

    // PNG: 89 50 4E 47
    if (mimetype === "image/png") {
        return (
            buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4e &&
            buffer[3] === 0x47
        );
    }

    // GIF: 47 49 46 38 ('GIF8')
    if (mimetype === "image/gif") {
        return (
            buffer[0] === 0x47 &&
            buffer[1] === 0x49 &&
            buffer[2] === 0x46 &&
            buffer[3] === 0x38
        );
    }

    // WEBP: 'RIFF' .... 'WEBP'
    if (mimetype === "image/webp") {
        if (buffer.length < 12) return false;
        const riff = buffer.subarray(0, 4).toString("ascii");
        const webp = buffer.subarray(8, 12).toString("ascii");
        return riff === "RIFF" && webp === "WEBP";
    }

    // PDF: %PDF (25 50 44 46)
    if (mimetype === "application/pdf") {
        return (
            buffer[0] === 0x25 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x44 &&
            buffer[3] === 0x46
        );
    }

    // SVG: Text check for <svg
    if (mimetype === "image/svg+xml") {
        const textSample = buffer.subarray(0, 2048).toString("utf8").toLowerCase();
        return textSample.includes("<svg") || textSample.includes("<?xml");
    }

    // DOC / DOCX - allow standard headers
    if (
        mimetype === "application/msword" ||
        mimetype ===
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
        return true;
    }

    // MP4 / MOV: 'ftyp' at byte offset 4..8
    if (mimetype === "video/mp4" || mimetype === "video/quicktime") {
        if (buffer.length < 12) return false;
        return buffer.subarray(4, 8).toString("ascii") === "ftyp";
    }

    // WebM: EBML magic bytes 1A 45 DF A3
    if (mimetype === "video/webm") {
        return (
            buffer[0] === 0x1a &&
            buffer[1] === 0x45 &&
            buffer[2] === 0xdf &&
            buffer[3] === 0xa3
        );
    }

    return true;
}

/**
 * Filter to allow images only.
 */
function imageOnlyFilter(
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback
): void {
    if (ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new ApiError(
                400,
                "INVALID_FILE_TYPE",
                `Unsupported image type: ${file.mimetype}. Allowed: JPEG, PNG, WEBP, GIF, SVG.`
            ) as unknown as null,
            false
        );
    }
}

/**
 * Filter to allow images and KYC documents.
 */
function mediaAndDocFilter(
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback
): void {
    if (ALL_ALLOWED_MIMES.has(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new ApiError(
                400,
                "INVALID_FILE_TYPE",
                `Unsupported file type: ${file.mimetype}. Allowed: Images (JPEG, PNG, WEBP, GIF, SVG) and Documents (PDF, DOC, DOCX).`
            ) as unknown as null,
            false
        );
    }
}

/**
 * Filter to allow images and videos for service request attachments.
 */
function requestMediaFilter(
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback
): void {
    if (ALLOWED_REQUEST_MEDIA_MIMES.has(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new ApiError(
                400,
                "INVALID_FILE_TYPE",
                `Unsupported attachment type: ${file.mimetype}. Allowed: JPEG, PNG, WEBP, GIF images and MP4, WEBM, MOV videos.`
            ) as unknown as null,
            false
        );
    }
}

// 1. Memory Storage (Standard for streaming directly to Cloudinary)
export const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    },
    fileFilter: imageOnlyFilter,
});

export const requestMediaUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
        files: 3,
    },
    fileFilter: requestMediaFilter,
});

export const ONGOING_ENQUIRY_MAX_ATTACHMENTS = 5;

export const ONGOING_ENQUIRY_ALLOWED_MIMES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    ...ALLOWED_DOC_MIMES,
]);

function ongoingEnquiryAttachmentFilter(
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback
): void {
    if (ONGOING_ENQUIRY_ALLOWED_MIMES.has(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new ApiError(
                400,
                "INVALID_FILE_TYPE",
                `Unsupported attachment type: ${file.mimetype}. Allowed: JPEG, PNG, WEBP, GIF, PDF, DOC, DOCX (SVG is not permitted).`
            ) as unknown as null,
            false
        );
    }
}

export const ongoingEnquiryAttachmentUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
        files: ONGOING_ENQUIRY_MAX_ATTACHMENTS,
    },
    fileFilter: ongoingEnquiryAttachmentFilter,
});

export const memoryDocumentUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    },
    fileFilter: mediaAndDocFilter,
});

// 2. Disk Storage (With auto collision-resistant random filenames and path traversal protection)
const diskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, TEMP_UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
        const sanitizedExt = path
            .extname(file.originalname)
            .replace(/[^a-zA-Z0-9.]/g, "")
            .toLowerCase();
        const randomId = crypto.randomBytes(16).toString("hex");
        cb(null, `nexora-temp-${Date.now()}-${randomId}${sanitizedExt}`);
    },
});

export const tempDiskUpload = multer({
    storage: diskStorage,
    limits: {
        fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    },
    fileFilter: imageOnlyFilter,
});

/**
 * Helper to safely delete a temporary file on disk.
 */
export async function cleanupTempFile(filePath?: string): Promise<void> {
    if (!filePath) return;
    try {
        // Prevent deleting anything outside TEMP_UPLOAD_DIR
        const resolvedPath = path.resolve(filePath);
        if (!resolvedPath.startsWith(TEMP_UPLOAD_DIR)) {
            console.warn(
                `[Security Warning] Attempted cleanup of file outside temp directory: ${resolvedPath}`
            );
            return;
        }
        await fs.unlink(resolvedPath);
    } catch {
        // Silently ignore if file does not exist or was already removed
    }
}
