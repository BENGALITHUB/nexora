import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminOngoingEnquiryController } from "./adminOngoingEnquiry.controller.js";
import { AdminOngoingEnquiryService, adminOngoingEnquiryService } from "./adminOngoingEnquiry.service.js";
import {
    adminCancelOngoingEnquirySchema,
    adminExtendOngoingEnquirySchema,
    adminInviteProviderSchema,
    adminOngoingEnquiryQuerySchema,
    adminRepostOngoingEnquirySchema,
} from "./ongoingEnquiry.validation.js";
import { OngoingServiceEnquiryModel } from "./ongoingEnquiry.model.js";
import { OngoingEngagementModel } from "./ongoingEngagement.model.js";
import { ProviderEnquiryResponseModel } from "./providerEnquiryResponse.model.js";
import { UserModel } from "../users/user.model.js";
import { ongoingEnquiryService } from "./ongoingEnquiry.service.js";
import { AdminAuditLogModel } from "../admin/adminAuditLog.model.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";

describe("Admin ongoing enquiry API and actions", () => {
    beforeEach(() => vi.restoreAllMocks());

    it("validates enquiry filters and normalizes pagination for the service", async () => {
        const result = {
            items: [],
            pagination: { page: 2, limit: 10, total: 0, totalPages: 0 },
        };
        const listSpy = vi
            .spyOn(adminOngoingEnquiryService, "listEnquiries")
            .mockResolvedValue(result as never);
        const req = {
            auth: { user: { id: "admin-id", role: "admin" } },
            query: { status: "OPEN", dispatchMode: "BROADCAST", page: "2", limit: "10" },
        } as never;
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as never;
        const next = vi.fn();

        await adminOngoingEnquiryController.listEnquiries(req, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(listSpy).toHaveBeenCalledWith({
            status: "OPEN",
            dispatchMode: "BROADCAST",
            page: 2,
            limit: 10,
        });
        expect((res as any).status).toHaveBeenCalledWith(200);
        expect((res as any).json).toHaveBeenCalledWith({ success: true, data: result });
    });

    it("rejects non-admin requests and invalid date ranges", async () => {
        const req = {
            auth: { user: { id: "provider-id", role: "provider" } },
            query: { status: "OPEN" },
        } as never;
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as never;
        const next = vi.fn();

        await adminOngoingEnquiryController.listEnquiries(req, res, next);
        expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: "FORBIDDEN" }));
        expect(adminOngoingEnquiryQuerySchema.safeParse({
            createdFrom: "2026-12-12",
            createdTo: "2026-12-01",
        }).success).toBe(false);
    });

    it("applies actual status, location, date, sort, and pagination filters", async () => {
        vi.spyOn(ongoingEnquiryService, "expireOverdueEnquiries").mockResolvedValue({ scanned: 0, expiredCount: 0 });
        const countSpy = vi.spyOn(OngoingServiceEnquiryModel, "countDocuments").mockResolvedValue(0 as never);
        const query = {
            populate: vi.fn().mockReturnThis(),
            sort: vi.fn().mockReturnThis(),
            skip: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            lean: vi.fn().mockResolvedValue([]),
        };
        vi.spyOn(OngoingServiceEnquiryModel, "find").mockReturnValue(query as never);
        vi.spyOn(ProviderEnquiryResponseModel, "countDocuments").mockResolvedValue(0 as never);
        vi.spyOn(ProviderEnquiryResponseModel, "distinct").mockResolvedValue([] as never);

        const result = await new AdminOngoingEnquiryService().listEnquiries({
            status: "OPEN",
            dispatchMode: "BROADCAST",
            locality: "Sadar",
            pinCode: "736101",
            createdFrom: "2026-12-01",
            createdTo: "2026-12-31",
            sortBy: "expiresAt",
            sortOrder: "asc",
            page: 3,
            limit: 5,
        });

        expect(countSpy).toHaveBeenCalledWith(expect.objectContaining({
            status: "OPEN",
            dispatchMode: "BROADCAST",
            "location.locality": expect.any(RegExp),
            "location.pinCode": "736101",
            createdAt: { $gte: expect.any(Date), $lte: expect.any(Date) },
        }));
        expect(query.sort).toHaveBeenCalledWith({ expiresAt: 1 });
        expect(query.skip).toHaveBeenCalledWith(10);
        expect(query.limit).toHaveBeenCalledWith(5);
        expect(result.pagination).toEqual({ page: 3, limit: 5, total: 0, totalPages: 1 });
    });

    it("requires a reason and bounds all exceptional action payloads", () => {
        expect(adminExtendOngoingEnquirySchema.safeParse({ extraDays: 31, reason: "because" }).success).toBe(false);
        expect(adminExtendOngoingEnquirySchema.safeParse({ extraDays: 7, reason: " " }).success).toBe(false);
        expect(adminCancelOngoingEnquirySchema.safeParse({ reason: "   " }).success).toBe(false);
        expect(adminRepostOngoingEnquirySchema.safeParse({ reason: "retry" }).success).toBe(true);
        expect(adminInviteProviderSchema.safeParse({ providerId: "invalid", reason: "Invite" }).success).toBe(false);
    });

    it("applies the configured extension ceiling", async () => {
        const enquiry = {
            _id: new Types.ObjectId(),
            enquiryId: "ONQ-ADMIN-EXT",
            status: "OPEN",
            expiresAt: new Date(Date.now() + 86400000),
            extensionCount: 2,
            save: vi.fn(),
        };
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enquiry as never);
        vi.spyOn(ongoingEnquiryService, "expireEnquiryIfNeeded").mockResolvedValue(enquiry as never);
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            ongoingEnquiries: { enabled: true, defaultExpiryDays: 7, maxExtensions: 2 },
        } as never);

        await expect(new AdminOngoingEnquiryService().extendEnquiryDeadline(
            { id: "admin-id", fullName: "Admin", email: "admin@nexora.in" },
            enquiry.enquiryId,
            7,
            "Operational extension"
        )).rejects.toMatchObject({ code: "MAX_EXTENSIONS_REACHED" });
        expect(enquiry.save).not.toHaveBeenCalled();
    });

    it("extends an open enquiry, persists participant notification, and audits previous and updated deadlines", async () => {
        const originalExpiry = new Date(Date.now() + 2 * 86400000);
        const enquiry = {
            _id: new Types.ObjectId(),
            enquiryId: "ONQ-ADMIN-EXTEND",
            customerId: new Types.ObjectId(),
            serviceName: "Weekly maintenance",
            status: "OPEN",
            expiresAt: originalExpiry,
            extensionCount: 0,
            save: vi.fn().mockResolvedValue(undefined),
            toObject: vi.fn().mockReturnValue({ enquiryId: "ONQ-ADMIN-EXTEND" }),
        };
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enquiry as never);
        vi.spyOn(ongoingEnquiryService, "expireEnquiryIfNeeded").mockResolvedValue(enquiry as never);
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            ongoingEnquiries: { enabled: true, defaultExpiryDays: 7, maxExtensions: 2 },
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
        } as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({
            _id: new Types.ObjectId(),
            createdAt: new Date(),
        } as never);
        const auditSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

        await new AdminOngoingEnquiryService().extendEnquiryDeadline(
            { id: "admin-id", fullName: "Admin", email: "admin@nexora.in" },
            enquiry.enquiryId,
            3,
            "Customer requested additional response time"
        );

        expect(enquiry.expiresAt.getTime()).toBe(originalExpiry.getTime() + 3 * 86400000);
        expect(enquiry.extensionCount).toBe(1);
        expect(enquiry.save).toHaveBeenCalledOnce();
        expect(CustomerNotificationModel.create).toHaveBeenCalledOnce();
        expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({
            adminId: "admin-id",
            action: "EXTEND_ONGOING_ENQUIRY",
            reason: "Customer requested additional response time",
            details: expect.objectContaining({
                previousExpiresAt: originalExpiry.toISOString(),
                newExpiresAt: enquiry.expiresAt.toISOString(),
            }),
        }));
    });

    it("cancels only through the existing cancellation workflow and records the prior status", async () => {
        const enquiry = { enquiryId: "ONQ-ADMIN-CANCEL", status: "RESPONSES_RECEIVED" };
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enquiry as never);
        vi.spyOn(ongoingEnquiryService, "cancelEnquiry").mockResolvedValue({
            enquiryId: enquiry.enquiryId,
            status: "CANCELLED",
        } as never);
        const auditSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

        await adminOngoingEnquiryService.cancelEnquiry(
            { id: "admin-id", fullName: "Admin", email: "admin@nexora.in" },
            enquiry.enquiryId,
            "Inappropriate listing"
        );

        expect(ongoingEnquiryService.cancelEnquiry).toHaveBeenCalledWith(
            "admin-id",
            enquiry.enquiryId,
            "Inappropriate listing",
            "admin"
        );
        expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({
            action: "CANCEL_ONGOING_ENQUIRY",
            details: { previousStatus: "RESPONSES_RECEIVED", updatedStatus: "CANCELLED" },
        }));
    });

    it("reposts an expired enquiry by asking the shared service to create a linked new enquiry", async () => {
        const enquiry = {
            _id: new Types.ObjectId(),
            enquiryId: "ONQ-ADMIN-OLD",
            customerId: new Types.ObjectId(),
            status: "EXPIRED",
        };
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enquiry as never);
        vi.spyOn(ongoingEnquiryService, "expireEnquiryIfNeeded").mockResolvedValue(enquiry as never);
        const repostSpy = vi.spyOn(ongoingEnquiryService, "repostEnquiry").mockResolvedValue({
            enquiry: { enquiryId: "ONQ-ADMIN-NEW" },
            invitedCount: 2,
        } as never);
        const auditSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

        await adminOngoingEnquiryService.repostExpiredEnquiry(
            { id: "admin-id", fullName: "Admin", email: "admin@nexora.in" },
            enquiry.enquiryId,
            "Customer requested retry"
        );

        expect(repostSpy).toHaveBeenCalledWith(String(enquiry.customerId), enquiry.enquiryId, {
            reason: "[Admin Retry] Customer requested retry",
        });
        expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({
            action: "REPOST_ONGOING_ENQUIRY",
            recordId: enquiry.enquiryId,
            details: expect.objectContaining({ newEnquiryId: "ONQ-ADMIN-NEW", invitedCount: 2 }),
        }));
    });

    it("updates engagement status through the shared transition rules and records an Admin audit entry", async () => {
        const engagement = { engagementId: "ONG-ADMIN-1", status: "ACTIVE" };
        vi.spyOn(OngoingEngagementModel, "findOne").mockResolvedValue(engagement as never);
        vi.spyOn(ongoingEnquiryService, "updateEngagementStatus").mockResolvedValue({
            engagementId: engagement.engagementId,
            status: "PAUSED",
        } as never);
        const auditSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

        await adminOngoingEnquiryService.updateEngagementStatus(
            { id: "admin-id", fullName: "Admin", email: "admin@nexora.in" },
            engagement.engagementId,
            "PAUSED",
            "Temporary operational hold"
        );

        expect(ongoingEnquiryService.updateEngagementStatus).toHaveBeenCalledWith(
            "admin-id",
            "admin",
            engagement.engagementId,
            "PAUSED",
            "Temporary operational hold"
        );
        expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({
            action: "UPDATE_ONGOING_ENGAGEMENT_STATUS",
            recordId: engagement.engagementId,
            details: { previousStatus: "ACTIVE", nextStatus: "PAUSED" },
        }));
    });

    it("prevents duplicate invitations and never creates a second response", async () => {
        const enquiry = {
            _id: new Types.ObjectId(),
            enquiryId: "ONQ-ADMIN-INV",
            customerId: new Types.ObjectId(),
            status: "OPEN",
            categoryName: "Electrician",
            subcategoryName: "",
            serviceName: "Electrical maintenance",
            location: { locality: "Sadar", pinCode: "736101" },
            expiresAt: new Date(Date.now() + 86400000),
        };
        const providerId = new Types.ObjectId();
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enquiry as never);
        vi.spyOn(ongoingEnquiryService, "expireEnquiryIfNeeded").mockResolvedValue(enquiry as never);
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: providerId,
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            providerProfile: {
                kycStatus: "verified",
                acceptingOngoingEnquiries: true,
                mainCategory: "Electrician",
            },
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue({ responseId: "RESP-EXISTING" }),
        } as never);
        const createSpy = vi.spyOn(ProviderEnquiryResponseModel, "create");

        await expect(adminOngoingEnquiryService.inviteAdditionalProvider(
            { id: "admin-id", fullName: "Admin", email: "admin@nexora.in" },
            enquiry.enquiryId,
            String(providerId),
            "Add another provider"
        )).rejects.toMatchObject({ code: "DUPLICATE_INVITATION" });
        expect(createSpy).not.toHaveBeenCalled();
    });

    it("creates an eligible provider invitation and persists notifications for both participants", async () => {
        const enquiry = {
            _id: new Types.ObjectId(),
            enquiryId: "ONQ-ADMIN-INVITE",
            customerId: new Types.ObjectId(),
            status: "OPEN",
            categoryName: "Electrician",
            serviceName: "Electrical maintenance",
            frequency: "WEEKLY",
            location: { locality: "Sadar", pinCode: "736101" },
            expiresAt: new Date(Date.now() + 86400000),
        };
        const provider = {
            _id: new Types.ObjectId(),
            fullName: "Bimal Provider",
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            providerProfile: {
                kycStatus: "verified",
                acceptingOngoingEnquiries: true,
                mainCategory: "Electrician",
            },
        };
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enquiry as never);
        vi.spyOn(ongoingEnquiryService, "expireEnquiryIfNeeded").mockResolvedValue(enquiry as never);
        vi.spyOn(UserModel, "findById").mockResolvedValue(provider as never);
        vi.spyOn(ongoingEnquiryService, "findEligibleProvidersForEnquiry").mockResolvedValue([provider] as never);
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(null),
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "countDocuments").mockResolvedValue(0 as never);
        vi.spyOn(ProviderEnquiryResponseModel, "create").mockResolvedValue({
            _id: new Types.ObjectId(),
            responseId: "RESP-ADMIN-NEW",
            toObject: () => ({ responseId: "RESP-ADMIN-NEW" }),
        } as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({
            _id: new Types.ObjectId(), createdAt: new Date(),
        } as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({
            _id: new Types.ObjectId(), createdAt: new Date(),
        } as never);
        const auditSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

        await adminOngoingEnquiryService.inviteAdditionalProvider(
            { id: "admin-id", fullName: "Admin", email: "admin@nexora.in" },
            enquiry.enquiryId,
            String(provider._id),
            "Broaden service coverage"
        );

        expect(ProviderNotificationModel.create).toHaveBeenCalledWith(expect.objectContaining({
            recipientId: provider._id,
            eventKey: `ongoing-invite-${enquiry.enquiryId}-${String(provider._id)}`,
        }));
        expect(CustomerNotificationModel.create).toHaveBeenCalledWith(expect.objectContaining({
            customerId: enquiry.customerId,
            eventKey: `ongoing-admin-inv-${enquiry.enquiryId}-${String(provider._id)}`,
        }));
        expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({
            action: "INVITE_PROVIDER_ONGOING_ENQUIRY",
            details: expect.objectContaining({ previousInvitedCount: 0, updatedInvitedCount: 1 }),
        }));
    });

    it("does not allow an Admin identity to select a customer proposal", async () => {
        const adminId = new Types.ObjectId();
        const customerId = new Types.ObjectId();
        vi.spyOn(ongoingEnquiryService as any, "findEnquiryByIdentifier").mockResolvedValue({
            _id: new Types.ObjectId(),
            customerId,
            status: "RESPONSES_RECEIVED",
        });
        const responseSpy = vi.spyOn(ProviderEnquiryResponseModel, "findOne");

        await expect(ongoingEnquiryService.selectProposal(
            String(adminId),
            "ONQ-ADMIN-SELECT",
            "RESP-1"
        )).rejects.toMatchObject({ code: "FORBIDDEN" });
        expect(responseSpy).not.toHaveBeenCalled();
    });
});
