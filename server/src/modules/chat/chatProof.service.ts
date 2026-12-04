import {
    CLOUDINARY_FOLDERS,
    isCloudinaryConfigured,
    uploadBufferToCloudinary,
} from "../../utils/cloudinary.js";
import { generateChatTranscriptPng } from "../../utils/chatImageGenerator.js";
import { CustomerMessageModel } from "../customers/customer.model.js";
import { UserModel } from "../users/user.model.js";
import { ChatProofModel } from "./chatProof.model.js";

export interface ChatProofDto {
    id: string;
    proofId: string;
    bookingId: string;
    conversationId: string;
    customerName: string;
    providerName: string;
    serviceName: string;
    messageCount: number;
    arrivedAt: string;
    imageUrl: string;
    publicId: string;
    width?: number;
    height?: number;
}

export async function archiveBookingChatProof(booking: {
    bookingId: string;
    serviceName?: string;
    customerId?: unknown;
    customerName?: string;
    providerId?: unknown;
}): Promise<ChatProofDto | null> {
    if (!booking?.bookingId || !booking.customerId || !booking.providerId) {
        return null;
    }

    if (!isCloudinaryConfigured) {
        console.warn(
            `[ChatProof] Skipping Cloudinary upload for ${booking.bookingId}: Cloudinary is not configured.`
        );
        return null;
    }

    const conversationId = `CONV-${booking.bookingId}`;
    const [messages, customerUser, providerUser] = await Promise.all([
        CustomerMessageModel.find({ conversationId })
            .populate("senderId", "fullName")
            .sort({ createdAt: 1 })
            .lean(),
        UserModel.findById(booking.customerId).select("fullName").lean(),
        UserModel.findById(booking.providerId).select("fullName").lean(),
    ]);

    const customerName =
        (customerUser as any)?.fullName || booking.customerName || "Customer";
    const providerName = (providerUser as any)?.fullName || "Service Provider";
    const serviceName = booking.serviceName || "Service Booking";
    const arrivedAt = new Date();

    const { buffer, width, height } = generateChatTranscriptPng({
        bookingId: booking.bookingId,
        serviceName,
        customerName,
        providerName,
        arrivedAt,
        messages: messages.map((m: any) => ({
            senderRole: m.senderRole,
            senderName:
                m.senderId && typeof m.senderId === "object" && m.senderId.fullName
                    ? String(m.senderId.fullName)
                    : m.senderRole === "customer"
                    ? customerName
                    : providerName,
            text: String(m.text || ""),
            sentAt: m.createdAt || arrivedAt,
        })),
    });

    const uploadResult = await uploadBufferToCloudinary(buffer, {
        folder: CLOUDINARY_FOLDERS.CHAT,
        publicId: `chat-proof-${booking.bookingId}`,
        resourceType: "image",
        overwrite: true,
        tags: ["chat-proof", booking.bookingId],
    });

    const proofId = `PRF-${booking.bookingId}`;
    const saved = await ChatProofModel.findOneAndUpdate(
        { bookingId: booking.bookingId },
        {
            $set: {
                proofId,
                bookingId: booking.bookingId,
                conversationId,
                customerId: booking.customerId,
                customerName,
                providerId: booking.providerId,
                providerName,
                serviceName,
                messageCount: messages.length,
                arrivedAt,
                image: {
                    publicId: uploadResult.publicId,
                    secureUrl: uploadResult.secureUrl,
                    format: uploadResult.format || "png",
                    width: uploadResult.width ?? width,
                    height: uploadResult.height ?? height,
                    bytes: uploadResult.bytes,
                },
            },
        },
        { upsert: true, new: true }
    ).lean();

    if (!saved) return null;
    return formatChatProof(saved);
}

export function formatChatProof(doc: any): ChatProofDto {
    return {
        id: String(doc._id),
        proofId: String(doc.proofId),
        bookingId: String(doc.bookingId),
        conversationId: String(doc.conversationId),
        customerName: String(doc.customerName || "Customer"),
        providerName: String(doc.providerName || "Provider"),
        serviceName: String(doc.serviceName || "Service"),
        messageCount: Number(doc.messageCount || 0),
        arrivedAt: doc.arrivedAt
            ? new Date(doc.arrivedAt).toISOString()
            : new Date().toISOString(),
        imageUrl: String(doc.image?.secureUrl || ""),
        publicId: String(doc.image?.publicId || ""),
        width: typeof doc.image?.width === "number" ? doc.image.width : undefined,
        height: typeof doc.image?.height === "number" ? doc.image.height : undefined,
    };
}

export async function listAdminChatProofs(): Promise<ChatProofDto[]> {
    const docs = await ChatProofModel.find()
        .sort({ arrivedAt: -1, createdAt: -1 })
        .lean();
    return docs.map(formatChatProof);
}
