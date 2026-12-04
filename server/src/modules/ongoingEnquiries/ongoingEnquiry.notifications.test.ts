import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import { categoryService } from "../categories/category.service.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { setChatIo } from "../../socket/chatEmitter.js";
import {
    OngoingEngagementModel,
    OngoingServiceEnquiryModel,
    ProviderEnquiryResponseModel,
    ongoingEnquiryService,
} from "./index.js";
import { notifyProviderOngoingEnquiry } from "./ongoingEnquiry.notifications.js";

describe("Ongoing Enquiry Batch 3 – Notifications, Socket.IO & Durable Expiry", () => {
    const customerId = new Types.ObjectId();
    const provider1Id = new Types.ObjectId();
    const provider2Id = new Types.ObjectId();
    const emittedRooms: Array<{ room: string; event: string; payload: any }> = [];

    beforeEach(() => {
        vi.restoreAllMocks();
        emittedRooms.length = 0;

        const fakeIo = {
            to: (room: string) => ({
                emit: (event: string, payload: any) => {
                    emittedRooms.push({ room, event, payload });
                },
            }),
        };
        setChatIo(fakeIo as never);

        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            ongoingEnquiries: { enabled: true, defaultExpiryDays: 7, maxExtensions: 2 },
        } as never);
        vi.spyOn(categoryService, "validateActiveServiceSelection").mockResolvedValue({
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceId: "srv-1",
            serviceName: "Office Electrical Maintenance",
        });
    });

    it("broadcasts simultaneously to all eligible providers, persists notifications first, and isolates Socket.IO rooms without PII", async () => {
        vi.spyOn(UserModel, "findById").mockResolvedValue({ _id: customerId, role: "customer" } as never);
        vi.spyOn(UserModel, "find").mockReturnValue({
            limit: vi.fn().mockResolvedValue([
                { _id: provider1Id, location: { pinCode: "736101" }, providerProfile: { acceptingOngoingEnquiries: true } },
                { _id: provider2Id, location: { pinCode: "736101" }, providerProfile: { acceptingOngoingEnquiries: true } },
            ]),
        } as never);

        const enqId = new Types.ObjectId();
        vi.spyOn(OngoingServiceEnquiryModel, "create").mockResolvedValue({
            _id: enqId,
            enquiryId: "ONQ-B3-1",
            toObject: () => ({ _id: enqId, enquiryId: "ONQ-B3-1" }),
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "insertMany").mockResolvedValue([] as never);
        const persistSpy = vi
            .spyOn(ProviderNotificationModel, "create")
            .mockImplementation(async (doc: any) => ({ _id: new Types.ObjectId(), ...doc, createdAt: new Date() }) as never);

        const res = await ongoingEnquiryService.createEnquiry(String(customerId), {
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceName: "Office Electrical Maintenance",
            description: "Weekly electrical inspection.",
            location: { address: "99 Private Lane", locality: "Sadar", pinCode: "736101" },
            frequency: "WEEKLY",
            durationType: "INDEFINITE",
            startDate: "2026-12-10",
            preferredTimeWindow: "10:00 - 12:00",
            dispatchMode: "BROADCAST",
        });

        expect(res.invitedCount).toBe(2);
        expect(persistSpy).toHaveBeenCalledTimes(2);

        const ongoingEvents = emittedRooms.filter((e) => e.event === "ongoing:enquiry-new");
        expect(ongoingEvents).toHaveLength(2);
        expect(ongoingEvents.map((e) => e.room).sort()).toEqual(
            [`user:${String(provider1Id)}`, `user:${String(provider2Id)}`].sort()
        );
        // No customer street address or phone in Socket.IO payload
        expect(JSON.stringify(ongoingEvents[0].payload)).not.toContain("99 Private Lane");
    });

    it("prevents duplicate notifications when MongoDB returns E11000 on eventKey", async () => {
        vi.spyOn(ProviderNotificationModel, "create").mockRejectedValue({ code: 11000 } as never);
        const result = await notifyProviderOngoingEnquiry({
            providerId: String(provider1Id),
            eventKey: "ongoing-invite-ONQ-1-p1",
            title: "Test",
            message: "Test",
            socketEvent: "ongoing:enquiry-new",
            socketPayload: { enquiryId: "ONQ-1", updatedAt: new Date().toISOString() },
        });
        expect(result).toEqual({ persisted: false, emitted: false });
        expect(emittedRooms).toHaveLength(0);
    });

    it("delivers selection notifications to customer, winner, and competing providers", async () => {
        const enqObjId = new Types.ObjectId();
        const resp1ObjId = new Types.ObjectId();
        const engObjId = new Types.ObjectId();

        const enqDoc: any = {
            _id: enqObjId,
            enquiryId: "ONQ-SEL-1",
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

        vi.spyOn(OngoingServiceEnquiryModel, "findOne").mockResolvedValue(enqDoc);
        vi.spyOn(ProviderEnquiryResponseModel, "findOne").mockResolvedValue({
            _id: resp1ObjId,
            responseId: "RESP-1",
            enquiryObjectId: enqObjId,
            providerId: provider1Id,
            status: "PROPOSAL_SUBMITTED",
            proposedRate: 2000,
            pricingBasis: "PER_MONTH",
            proposedSchedule: "Mondays 10 AM",
            proposedStartDate: "2026-12-10",
            termsAndConditions: "Standard",
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([{ providerId: provider2Id, status: "PROPOSAL_SUBMITTED" }]),
            }),
        } as never);
        vi.spyOn(OngoingServiceEnquiryModel, "findOneAndUpdate").mockResolvedValue(enqDoc);
        vi.spyOn(ProviderEnquiryResponseModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "updateMany").mockResolvedValue({ modifiedCount: 1 } as never);
        vi.spyOn(OngoingEngagementModel, "create").mockResolvedValue([
            { _id: engObjId, engagementId: "ENG-1", toObject: () => ({ _id: engObjId, engagementId: "ENG-1" }) },
        ] as never);
        vi.spyOn(CustomerNotificationModel, "create").mockImplementation(
            async (d: any) => ({ _id: new Types.ObjectId(), ...d, createdAt: new Date() }) as never
        );
        vi.spyOn(ProviderNotificationModel, "create").mockImplementation(
            async (d: any) => ({ _id: new Types.ObjectId(), ...d, createdAt: new Date() }) as never
        );

        await ongoingEnquiryService.selectProposal(String(customerId), "ONQ-SEL-1", String(resp1ObjId));

        expect(emittedRooms.some((e) => e.room === `user:${String(customerId)}` && e.event === "ongoing:provider-selected")).toBe(true);
        expect(emittedRooms.some((e) => e.room === `user:${String(provider1Id)}` && e.event === "ongoing:provider-selected")).toBe(true);
        expect(emittedRooms.some((e) => e.room === `user:${String(provider2Id)}` && e.event === "ongoing:enquiry-updated")).toBe(true);
    });

    it("expires overdue enquiries atomically so two concurrent workers cannot notify twice", async () => {
        const enqObjId = new Types.ObjectId();
        const overdueDoc: any = {
            _id: enqObjId,
            enquiryId: "ONQ-EXP-1",
            customerId,
            serviceName: "Electrical Maintenance",
            location: { locality: "Sadar", pinCode: "736101" },
            status: "OPEN",
            expiresAt: new Date(Date.now() - 60_000),
        };

        vi.spyOn(OngoingServiceEnquiryModel, "find").mockReturnValue({
            limit: vi.fn().mockResolvedValue([overdueDoc]),
        } as never);
        const expireClaimSpy = vi.spyOn(OngoingServiceEnquiryModel, "findOneAndUpdate")
            .mockResolvedValueOnce({ ...overdueDoc, status: "EXPIRED" } as never) // Worker 1 wins
            .mockResolvedValueOnce(null); // Worker 2 loses atomic claim
        vi.spyOn(OngoingServiceEnquiryModel, "findById").mockResolvedValue({ ...overdueDoc, status: "EXPIRED" } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([{ providerId: provider1Id, status: "INVITED" }]),
            }),
        } as never);
        vi.spyOn(ProviderEnquiryResponseModel, "updateMany").mockResolvedValue({ modifiedCount: 1 } as never);
        const custNotifySpy = vi
            .spyOn(CustomerNotificationModel, "create")
            .mockImplementation(async (d: any) => ({ _id: new Types.ObjectId(), ...d, createdAt: new Date() }) as never);
        const provNotifySpy = vi
            .spyOn(ProviderNotificationModel, "create")
            .mockImplementation(async (d: any) => ({ _id: new Types.ObjectId(), ...d, createdAt: new Date() }) as never);

        const [w1, w2] = await Promise.all([
            ongoingEnquiryService.expireOverdueEnquiries(),
            ongoingEnquiryService.expireOverdueEnquiries(),
        ]);

        expect(w1.expiredCount + w2.expiredCount).toBe(1);
        expect(expireClaimSpy).toHaveBeenCalledWith(
            expect.any(Object),
            { $set: { status: "EXPIRED", expiredAt: expect.any(Date) } },
            { returnDocument: "after" }
        );
        expect(custNotifySpy).toHaveBeenCalledTimes(1);
        expect(provNotifySpy).toHaveBeenCalledTimes(1);
    });
});
