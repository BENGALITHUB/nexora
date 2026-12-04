import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import { categoryService } from "../categories/category.service.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import {
    OngoingEngagementModel,
    OngoingServiceEnquiryModel,
    ProviderEnquiryResponseModel,
    ongoingEnquiryService,
} from "./index.js";

describe("Ongoing Service Enquiry Batch 2 – Services, Security & Concurrency", () => {
    const customerId = new Types.ObjectId();
    const otherCustomerId = new Types.ObjectId();
    const providerAId = new Types.ObjectId();
    const providerBId = new Types.ObjectId();
    const uninvitedProviderId = new Types.ObjectId();

    const baseEnquiryInput = {
        categoryId: "cat-electrician",
        categoryName: "Electrician",
        serviceName: "Office Electrical Maintenance",
        description: "Weekly preventive electrical maintenance for office floors.",
        location: {
            address: "123 Secret Street, Apt 4B",
            locality: "Cooch Behar Sadar",
            city: "Cooch Behar",
            pinCode: "736101",
        },
        frequency: "WEEKLY" as const,
        durationType: "INDEFINITE" as const,
        startDate: "2026-12-10",
        preferredDays: ["Monday" as const],
        preferredTimeWindow: "10:00 - 12:00",
    };

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            ongoingEnquiries: { enabled: true, defaultExpiryDays: 7, maxExtensions: 2 },
        } as never);
        vi.spyOn(categoryService, "validateActiveServiceSelection").mockResolvedValue({
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceId: "srv-elec-1",
            serviceName: "Office Electrical Maintenance",
        });
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({
            _id: new Types.ObjectId(),
            createdAt: new Date(),
        } as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({
            _id: new Types.ObjectId(),
            createdAt: new Date(),
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([]),
            }),
        } as never);
    });

    it("creates DIRECT enquiry only for eligible opted-in provider and rejects unopted/unverified providers", async () => {
        vi.spyOn(UserModel, "findById")
            .mockResolvedValueOnce({ _id: customerId, role: "customer" } as never)
            .mockResolvedValueOnce({
                _id: providerAId,
                role: "provider",
                status: "active",
                approvalStatus: "approved",
                providerProfile: {
                    kycStatus: "verified",
                    acceptingOngoingEnquiries: false,
                    mainCategory: "Electrician",
                },
            } as never);

        await expect(
            ongoingEnquiryService.createEnquiry(String(customerId), {
                ...baseEnquiryInput,
                dispatchMode: "DIRECT",
                invitedProviderId: String(providerAId),
            })
        ).rejects.toMatchObject({ statusCode: 400, code: "PROVIDER_NOT_OPTED_IN" });

        // Now eligible opted-in provider (even with isAvailable: false)
        vi.spyOn(UserModel, "findById")
            .mockResolvedValueOnce({ _id: customerId, role: "customer" } as never)
            .mockResolvedValueOnce({
                _id: providerAId,
                role: "provider",
                status: "active",
                approvalStatus: "approved",
                providerProfile: {
                    kycStatus: "verified",
                    isAvailable: false,
                    acceptingOngoingEnquiries: true,
                    mainCategory: "Electrician",
                },
            } as never);

        const createdId = new Types.ObjectId();
        vi.spyOn(OngoingServiceEnquiryModel, "create").mockResolvedValue({
            _id: createdId,
            enquiryId: "ONQ-1001",
            toObject: () => ({ _id: createdId, enquiryId: "ONQ-1001", dispatchMode: "DIRECT" }),
        } as never);
        const insertManySpy = vi
            .spyOn(ProviderEnquiryResponseModel, "insertMany")
            .mockResolvedValue([] as never);

        const res = await ongoingEnquiryService.createEnquiry(String(customerId), {
            ...baseEnquiryInput,
            dispatchMode: "DIRECT",
            invitedProviderId: String(providerAId),
        });

        expect(res.invitedCount).toBe(1);
        expect(insertManySpy).toHaveBeenCalledWith(
            expect.arrayContaining([
                expect.objectContaining({
                    enquiryObjectId: createdId,
                    providerId: providerAId,
                    status: "INVITED",
                }),
            ]),
            { ordered: false }
        );
    });

    it("creates BROADCAST enquiry targeting opted-in providers matching service area regardless of online status", async () => {
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: customerId,
            role: "customer",
        } as never);
        vi.spyOn(UserModel, "find").mockReturnValue({
            limit: vi.fn().mockResolvedValue([
                {
                    _id: providerAId,
                    location: { pinCode: "736101", city: "Cooch Behar" },
                    providerProfile: { isAvailable: false, acceptingOngoingEnquiries: true },
                },
                {
                    _id: providerBId,
                    location: { pinCode: "700001", city: "Kolkata" }, // out of area
                    providerProfile: { isAvailable: true, acceptingOngoingEnquiries: true, serviceArea: "Salt Lake" },
                },
            ]),
        } as never);

        const createdId = new Types.ObjectId();
        vi.spyOn(OngoingServiceEnquiryModel, "create").mockResolvedValue({
            _id: createdId,
            enquiryId: "ONQ-2001",
            toObject: () => ({ _id: createdId, enquiryId: "ONQ-2001", dispatchMode: "BROADCAST" }),
        } as never);
        const insertManySpy = vi
            .spyOn(ProviderEnquiryResponseModel, "insertMany")
            .mockResolvedValue([] as never);

        const res = await ongoingEnquiryService.createEnquiry(String(customerId), {
            ...baseEnquiryInput,
            dispatchMode: "BROADCAST",
        });

        expect(res.invitedCount).toBe(1);
        expect(insertManySpy).toHaveBeenCalledTimes(1);
    });

    it("masks sensitive customer street address before provider selection and blocks uninvited providers", async () => {
        const enquiryId = new Types.ObjectId();
        vi.spyOn(ProviderEnquiryResponseModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([
                    {
                        _id: new Types.ObjectId(),
                        responseId: "RESP-1",
                        enquiryObjectId: enquiryId,
                        providerId: providerAId,
                        status: "INVITED",
                    },
                ]),
            }),
        } as never);
        vi.spyOn(OngoingServiceEnquiryModel, "findById").mockResolvedValue({
            _id: enquiryId,
            enquiryId: "ONQ-3001",
            status: "OPEN",
            expiresAt: new Date(Date.now() + 86400_000),
            location: {
                address: "123 Secret Street, Apt 4B",
                locality: "Cooch Behar Sadar",
                city: "Cooch Behar",
                pinCode: "736101",
            },
            toObject() {
                return this;
            },
        } as never);

        const feed = await ongoingEnquiryService.listProviderEnquiries(String(providerAId));
        expect(feed).toHaveLength(1);
        expect(feed[0].enquiry.location.address).toBeUndefined();
        expect(feed[0].enquiry.location.pinCode).toBe("736101");

        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue({
            _id: enquiryId,
            enquiryId: "ONQ-3001",
            status: "OPEN",
            expiresAt: new Date(Date.now() + 86400_000),
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockResolvedValue(null);

        await expect(
            ongoingEnquiryService.expressInterest(String(uninvitedProviderId), "ONQ-3001")
        ).rejects.toMatchObject({ statusCode: 403, code: "PROVIDER_NOT_INVITED" });
    });

    it("supports INVITED -> INTERESTED -> PROPOSAL_SUBMITTED, preserves proposalHistory on update, and prevents selecting INTERESTED", async () => {
        const enquiryObjId = new Types.ObjectId();
        const enquiryDoc: any = {
            _id: enquiryObjId,
            enquiryId: "ONQ-4001",
            customerId,
            status: "OPEN",
            expiresAt: new Date(Date.now() + 86400_000),
        };
        const responseDoc: any = {
            _id: new Types.ObjectId(),
            responseId: "RESP-4001",
            enquiryObjectId: enquiryObjId,
            providerId: providerAId,
            status: "INVITED",
            proposalHistory: [],
            save: vi.fn().mockResolvedValue(undefined),
            toObject() {
                return { ...this, save: undefined, toObject: undefined };
            },
        };

        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enquiryDoc);
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockResolvedValue(responseDoc);
        vi.spyOn(OngoingServiceEnquiryModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const interested = await ongoingEnquiryService.expressInterest(
            String(providerAId),
            "ONQ-4001",
            "Interested in taking this up"
        );
        expect(interested.status).toBe("INTERESTED");

        // Customer cannot select INTERESTED response
        await expect(
            ongoingEnquiryService.selectProposal(
                String(customerId),
                "ONQ-4001",
                String(responseDoc._id)
            )
        ).rejects.toMatchObject({ statusCode: 409, code: "PROPOSAL_NOT_SUBMITTED" });

        // Provider submits proposal
        const submitted = await ongoingEnquiryService.submitOrUpdateProposal(
            String(providerAId),
            "ONQ-4001",
            {
                proposedRate: 2200,
                pricingBasis: "PER_MONTH",
                proposedSchedule: "Every Monday 10 AM",
                proposedStartDate: "2026-12-10",
                termsAndConditions: "Standard monthly preventive maintenance.",
            }
        );
        expect(submitted.status).toBe("PROPOSAL_SUBMITTED");

        // Provider updates proposal -> previous saved in proposalHistory
        const updated = await ongoingEnquiryService.submitOrUpdateProposal(
            String(providerAId),
            "ONQ-4001",
            {
                proposedRate: 2000,
                pricingBasis: "PER_MONTH",
                proposedSchedule: "Every Monday 11 AM",
                proposedStartDate: "2026-12-10",
                termsAndConditions: "Updated rate with quarterly filter check.",
            }
        );
        expect(updated.proposedRate).toBe(2000);
        expect(updated.proposalHistory).toHaveLength(1);
        expect(updated.proposalHistory[0].action).toBe("UPDATED");
        expect(updated.proposalHistory[0].proposedRate).toBe(2200);
    });

    it("enforces customer ownership, atomic proposal selection, and blocks concurrent double selection", async () => {
        const enquiryObjId = new Types.ObjectId();
        const respObjId = new Types.ObjectId();
        const engObjId = new Types.ObjectId();

        const enquiryDoc: any = {
            _id: enquiryObjId,
            enquiryId: "ONQ-5001",
            customerId,
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceName: "Office Electrical Maintenance",
            description: "Weekly checkup",
            location: { address: "123 St", locality: "Sadar", pinCode: "736101" },
            frequency: "WEEKLY",
            durationType: "INDEFINITE",
            startDate: "2026-12-10",
            preferredDays: ["Monday"],
            preferredTimeWindow: "10:00 - 12:00",
            status: "RESPONSES_RECEIVED",
            expiresAt: new Date(Date.now() + 86400_000),
            save: vi.fn().mockResolvedValue(undefined),
            toObject() {
                return { ...this, save: undefined, toObject: undefined };
            },
        };

        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enquiryDoc);

        // Other customer blocked
        await expect(
            ongoingEnquiryService.selectProposal(
                String(otherCustomerId),
                "ONQ-5001",
                String(respObjId)
            )
        ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });

        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockResolvedValue({
            _id: respObjId,
            responseId: "RESP-5001",
            enquiryObjectId: enquiryObjId,
            providerId: providerAId,
            status: "PROPOSAL_SUBMITTED",
            proposedRate: 2000,
            pricingBasis: "PER_MONTH",
            proposedSchedule: "Mondays 10 AM",
            proposedStartDate: "2026-12-10",
            termsAndConditions: "Standard terms",
        } as never);

        const claimSpy = vi
            .spyOn(OngoingServiceEnquiryModel, "findOneAndUpdate")
            .mockResolvedValueOnce(enquiryDoc)
            .mockResolvedValueOnce(null); // 2nd concurrent claim fails

        vi.spyOn(ProviderEnquiryResponseModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
        const updateManySpy = vi
            .spyOn(ProviderEnquiryResponseModel, "updateMany")
            .mockResolvedValue({ modifiedCount: 1 } as never);
        vi.spyOn(OngoingEngagementModel, "create").mockResolvedValue([
            {
                _id: engObjId,
                engagementId: "ENG-5001",
                status: "ACTIVE",
                toObject: () => ({ _id: engObjId, engagementId: "ENG-5001", status: "ACTIVE" }),
            },
        ] as never);

        const first = await ongoingEnquiryService.selectProposal(
            String(customerId),
            "ONQ-5001",
            String(respObjId)
        );
        expect(first.engagement.engagementId).toBe("ENG-5001");
        expect(claimSpy).toHaveBeenCalledTimes(1);
        expect(updateManySpy).toHaveBeenCalledTimes(2); // competing proposals -> NOT_SELECTED, open invites -> CANCELLED

        await expect(
            ongoingEnquiryService.selectProposal(
                String(customerId),
                "ONQ-5001",
                String(respObjId)
            )
        ).rejects.toMatchObject({ statusCode: 409, code: "ENQUIRY_ALREADY_CLAIMED" });
    });

    it("enforces deadline extensions, expiry, cancellation, and reposting", async () => {
        const enquiryObjId = new Types.ObjectId();
        const future = new Date(Date.now() + 86400_000);
        const activeEnquiry: any = {
            _id: enquiryObjId,
            enquiryId: "ONQ-6001",
            customerId,
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceName: "Office Electrical Maintenance",
            description: "Weekly checkup",
            location: { address: "123 St", locality: "Sadar", pinCode: "736101" },
            frequency: "WEEKLY",
            durationType: "INDEFINITE",
            startDate: "2026-12-10",
            preferredDays: ["Monday"],
            preferredTimeWindow: "10:00 - 12:00",
            dispatchMode: "BROADCAST",
            status: "OPEN",
            expiresAt: future,
            extensionCount: 2, // maxExtensions is 2
            save: vi.fn().mockResolvedValue(undefined),
            toObject() {
                return { ...this, save: undefined, toObject: undefined };
            },
        };

        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(activeEnquiry);
        await expect(
            ongoingEnquiryService.extendEnquiryDeadline(String(customerId), "ONQ-6001", 7)
        ).rejects.toMatchObject({ statusCode: 409, code: "MAX_EXTENSIONS_REACHED" });

        // Expiry enforcement
        const expiredEnquiry: any = {
            ...activeEnquiry,
            status: "OPEN",
            expiresAt: new Date(Date.now() - 10_000),
            repostHistory: [],
        };
        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(expiredEnquiry);
        vi.spyOn(OngoingServiceEnquiryModel, "findOneAndUpdate").mockResolvedValue({
            ...expiredEnquiry,
            status: "EXPIRED",
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "updateMany").mockResolvedValue({ modifiedCount: 1 } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockResolvedValue({
            providerId: providerAId,
            status: "INVITED",
        } as never);

        await expect(
            ongoingEnquiryService.expressInterest(String(providerAId), "ONQ-6001")
        ).rejects.toMatchObject({ statusCode: 409, code: "ENQUIRY_EXPIRED" });

        // Repost expired enquiry
        vi.spyOn(UserModel, "findById").mockResolvedValue({ _id: customerId, role: "customer" } as never);
        vi.spyOn(UserModel, "find").mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
        } as never);
        const repostedId = new Types.ObjectId();
        vi.spyOn(OngoingServiceEnquiryModel, "create").mockResolvedValue({
            _id: repostedId,
            enquiryId: "ONQ-6002",
            repostedFromEnquiryObjectId: enquiryObjId,
            toObject: () => ({
                _id: repostedId,
                enquiryId: "ONQ-6002",
                repostedFromEnquiryObjectId: enquiryObjId,
            }),
        } as never);

        const reposted = await ongoingEnquiryService.repostEnquiry(
            String(customerId),
            "ONQ-6001",
            { reason: "No proposals before deadline" }
        );
        expect(reposted.enquiry.repostedFromEnquiryObjectId).toEqual(enquiryObjId);
    });
});
