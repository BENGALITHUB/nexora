import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAuditLogModel } from "../admin/adminAuditLog.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import {
    ProviderNotificationModel,
    SupportTicketModel,
} from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { SupportTicketMessageModel } from "./supportMessage.model.js";
import { supportTicketService } from "./supportTicket.service.js";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("Support Ticket Attachments & Dedicated Per-Ticket Chat", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);
    });

    it("attaches validated files when creating a ticket and rejects spoofed files", async () => {
        const userId = new Types.ObjectId().toHexString();
        const createSpy = vi
            .spyOn(SupportTicketModel, "create")
            .mockImplementation(async (doc: any) => ({
                _id: new Types.ObjectId(),
                ...doc,
                createdAt: new Date("2026-12-03T12:00:00Z"),
            }) as never);

        const created = await supportTicketService.createTicket(
            userId,
            "customer",
            {
                category: "PAYMENT_DISPUTE",
                subject: "Overcharged for spare valve",
                description: "Technician charged extra 500 without receipt.",
                bookingId: "BK-9001",
            },
            [
                {
                    originalname: "receipt.png",
                    mimetype: "image/png",
                    size: PNG_MAGIC.length,
                    buffer: PNG_MAGIC,
                } as Express.Multer.File,
            ]
        );

        expect(createSpy).toHaveBeenCalledOnce();
        expect(created.attachments).toHaveLength(1);
        expect(created.attachments[0].originalName).toBe("receipt.png");
        expect(created.creatorRole).toBe("customer");

        await expect(
            supportTicketService.createTicket(
                userId,
                "provider",
                {
                    category: "APP_ISSUE",
                    subject: "Spoofed file test",
                    description: "Trying to upload invalid binary as png.",
                },
                [
                    {
                        originalname: "fake.png",
                        mimetype: "image/png",
                        size: 8,
                        buffer: Buffer.from("NOTAPNG!"),
                    } as Express.Multer.File,
                ]
            )
        ).rejects.toMatchObject({
            statusCode: 400,
            code: "CORRUPT_OR_SPOOFED_FILE",
        });
    });

    it("keeps per-ticket chatboxes strictly isolated and enforces ticket ownership + admin access", async () => {
        const ownerId = new Types.ObjectId().toHexString();
        const otherUserId = new Types.ObjectId().toHexString();
        const adminId = new Types.ObjectId().toHexString();

        const tickets: Record<string, any> = {
            "TKT-1001": {
                _id: new Types.ObjectId(),
                ticketId: "TKT-1001",
                providerId: ownerId,
                creatorRole: "customer",
                category: "CUSTOMER_ISSUE",
                subject: "First issue",
                description: "Details for first ticket",
                status: "OPEN",
                attachments: [],
                createdAt: new Date(),
            },
            "TKT-1002": {
                _id: new Types.ObjectId(),
                ticketId: "TKT-1002",
                providerId: ownerId,
                creatorRole: "customer",
                category: "APP_ISSUE",
                subject: "Second issue",
                description: "Details for second ticket",
                status: "OPEN",
                attachments: [],
                createdAt: new Date(),
            },
        };

        const storedMessages: any[] = [];

        vi.spyOn(SupportTicketModel, "findOne").mockImplementation(((query: any) => {
            const id = query?.ticketId;
            return Promise.resolve(tickets[id] ?? null) as never;
        }) as never);

        vi.spyOn(SupportTicketMessageModel, "updateMany").mockResolvedValue({
            modifiedCount: 0,
        } as never);

        vi.spyOn(SupportTicketMessageModel, "create").mockImplementation(async (doc: any) => {
            const created = {
                _id: new Types.ObjectId(),
                ...doc,
                createdAt: new Date(),
            };
            storedMessages.push(created);
            return created as never;
        });

        vi.spyOn(SupportTicketMessageModel, "find").mockImplementation(((query: any) => {
            const filtered = storedMessages.filter((m) => m.ticketId === query.ticketId);
            return {
                sort: vi.fn().mockResolvedValue(filtered),
            } as never;
        }) as never);

        vi.spyOn(UserModel, "findById").mockImplementation((() => ({
            select: vi.fn().mockReturnThis(),
            lean: vi.fn().mockResolvedValue({ fullName: "Owner User" }),
        })) as never);

        // Owner sends to TKT-1001 and Admin replies to TKT-1001
        await supportTicketService.sendTicketMessage(
            "TKT-1001",
            ownerId,
            "customer",
            "Ananya Sen",
            "Message only for ticket 1001"
        );
        await supportTicketService.sendTicketMessage(
            "TKT-1001",
            adminId,
            "admin",
            "Admin Desk",
            "Admin reply on ticket 1001"
        );

        // Owner sends a different message to TKT-1002
        await supportTicketService.sendTicketMessage(
            "TKT-1002",
            ownerId,
            "customer",
            "Ananya Sen",
            "Message only for ticket 1002"
        );

        const chat1 = await supportTicketService.getTicketMessages(
            "TKT-1001",
            ownerId,
            "customer"
        );
        const chat2 = await supportTicketService.getTicketMessages(
            "TKT-1002",
            adminId,
            "admin"
        );

        expect(chat1.messages.map((m) => m.text)).toEqual([
            "Message only for ticket 1001",
            "Admin reply on ticket 1001",
        ]);
        expect(chat2.messages.map((m) => m.text)).toEqual([
            "Message only for ticket 1002",
        ]);

        // Unrelated user cannot view or send to TKT-1001
        await expect(
            supportTicketService.getTicketMessages("TKT-1001", otherUserId, "customer")
        ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });

        // Closed ticket rejects new messages
        tickets["TKT-1001"].status = "RESOLVED";
        await expect(
            supportTicketService.sendTicketMessage(
                "TKT-1001",
                ownerId,
                "customer",
                "Ananya Sen",
                "After close"
            )
        ).rejects.toMatchObject({ statusCode: 409, code: "TICKET_CLOSED" });
    });
});
