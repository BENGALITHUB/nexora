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

    it("enables chat only after PROVIDER_ACCEPTED, restricts to two participants, and enforces read-only after configured closure window", () => {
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

        // Closed 30h ago with 24h window -> read-only
        const closedAt = new Date(Date.now() - 30 * 3_600_000);
        const expiredAccess = evaluateBookingChatAccess(
            {
                customerId: custId,
                providerId: provId,
                status: "PAYMENT_COMPLETED",
                timeline: [{ status: "PAYMENT_COMPLETED", timestamp: closedAt }],
            },
            custId,
            24
        );
        expect(expiredAccess.chatEnabled).toBe(true);
        expect(expiredAccess.isReadOnly).toBe(true);
        expect(expiredAccess.canSend).toBe(false);

        // Closed 2h ago with 24h window -> still writable
        const activeClosedAt = new Date(Date.now() - 2 * 3_600_000);
        const openAccess = evaluateBookingChatAccess(
            {
                customerId: custId,
                providerId: provId,
                status: "SERVICE_COMPLETED",
                timeline: [{ status: "SERVICE_COMPLETED", timestamp: activeClosedAt }],
            },
            provId,
            24
        );
        expect(openAccess.chatEnabled).toBe(true);
        expect(openAccess.isReadOnly).toBe(false);
        expect(openAccess.canSend).toBe(true);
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

        // Read-only expired
        vi.spyOn(UserModel, "findById").mockResolvedValueOnce({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Customer User",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockResolvedValueOnce({
            bookingId: "BK-6002",
            customerId: custId,
            providerId: provId,
            status: "RATING_COMPLETED",
            timeline: [
                {
                    status: "RATING_COMPLETED",
                    timestamp: new Date(Date.now() - 48 * 3_600_000),
                },
            ],
        } as never);

        await expect(
            customerService.sendMessage(custId.toHexString(), {
                conversationId: "CONV-BK-6002",
                bookingId: "BK-6002",
                text: "Follow up after 48 hours",
            })
        ).rejects.toThrowError(/read-only/i);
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
