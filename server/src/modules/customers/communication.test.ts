import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { customerService } from "./customer.service.js";
import { evaluateBookingChatAccess } from "./chatPolicy.js";
import { BookingModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { CustomerMessageModel } from "./customer.model.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import * as chatEmitter from "../../socket/chatEmitter.js";

function mockQuery<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Batch 6: Customer–Provider Communication, Access Restrictions, Read-Only Window & Realtime Emit", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            chat: { readOnlyHoursAfterClosure: 24 },
        } as never);
    });

    it("enables chat after PROVIDER_ACCEPTED and ends (read-only) upon PROVIDER_ARRIVED", () => {
        const custId = new Types.ObjectId().toHexString();
        const provId = new Types.ObjectId().toHexString();
        const strangerId = new Types.ObjectId().toHexString();

        // Pre-acceptance REQUESTED -> disabled
        const requestedAccess = evaluateBookingChatAccess(
            { customerId: custId, providerId: provId, status: "REQUESTED", timeline: [] },
            custId,
            24
        );
        expect(requestedAccess.chatEnabled).toBe(false);
        expect(requestedAccess.canSend).toBe(false);

        // Non-participant -> forbidden
        const strangerAccess = evaluateBookingChatAccess(
            { customerId: custId, providerId: provId, status: "PROVIDER_ACCEPTED" },
            strangerId,
            24
        );
        expect(strangerAccess.isParticipant).toBe(false);
        expect(strangerAccess.canSend).toBe(false);

        // Accepted / En Route -> active and writable
        const acceptedAccess = evaluateBookingChatAccess(
            { customerId: custId, providerId: provId, status: "PROVIDER_ACCEPTED", timeline: [] },
            custId,
            24
        );
        expect(acceptedAccess.chatEnabled).toBe(true);
        expect(acceptedAccess.isReadOnly).toBe(false);
        expect(acceptedAccess.canSend).toBe(true);

        const enRouteAccess = evaluateBookingChatAccess(
            { customerId: custId, providerId: provId, status: "PROVIDER_EN_ROUTE", timeline: [] },
            provId,
            24
        );
        expect(enRouteAccess.chatEnabled).toBe(true);
        expect(enRouteAccess.isReadOnly).toBe(false);
        expect(enRouteAccess.canSend).toBe(true);

        // Arrived at customer location -> ended (read-only)
        const arrivedAccess = evaluateBookingChatAccess(
            {
                customerId: custId,
                providerId: provId,
                status: "PROVIDER_ARRIVED",
                timeline: [{ status: "PROVIDER_ARRIVED", timestamp: new Date() }],
            },
            custId,
            24
        );
        expect(arrivedAccess.chatEnabled).toBe(true);
        expect(arrivedAccess.isReadOnly).toBe(true);
        expect(arrivedAccess.canSend).toBe(false);
        expect(arrivedAccess.readOnlyReason).toMatch(/arrived/i);
    });

    it("rejects sending before PROVIDER_ACCEPTED, by non-participants, and when read-only", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();
        const strangerId = new Types.ObjectId();

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Customer User",
        } as never);

        // Before PROVIDER_ACCEPTED
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce({
            bookingId: "BK-6001",
            customerId: custId,
            providerId: provId,
            status: "REQUESTED",
            timeline: [],
        } as never);

        await expect(
            customerService.sendMessage(custId.toHexString(), {
                conversationId: "CONV-BK-6001",
                bookingId: "BK-6001",
                text: "Hello?",
            })
        ).rejects.toThrowError(/after the provider accepts/i);

        // Non-participant
        vi.spyOn(UserModel, "findById").mockResolvedValueOnce({
            _id: strangerId,
            id: strangerId.toHexString(),
            fullName: "Stranger",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce({
            bookingId: "BK-6001",
            customerId: custId,
            providerId: provId,
            status: "PROVIDER_ACCEPTED",
            timeline: [],
        } as never);

        await expect(
            customerService.sendMessage(strangerId.toHexString(), {
                conversationId: "CONV-BK-6001",
                bookingId: "BK-6001",
                text: "Sneaky message",
            })
        ).rejects.toThrowError(/Only the customer and assigned provider/i);

        // Read-only after arrival
        vi.spyOn(UserModel, "findById").mockResolvedValueOnce({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Customer User",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce({
            bookingId: "BK-6002",
            customerId: custId,
            providerId: provId,
            status: "PROVIDER_ARRIVED",
            timeline: [
                {
                    status: "PROVIDER_ARRIVED",
                    timestamp: new Date(),
                },
            ],
        } as never);

        await expect(
            customerService.sendMessage(custId.toHexString(), {
                conversationId: "CONV-BK-6002",
                bookingId: "BK-6002",
                text: "Follow up after arrival",
            })
        ).rejects.toThrowError(/arrived/i);
    });

    it("persists message and emits realtime event for valid PROVIDER_ACCEPTED participant chat", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();
        const emitSpy = vi.spyOn(chatEmitter, "emitChatMessage").mockImplementation(() => {});

        vi.spyOn(UserModel, "findById")
            .mockResolvedValueOnce({
                _id: custId,
                id: custId.toHexString(),
                fullName: "Meera Dey",
            } as never)
            .mockResolvedValueOnce({
                _id: provId,
                id: provId.toHexString(),
                fullName: "Subrata Karmakar",
            } as never);

        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce({
            bookingId: "BK-6003",
            customerId: custId,
            providerId: provId,
            status: "PROVIDER_ACCEPTED",
            timeline: [],
        } as never);

        vi.spyOn(CustomerMessageModel, "create").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
            messageId: "MSG-6003",
            conversationId: "CONV-BK-6003",
            bookingId: "BK-6003",
            senderId: custId,
            senderRole: "customer",
            recipientId: provId,
            text: "Please ring bell #2",
            read: false,
            createdAt: new Date("2026-12-02T11:30:00Z"),
        } as never);

        const saved = await customerService.sendMessage(custId.toHexString(), {
            conversationId: "CONV-BK-6003",
            bookingId: "BK-6003",
            text: "Please ring bell #2",
        });

        expect(saved.senderRole).toBe("customer");
        expect(saved.recipientId).toBe(provId.toHexString());
        expect(saved.text).toBe("Please ring bell #2");
        expect(emitSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                conversationId: "CONV-BK-6003",
                text: "Please ring bell #2",
            })
        );
    });

    it("marks unread messages read when participant retrieves conversation history", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();
        const updateSpy = vi
            .spyOn(CustomerMessageModel, "updateMany")
            .mockResolvedValueOnce({ modifiedCount: 2 } as never);
        const emitReadSpy = vi.spyOn(chatEmitter, "emitChatRead").mockImplementation(() => {});

        vi.spyOn(BookingModel, "findOne").mockReturnValueOnce(
            mockQuery({
                bookingId: "BK-6004",
                customerId: custId,
                providerId: provId,
                status: "PROVIDER_ACCEPTED",
                timeline: [],
            }) as never
        );
        vi.spyOn(CustomerMessageModel, "find").mockReturnValueOnce(mockQuery([]) as never);

        await customerService.getMessages(custId.toHexString(), "CONV-BK-6004");

        expect(updateSpy).toHaveBeenCalledWith(
            { conversationId: "CONV-BK-6004", recipientId: custId.toHexString(), read: false },
            { $set: { read: true } }
        );
        expect(emitReadSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                conversationId: "CONV-BK-6004",
                readerId: custId.toHexString(),
            })
        );
    });
});
