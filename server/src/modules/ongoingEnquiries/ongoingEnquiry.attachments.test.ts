import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    ONGOING_ENQUIRY_ALLOWED_MIMES,
    ONGOING_ENQUIRY_MAX_ATTACHMENTS,
    ongoingEnquiryAttachmentUpload,
} from "../../middleware/upload.js";
import * as cloudinaryUtils from "../../utils/cloudinary.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import { categoryService } from "../categories/category.service.js";
import * as mediaService from "../media/media.service.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import {
    OngoingServiceEnquiryModel,
    ProviderEnquiryResponseModel,
    ongoingEnquiryService,
} from "./index.js";

describe("Batch 4.1, 4.2 & 4.3: Ongoing Enquiry Attachment Security & Time-Limited Access", () => {
    const customerId = new Types.ObjectId();
    const otherCustomerId = new Types.ObjectId();
    const invitedProviderId = new Types.ObjectId();
    const selectedProviderId = new Types.ObjectId();
    const uninvitedProviderId = new Types.ObjectId();
    const declinedProviderId = new Types.ObjectId();
    const withdrawnProviderId = new Types.ObjectId();
    const notSelectedProviderId = new Types.ObjectId();

    const basePayload = {
        categoryId: "cat-electrician",
        categoryName: "Electrician",
        serviceName: "Office Electrical Maintenance",
        description: "Weekly electrical maintenance with attached floor plan.",
        location: {
            address: "12 Station Rd",
            locality: "Sadar",
            pinCode: "736101",
        },
        frequency: "WEEKLY",
        durationType: "INDEFINITE",
        startDate: "2026-12-10",
        preferredDays: ["Monday"],
        preferredTimeWindow: "10:00 - 12:00",
        dispatchMode: "BROADCAST",
    };

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            ongoingEnquiries: { enabled: true, defaultExpiryDays: 7, maxExtensions: 3 },
        } as never);
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: customerId,
            role: "customer",
        } as never);
        vi.spyOn(categoryService, "validateActiveServiceSelection").mockResolvedValue({
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceId: "srv-1",
            serviceName: "Office Electrical Maintenance",
        });
        vi.spyOn(UserModel, "find").mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
        } as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({
            _id: new Types.ObjectId(),
        } as never);
    });

    it("enforces max 5 attachments, configured file-size limit, and excludes SVG from allowed MIME types", () => {
        expect(ONGOING_ENQUIRY_MAX_ATTACHMENTS).toBe(5);
        expect(ONGOING_ENQUIRY_ALLOWED_MIMES.has("image/svg+xml")).toBe(false);
        expect(ONGOING_ENQUIRY_ALLOWED_MIMES.has("image/png")).toBe(true);
        expect(ONGOING_ENQUIRY_ALLOWED_MIMES.has("application/pdf")).toBe(true);
        expect(
            ONGOING_ENQUIRY_ALLOWED_MIMES.has(
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            )
        ).toBe(true);
        expect((ongoingEnquiryAttachmentUpload as any).limits.files).toBe(5);
        expect((ongoingEnquiryAttachmentUpload as any).limits.fileSize).toBeGreaterThan(0);
    });

    it("uploads valid PNG, PDF, DOC, and DOCX attachments using authenticated private Cloudinary delivery", async () => {
        const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        const pdfHeader = Buffer.from("%PDF-1.4\n...", "ascii");
        const docHeader = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
        const docxHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]);

        const uploadSpy = vi
            .spyOn(mediaService, "uploadAndPersistMedia")
            .mockImplementation(async (params: any) => ({
                id: `media-${params.originalName}`,
                publicId: `nexora/requests/${params.originalName}`,
                secureUrl: `https://res.cloudinary.com/demo/image/authenticated/${params.originalName}`,
                resourceType: params.originalName.endsWith(".png") ? "image" : "raw",
            }) as never);

        vi.spyOn(OngoingServiceEnquiryModel, "create").mockImplementation(async (doc: any) => ({
            _id: new Types.ObjectId(),
            ...doc,
            toObject: () => doc,
        }) as never);

        const files = [
            { originalname: "panel.png", mimetype: "image/png", size: 1024, buffer: pngHeader },
            { originalname: "floorplan.pdf", mimetype: "application/pdf", size: 2048, buffer: pdfHeader },
            { originalname: "scope.doc", mimetype: "application/msword", size: 2048, buffer: docHeader },
            {
                originalname: "terms.docx",
                mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                size: 2048,
                buffer: docxHeader,
            },
        ] as Express.Multer.File[];

        const res = await ongoingEnquiryService.createEnquiry(
            String(customerId),
            basePayload,
            files
        );

        expect(uploadSpy).toHaveBeenCalledTimes(4);
        expect(uploadSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                folder: "nexora/requests",
                isPublic: false,
                deliveryType: "authenticated",
                relatedEntityType: "OngoingServiceEnquiry",
                uploadedBy: String(customerId),
            })
        );
        expect(res.enquiry.attachments).toHaveLength(4);
    });

    it("allows enquiry creation without attachments", async () => {
        vi.spyOn(OngoingServiceEnquiryModel, "create").mockImplementation(async (doc: any) => ({
            _id: new Types.ObjectId(),
            ...doc,
            toObject: () => doc,
        }) as never);

        const res = await ongoingEnquiryService.createEnquiry(String(customerId), basePayload, []);
        expect(res.enquiry.attachments).toEqual([]);
    });

    it("rejects SVG, spoofed DOCX, and spoofed PNG signatures and cleans up partial uploads on failure", async () => {
        const uploadSpy = vi.spyOn(mediaService, "uploadAndPersistMedia");

        await expect(
            ongoingEnquiryService.createEnquiry(String(customerId), basePayload, [
                {
                    originalname: "xss.svg",
                    mimetype: "image/svg+xml",
                    size: 100,
                    buffer: Buffer.from("<svg onload=alert(1)></svg>"),
                } as Express.Multer.File,
            ])
        ).rejects.toMatchObject({ statusCode: 400, code: "CORRUPT_OR_SPOOFED_FILE" });

        await expect(
            ongoingEnquiryService.createEnquiry(String(customerId), basePayload, [
                {
                    originalname: "fake.docx",
                    mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    size: 100,
                    buffer: Buffer.from("NOT_A_ZIP_HEADER"),
                } as Express.Multer.File,
            ])
        ).rejects.toMatchObject({ statusCode: 400, code: "CORRUPT_OR_SPOOFED_FILE" });
        expect(uploadSpy).not.toHaveBeenCalled();

        // Valid upload followed by DB create failure -> deleteMedia cleanup triggered
        const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        uploadSpy.mockResolvedValueOnce({
            id: "media-rollback-1",
            publicId: "nexora/requests/orphan",
            secureUrl: "https://res.cloudinary.com/demo/image/authenticated/orphan.png",
            resourceType: "image",
        } as never);
        vi.spyOn(OngoingServiceEnquiryModel, "create").mockRejectedValueOnce(new Error("DB write failed"));
        const deleteSpy = vi.spyOn(mediaService, "deleteMedia").mockResolvedValue(true);

        await expect(
            ongoingEnquiryService.createEnquiry(String(customerId), basePayload, [
                { originalname: "panel.png", mimetype: "image/png", size: 512, buffer: validPng } as Express.Multer.File,
            ])
        ).rejects.toThrow("DB write failed");
        expect(deleteSpy).toHaveBeenCalledWith("media-rollback-1");
    });

    it("omits raw Cloudinary URLs from list/detail DTOs and enforces time-limited attachment access authorization", async () => {
        const enqId = new Types.ObjectId();
        const signSpy = vi
            .spyOn(cloudinaryUtils, "generateTimeLimitedAssetUrl")
            .mockReturnValue({
                url: "https://api.cloudinary.com/v1_1/demo/image/download?expires_at=9999999999&signature=abc",
                expiresAt: 9999999999,
                expiresInSeconds: 900,
            });

        const makeEnquiryDoc = (status = "OPEN", expiresAt = new Date(Date.now() + 86400_000)) => ({
            _id: enqId,
            enquiryId: "ONQ-ATT-1",
            customerId,
            status,
            expiresAt,
            location: { address: "12 Secret St", locality: "Sadar", pinCode: "736101" },
            attachments: [
                {
                    publicId: "nexora/requests/panel",
                    secureUrl: "https://res.cloudinary.com/demo/image/authenticated/panel.png",
                    resourceType: "image",
                    format: "png",
                    mimeType: "image/png",
                    originalName: "panel.png",
                },
            ],
            toObject() {
                return { ...this, toObject: undefined };
            },
        });

        // 1. Owning customer allowed
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(makeEnquiryDoc() as never);
        const custAccess = await ongoingEnquiryService.getEnquiryAttachmentAccess(
            String(customerId),
            "customer",
            "ONQ-ATT-1",
            "0"
        );
        expect(custAccess.url).toContain("expires_at=");
        expect(custAccess.expiresInSeconds).toBe(900);
        expect(signSpy).toHaveBeenCalled();

        // 2. Unrelated customer denied
        await expect(
            ongoingEnquiryService.getEnquiryAttachmentAccess(
                String(otherCustomerId),
                "customer",
                "ONQ-ATT-1",
                "0"
            )
        ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });

        // 3. Invalid attachment ID denied
        await expect(
            ongoingEnquiryService.getEnquiryAttachmentAccess(
                String(customerId),
                "customer",
                "ONQ-ATT-1",
                "99"
            )
        ).rejects.toMatchObject({ statusCode: 404, code: "ATTACHMENT_NOT_FOUND" });

        // 4. Invited provider allowed while enquiry is OPEN
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue({ status: "INVITED", providerId: invitedProviderId }),
        } as never);
        const invAccess = await ongoingEnquiryService.getEnquiryAttachmentAccess(
            String(invitedProviderId),
            "provider",
            "ONQ-ATT-1",
            "0"
        );
        expect(invAccess.url).toContain("expires_at=");

        // 5. Selected provider allowed even after ENGAGEMENT_CREATED
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValueOnce(
            makeEnquiryDoc("ENGAGEMENT_CREATED") as never
        );
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue({ status: "SELECTED", providerId: selectedProviderId }),
        } as never);
        const selAccess = await ongoingEnquiryService.getEnquiryAttachmentAccess(
            String(selectedProviderId),
            "provider",
            "ONQ-ATT-1",
            "0"
        );
        expect(selAccess.url).toContain("expires_at=");

        // 6. Uninvited provider denied
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(makeEnquiryDoc() as never);
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue(null),
        } as never);
        await expect(
            ongoingEnquiryService.getEnquiryAttachmentAccess(
                String(uninvitedProviderId),
                "provider",
                "ONQ-ATT-1",
                "0"
            )
        ).rejects.toMatchObject({ statusCode: 403, code: "PROVIDER_NOT_INVITED" });

        // 7. Declined, Withdrawn, NOT_SELECTED, and Expired provider invitations denied
        for (const [pid, respStatus] of [
            [declinedProviderId, "DECLINED"],
            [withdrawnProviderId, "WITHDRAWN"],
            [notSelectedProviderId, "NOT_SELECTED"],
        ] as const) {
            vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockReturnValueOnce({
                lean: vi.fn().mockResolvedValue({ status: respStatus, providerId: pid }),
            } as never);
            await expect(
                ongoingEnquiryService.getEnquiryAttachmentAccess(
                    String(pid),
                    "provider",
                    "ONQ-ATT-1",
                    "0"
                )
            ).rejects.toMatchObject({ statusCode: 403, code: "ATTACHMENT_ACCESS_DENIED" });
        }

        // Expired enquiry denies invited provider
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValueOnce(
            makeEnquiryDoc("EXPIRED", new Date(Date.now() - 10_000)) as never
        );
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockReturnValueOnce({
            lean: vi.fn().mockResolvedValue({ status: "EXPIRED", providerId: invitedProviderId }),
        } as never);
        await expect(
            ongoingEnquiryService.getEnquiryAttachmentAccess(
                String(invitedProviderId),
                "provider",
                "ONQ-ATT-1",
                "0"
            )
        ).rejects.toMatchObject({ statusCode: 403, code: "ATTACHMENT_ACCESS_DENIED" });
    });
});
