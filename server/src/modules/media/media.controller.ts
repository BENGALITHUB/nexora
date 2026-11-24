import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { ApiError } from "../../utils/apiError.js";
import {
    uploadAndPersistMedia,
    replaceMedia,
    deleteMedia,
    getPublicMediaManifest,
} from "./media.service.js";
import { MediaModel } from "./media.model.js";
import { CLOUDINARY_FOLDERS, type CloudinaryFolder } from "../../utils/cloudinary.js";
import { validateMagicBytes, cleanupTempFile } from "../../middleware/upload.js";
import { UserModel } from "../users/user.model.js";

export class MediaController {
    /**
     * GET /api/v1/media/manifest
     * Public endpoint to fetch the media manifest for landing page, branding, and services.
     */
    getManifest = asyncHandler(async (_req: Request, res: Response) => {
        const manifest = await getPublicMediaManifest();
        res.status(200).json({
            status: "success",
            data: manifest,
        });
    });

    /**
     * POST /api/v1/media/upload
     * General image/media upload endpoint.
     */
    upload = asyncHandler(async (req: Request, res: Response) => {
        const file = req.file;
        if (!file) {
            throw new ApiError(400, "MISSING_FILE", "Please provide a file to upload.");
        }

        // Verify magic bytes if buffer is available
        if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
            throw new ApiError(
                400,
                "CORRUPT_OR_SPOOFED_FILE",
                "The file contents do not match its declared MIME type."
            );
        }

        const {
            folder = CLOUDINARY_FOLDERS.GENERAL,
            usage,
            isPublic = "true",
            deliveryType = "upload",
            relatedEntityId,
            relatedEntityType,
        } = req.body;

        const authUser = (req as Request & { auth?: { user: { id: string } } }).auth?.user;

        try {
            const media = await uploadAndPersistMedia({
                file: file.buffer ? file : file.path,
                folder: folder as CloudinaryFolder,
                usage,
                originalName: file.originalname,
                isPublic: isPublic === "true" || isPublic === true,
                deliveryType: deliveryType as "upload" | "authenticated" | "private",
                relatedEntityId,
                relatedEntityType,
                uploadedBy: authUser?.id,
            });

            res.status(201).json({
                status: "success",
                message: "Image uploaded and recorded successfully.",
                data: media,
            });
        } finally {
            // Clean up temporary disk file if one was created
            if (file.path) {
                await cleanupTempFile(file.path);
            }
        }
    });

    /**
     * POST /api/v1/media/avatar
     * Upload and update user profile avatar.
     */
    uploadAvatar = asyncHandler(async (req: Request, res: Response) => {
        const file = req.file;
        if (!file) {
            throw new ApiError(400, "MISSING_FILE", "Please provide an avatar image.");
        }

        if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
            throw new ApiError(
                400,
                "CORRUPT_OR_SPOOFED_FILE",
                "The file contents do not match its declared image format."
            );
        }

        const authUser = (req as Request & { auth?: { user: { id: string } } }).auth?.user;
        if (!authUser) {
            throw new ApiError(401, "UNAUTHORIZED", "Authentication required to upload avatar.");
        }

        try {
            const media = await uploadAndPersistMedia({
                file: file.buffer ? file : file.path,
                folder: CLOUDINARY_FOLDERS.AVATARS,
                usage: "user_avatar",
                originalName: file.originalname,
                isPublic: true,
                deliveryType: "upload",
                relatedEntityId: authUser.id,
                relatedEntityType: "User",
                uploadedBy: authUser.id,
            });

            // Update user profile photo in database
            await UserModel.findByIdAndUpdate(authUser.id, {
                profilePhoto: {
                    publicId: media.publicId,
                    secureUrl: media.secureUrl,
                    resourceType: media.resourceType,
                },
            });

            res.status(200).json({
                status: "success",
                message: "Profile photo updated successfully.",
                data: {
                    avatarUrl: media.secureUrl,
                    publicId: media.publicId,
                    mediaId: media._id,
                },
            });
        } finally {
            if (file.path) {
                await cleanupTempFile(file.path);
            }
        }
    });

    /**
     * POST /api/v1/media/kyc
     * Private upload for KYC documents (identity cards, certificates).
     */
    uploadKycDocument = asyncHandler(async (req: Request, res: Response) => {
        const file = req.file;
        if (!file) {
            throw new ApiError(400, "MISSING_FILE", "Please provide a document file.");
        }

        if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
            throw new ApiError(
                400,
                "CORRUPT_OR_SPOOFED_FILE",
                "The document file contents do not match its declared format."
            );
        }

        const authUser = (req as Request & { auth?: { user: { id: string; role: string } } }).auth?.user;
        if (!authUser) {
            throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
        }

        const { docType = "identity_document" } = req.body;

        try {
            const media = await uploadAndPersistMedia({
                file: file.buffer ? file : file.path,
                folder: CLOUDINARY_FOLDERS.KYC_DOCUMENTS,
                usage: `kyc_${docType}`,
                originalName: file.originalname,
                isPublic: false,
                deliveryType: "authenticated",
                relatedEntityId: authUser.id,
                relatedEntityType: "User",
                uploadedBy: authUser.id,
            });

            res.status(201).json({
                status: "success",
                message: "KYC document uploaded securely.",
                data: {
                    publicId: media.publicId,
                    secureUrl: media.secureUrl,
                    resourceType: media.resourceType,
                    mediaId: media._id,
                },
            });
        } finally {
            if (file.path) {
                await cleanupTempFile(file.path);
            }
        }
    });

    /**
     * GET /api/v1/media/:id
     * Fetch media document details.
     */
    getById = asyncHandler(async (req: Request, res: Response) => {
        const id = (req.params as any)?.id;
        const media = await MediaModel.findById(id);
        if (!media) {
            throw new ApiError(404, "MEDIA_NOT_FOUND", "Media asset not found.");
        }

        // Restrict private media to owner or admin
        if (!media.isPublic) {
            const authUser = (req as Request & { auth?: { user: { id: string; role: string } } }).auth?.user;
            if (
                !authUser ||
                (authUser.role !== "admin" &&
                    String(media.uploadedBy) !== String(authUser.id))
            ) {
                throw new ApiError(403, "FORBIDDEN", "Access to private media denied.");
            }
        }

        res.status(200).json({
            status: "success",
            data: media,
        });
    });

    /**
     * PUT /api/v1/media/:id
     * Replace media image with a new upload.
     */
    replace = asyncHandler(async (req: Request, res: Response) => {
        const id = (req.params as any)?.id;
        const file = req.file;
        if (!file) {
            throw new ApiError(400, "MISSING_FILE", "Please provide a replacement file.");
        }

        if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
            throw new ApiError(
                400,
                "CORRUPT_OR_SPOOFED_FILE",
                "The file contents do not match its declared MIME type."
            );
        }

        const authUser = (req as Request & { auth?: { user: { id: string; role: string } } }).auth?.user;
        const existing = await MediaModel.findById(id);
        if (!existing) {
            throw new ApiError(404, "MEDIA_NOT_FOUND", "Existing media not found.");
        }

        // Only uploader or admin can replace
        if (
            authUser &&
            authUser.role !== "admin" &&
            String(existing.uploadedBy) !== String(authUser.id)
        ) {
            throw new ApiError(403, "FORBIDDEN", "You are not authorized to replace this media.");
        }

        try {
            const updated = await replaceMedia(id, file.buffer ? file : file.path, {
                folder: existing.folder as CloudinaryFolder,
                usage: existing.usage,
                isPublic: existing.isPublic,
                deliveryType: existing.deliveryType,
                uploadedBy: authUser?.id || existing.uploadedBy,
            });

            res.status(200).json({
                status: "success",
                message: "Media replaced successfully.",
                data: updated,
            });
        } finally {
            if (file.path) {
                await cleanupTempFile(file.path);
            }
        }
    });

    /**
     * DELETE /api/v1/media/:id
     * Safely delete media and Cloudinary asset.
     */
    delete = asyncHandler(async (req: Request, res: Response) => {
        const id = (req.params as any)?.id;
        const authUser = (req as Request & { auth?: { user: { id: string; role: string } } }).auth?.user;

        const media = await MediaModel.findById(id);
        if (!media) {
            throw new ApiError(404, "MEDIA_NOT_FOUND", "Media asset not found.");
        }

        // Only uploader or admin can delete
        if (
            authUser &&
            authUser.role !== "admin" &&
            String(media.uploadedBy) !== String(authUser.id)
        ) {
            throw new ApiError(403, "FORBIDDEN", "You are not authorized to delete this media.");
        }

        await deleteMedia(id);

        res.status(200).json({
            status: "success",
            message: "Media deleted successfully.",
        });
    });
}

export const mediaController = new MediaController();

