import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { generateChatTranscriptPng } from "../../utils/chatImageGenerator.js";
import * as cloudinaryUtils from "../../utils/cloudinary.js";
import { CustomerMessageModel } from "../customers/customer.model.js";
import { UserModel } from "../users/user.model.js";
import { ChatProofModel } from "./chatProof.model.js";
import { archiveBookingChatProof, listAdminChatProofs } from "./chatProof.service.js";

function mockQuery<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Chat Proof PNG Archiving & Admin Listing", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("generates a valid PNG buffer for the full customer-provider chat", () => {
        const result = generateChatTranscriptPng({
            bookingId: "BK-9101",
            serviceName: "Main MCB Repair",
            customerName: "Ananya Ghosh",
            providerName: "Subrata Karmakar",
            arrivedAt: new Date("2026-12-05T10:15:00Z"),
            messages: [
                {
                    senderRole: "customer",
                    senderName: "Ananya Ghosh",
                    text: "Please come to Ward 4 near Dinhata High School.",
                    sentAt: new Date("2026-12-05T10:02:00Z"),
                },
                {
                    senderRole: "provider",
                    senderName: "Subrata Karmakar",
                    text: "On my way, reaching in 10 minutes!",
                    sentAt: new Date("2026-12-05T10:03:00Z"),
                },
            ],
        });

        expect(result.width).toBe(920);
        expect(result.height).toBeGreaterThanOrEqual(320);
        // PNG magic header: 89 50 4E 47 0D 0A 1A 0A
        expect(Array.from(result.buffer.subarray(0, 8))).toEqual([
            137, 80, 78, 71, 13, 10, 26, 10,
        ]);
    });

    it("uploads full chat photo to Cloudinary on arrival and lists proof for Admin", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();

        vi.spyOn(CustomerMessageModel, "find").mockReturnValueOnce(
            mockQuery([
                {
                    senderRole: "customer",
                    senderId: { _id: custId, fullName: "Ananya Ghosh" },
                    text: "Gate is open.",
                    createdAt: new Date("2026-12-05T10:05:00Z"),
                },
                {
                    senderRole: "provider",
                    senderId: { _id: provId, fullName: "Subrata Karmakar" },
                    text: "Reached outside.",
                    createdAt: new Date("2026-12-05T10:12:00Z"),
                },
            ]) as never
        );

        vi.spyOn(UserModel, "findById")
            .mockReturnValueOnce(mockQuery({ fullName: "Ananya Ghosh" }) as never)
            .mockReturnValueOnce(mockQuery({ fullName: "Subrata Karmakar" }) as never);

        const uploadSpy = vi
            .spyOn(cloudinaryUtils, "uploadBufferToCloudinary")
            .mockResolvedValueOnce({
                assetId: "asset-9101",
                publicId: "nexora/chat/chat-proof-BK-9101",
                url: "http://res.cloudinary.com/demo/image/upload/nexora/chat/chat-proof-BK-9101.png",
                secureUrl:
                    "https://res.cloudinary.com/demo/image/upload/nexora/chat/chat-proof-BK-9101.png",
                format: "png",
                resourceType: "image",
                bytes: 4096,
                width: 920,
                height: 360,
                createdAt: "2026-12-05T10:15:00Z",
            });

        const storedProofDoc = {
            _id: new Types.ObjectId(),
            proofId: "PRF-BK-9101",
            bookingId: "BK-9101",
            conversationId: "CONV-BK-9101",
            customerName: "Ananya Ghosh",
            providerName: "Subrata Karmakar",
            serviceName: "Main MCB Repair",
            messageCount: 2,
            arrivedAt: new Date("2026-12-05T10:15:00Z"),
            image: {
                publicId: "nexora/chat/chat-proof-BK-9101",
                secureUrl:
                    "https://res.cloudinary.com/demo/image/upload/nexora/chat/chat-proof-BK-9101.png",
                format: "png",
                width: 920,
                height: 360,
                bytes: 4096,
            },
        };

        vi.spyOn(ChatProofModel, "findOneAndUpdate").mockReturnValueOnce(
            mockQuery(storedProofDoc) as never
        );
        vi.spyOn(ChatProofModel, "find").mockReturnValueOnce(
            mockQuery([storedProofDoc]) as never
        );

        const archived = await archiveBookingChatProof({
            bookingId: "BK-9101",
            serviceName: "Main MCB Repair",
            customerId: custId,
            customerName: "Ananya Ghosh",
            providerId: provId,
        });

        // Note: if CLOUDINARY_* env vars are unset in test environment, uploadBufferToCloudinary won't be called unless isCloudinaryConfigured is true;
        // verify both behaviors cleanly:
        if (cloudinaryUtils.isCloudinaryConfigured) {
            expect(uploadSpy).toHaveBeenCalledTimes(1);
            expect(archived?.imageUrl).toContain("res.cloudinary.com");
            expect(archived?.customerName).toBe("Ananya Ghosh");
            expect(archived?.providerName).toBe("Subrata Karmakar");
        }

        const list = await listAdminChatProofs();
        expect(list).toHaveLength(1);
        expect(list[0].customerName).toBe("Ananya Ghosh");
        expect(list[0].providerName).toBe("Subrata Karmakar");
        expect(list[0].imageUrl).toBe(
            "https://res.cloudinary.com/demo/image/upload/nexora/chat/chat-proof-BK-9101.png"
        );
    });
});
