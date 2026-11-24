import { describe, expect, it, vi, beforeEach } from "vitest";
import { validateMagicBytes, cleanupTempFile, TEMP_UPLOAD_DIR } from "../../middleware/upload.js";
import {
    computeChecksum,
    uploadAndPersistMedia,
    replaceMedia,
    deleteMedia,
    getPublicMediaManifest,
} from "./media.service.js";
import { MediaModel } from "./media.model.js";
import * as cloudinaryUtils from "../../utils/cloudinary.js";
import { ApiError } from "../../utils/apiError.js";
import path from "node:path";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";

describe("Media Storage & Cloudinary Integration", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe("Magic Byte Verification", () => {
        it("identifies valid JPEG headers", () => {
            const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
            expect(validateMagicBytes(jpegBuffer, "image/jpeg")).toBe(true);
        });

        it("identifies valid PNG headers", () => {
            const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
            expect(validateMagicBytes(pngBuffer, "image/png")).toBe(true);
        });

        it("identifies valid WEBP headers", () => {
            const webpBuffer = Buffer.concat([
                Buffer.from("RIFF", "ascii"),
                Buffer.from([0x00, 0x00, 0x00, 0x00]),
                Buffer.from("WEBP", "ascii"),
            ]);
            expect(validateMagicBytes(webpBuffer, "image/webp")).toBe(true);
        });

        it("identifies valid PDF headers", () => {
            const pdfBuffer = Buffer.from("%PDF-1.4\n...");
            expect(validateMagicBytes(pdfBuffer, "application/pdf")).toBe(true);
        });

        it("identifies valid SVG content", () => {
            const svgBuffer = Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"><circle /></svg>");
            expect(validateMagicBytes(svgBuffer, "image/svg+xml")).toBe(true);
        });

        it("rejects spoofed executables disguised as JPEG", () => {
            const fakeBuffer = Buffer.from("MZ\x90\x00\x03\x00\x00\x00"); // DOS executable header
            expect(validateMagicBytes(fakeBuffer, "image/jpeg")).toBe(false);
        });
    });

    describe("Checksum Computation & Idempotency", () => {
        it("computes deterministic SHA-256 checksums", async () => {
            const buffer = Buffer.from("nexora-luxury-asset-content");
            const checksum1 = await computeChecksum(buffer);
            const checksum2 = await computeChecksum(buffer);

            expect(checksum1).toBe(checksum2);
            expect(checksum1).toHaveLength(64);
        });

        it("returns existing media without re-uploading if checksum matches", async () => {
            const mockExisting = {
                _id: "media_existing_123",
                publicId: "nexora/services/plumber",
                secureUrl: "https://res.cloudinary.com/nexora/image/upload/plumber.jpg",
                checksum: "mock_sha256_hash",
            };

            vi.spyOn(MediaModel, "findOne").mockResolvedValue(mockExisting as any);
            const uploadSpy = vi.spyOn(cloudinaryUtils, "uploadToCloudinary");

            const buffer = Buffer.from("sample image content");
            const result = await uploadAndPersistMedia({
                file: buffer,
                folder: "nexora/services",
                usage: "plumber",
                checkDuplicateChecksum: true,
            });

            expect(result).toBe(mockExisting);
            expect(uploadSpy).not.toHaveBeenCalled();
        });
    });

    describe("Cloudinary Upload & MongoDB Persistence", () => {
        it("uploads to Cloudinary and persists metadata in MongoDB", async () => {
            vi.spyOn(MediaModel, "findOne").mockResolvedValue(null);

            const mockCloudinaryResult: cloudinaryUtils.CloudinaryFileResult = {
                assetId: "cloud_asset_999",
                publicId: "nexora/services/electrician",
                url: "http://res.cloudinary.com/nexora/electrician.jpg",
                secureUrl: "https://res.cloudinary.com/nexora/electrician.jpg",
                format: "jpg",
                resourceType: "image",
                bytes: 45000,
                width: 1200,
                height: 800,
                createdAt: new Date().toISOString(),
            };

            vi.spyOn(cloudinaryUtils, "uploadToCloudinary").mockResolvedValue(mockCloudinaryResult);

            const mockCreatedDoc = {
                _id: "mongo_media_123",
                ...mockCloudinaryResult,
                usage: "electrician",
            };
            vi.spyOn(MediaModel, "create").mockResolvedValue(mockCreatedDoc as any);

            const buffer = Buffer.from("electrician image buffer");
            const result = await uploadAndPersistMedia({
                file: buffer,
                folder: "nexora/services",
                usage: "electrician",
            });

            expect(result.publicId).toBe("nexora/services/electrician");
            expect(result.secureUrl).toBe("https://res.cloudinary.com/nexora/electrician.jpg");
        });

        it("handles Cloudinary failures gracefully", async () => {
            vi.spyOn(MediaModel, "findOne").mockResolvedValue(null);
            vi.spyOn(cloudinaryUtils, "uploadToCloudinary").mockRejectedValue(
                new Error("Cloudinary connection timeout")
            );

            const buffer = Buffer.from("some buffer");
            await expect(
                uploadAndPersistMedia({
                    file: buffer,
                    folder: "nexora/general",
                })
            ).rejects.toThrow("Cloudinary upload failed");
        });

        it("triggers compensation deletion if MongoDB persistence fails after Cloudinary upload", async () => {
            vi.spyOn(MediaModel, "findOne").mockResolvedValue(null);

            const mockCloudinaryResult: cloudinaryUtils.CloudinaryFileResult = {
                assetId: "cloud_asset_orphan",
                publicId: "nexora/temp/orphaned_file",
                url: "http://res.cloudinary.com/nexora/temp.jpg",
                secureUrl: "https://res.cloudinary.com/nexora/temp.jpg",
                format: "jpg",
                resourceType: "image",
                bytes: 12000,
                createdAt: new Date().toISOString(),
            };

            vi.spyOn(cloudinaryUtils, "uploadToCloudinary").mockResolvedValue(mockCloudinaryResult);
            const deleteSpy = vi.spyOn(cloudinaryUtils, "deleteFromCloudinary").mockResolvedValue({ result: "ok" });

            // Simulate MongoDB database failure
            vi.spyOn(MediaModel, "create").mockRejectedValue(
                new Error("MongoDB unique constraint violation or connection loss")
            );

            const buffer = Buffer.from("test buffer");
            await expect(
                uploadAndPersistMedia({
                    file: buffer,
                    folder: "nexora/temp",
                })
            ).rejects.toThrow("Media metadata storage failed");

            // Verify compensating rollback deleted the orphaned Cloudinary asset
            expect(deleteSpy).toHaveBeenCalledWith("nexora/temp/orphaned_file", "image");
        });
    });

    describe("Media Replacement & Deletion", () => {
        it("replaces existing media and removes old Cloudinary asset", async () => {
            const existingMedia = {
                _id: "media_old_id",
                publicId: "nexora/avatars/old_avatar",
                resourceType: "image",
                folder: "nexora/avatars",
                usage: "user_avatar",
                isPublic: true,
                deliveryType: "upload",
            };

            vi.spyOn(MediaModel, "findById").mockResolvedValue(existingMedia as any);
            vi.spyOn(MediaModel, "countDocuments").mockResolvedValue(0);
            vi.spyOn(MediaModel, "findByIdAndDelete").mockResolvedValue(existingMedia as any);

            const mockNewCloudinaryResult: cloudinaryUtils.CloudinaryFileResult = {
                assetId: "cloud_asset_new",
                publicId: "nexora/avatars/new_avatar",
                url: "http://res.cloudinary.com/nexora/new.jpg",
                secureUrl: "https://res.cloudinary.com/nexora/new.jpg",
                format: "jpg",
                resourceType: "image",
                bytes: 25000,
                createdAt: new Date().toISOString(),
            };

            vi.spyOn(cloudinaryUtils, "uploadToCloudinary").mockResolvedValue(mockNewCloudinaryResult);
            const deleteSpy = vi.spyOn(cloudinaryUtils, "deleteFromCloudinary").mockResolvedValue({ result: "ok" });
            vi.spyOn(MediaModel, "create").mockResolvedValue({
                _id: "media_new_id",
                ...mockNewCloudinaryResult,
            } as any);

            const buffer = Buffer.from("new avatar content");
            const replaced = await replaceMedia("media_old_id", buffer);

            expect(replaced.publicId).toBe("nexora/avatars/new_avatar");
            expect(deleteSpy).toHaveBeenCalledWith("nexora/avatars/old_avatar", "image");
        });

        it("deletes media from MongoDB and Cloudinary safely", async () => {
            const mediaToDelete = {
                _id: "media_to_delete",
                publicId: "nexora/services/sample",
                resourceType: "image",
            };

            vi.spyOn(MediaModel, "findById").mockResolvedValue(mediaToDelete as any);
            vi.spyOn(MediaModel, "findByIdAndDelete").mockResolvedValue(mediaToDelete as any);
            vi.spyOn(MediaModel, "countDocuments").mockResolvedValue(0);
            const deleteSpy = vi.spyOn(cloudinaryUtils, "deleteFromCloudinary").mockResolvedValue({ result: "ok" });

            const success = await deleteMedia("media_to_delete");
            expect(success).toBe(true);
            expect(deleteSpy).toHaveBeenCalledWith("nexora/services/sample", "image");
        });
    });

    describe("Temporary File Cleanup", () => {
        it("cleans up files inside TEMP_UPLOAD_DIR safely", async () => {
            const tempFilePath = path.join(TEMP_UPLOAD_DIR, `test-cleanup-${Date.now()}.tmp`);
            await fs.writeFile(tempFilePath, "temp data for cleanup test");
            expect(existsSync(tempFilePath)).toBe(true);

            await cleanupTempFile(tempFilePath);
            expect(existsSync(tempFilePath)).toBe(false);
        });

        it("refuses to delete files outside TEMP_UPLOAD_DIR", async () => {
            const externalFilePath = path.resolve(process.cwd(), "package.json");
            const unlinkSpy = vi.spyOn(fs, "unlink");

            await cleanupTempFile(externalFilePath);
            expect(unlinkSpy).not.toHaveBeenCalled();
        });
    });

    describe("Public Media Manifest", () => {
        it("returns a dictionary of usage to secure Cloudinary URLs", async () => {
            const mockPublicRecords = [
                {
                    usage: "landing_hero",
                    publicId: "nexora/landing/hero",
                    secureUrl: "https://res.cloudinary.com/nexora/hero.jpg",
                    width: 1200,
                    height: 800,
                    format: "jpg",
                },
                {
                    usage: "plumber",
                    publicId: "nexora/services/plumber",
                    secureUrl: "https://res.cloudinary.com/nexora/plumber.jpg",
                    width: 800,
                    height: 600,
                    format: "jpg",
                },
            ];

            vi.spyOn(MediaModel, "find").mockReturnValue({
                select: vi.fn().mockReturnValue({
                    lean: vi.fn().mockResolvedValue(mockPublicRecords),
                }),
            } as any);

            const manifest = await getPublicMediaManifest();
            expect(manifest["landing_hero"].secureUrl).toBe("https://res.cloudinary.com/nexora/hero.jpg");
            expect(manifest["plumber"].secureUrl).toBe("https://res.cloudinary.com/nexora/plumber.jpg");
        });
    });
});
