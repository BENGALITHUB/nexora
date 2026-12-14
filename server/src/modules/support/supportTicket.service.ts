import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { cleanupTempFile, validateMagicBytes } from "../../middleware/upload.js";
import { ApiError } from "../../utils/apiError.js";
import {
    CLOUDINARY_FOLDERS,
    isCloudinaryConfigured,
} from "../../utils/cloudinary.js";
import {
    emitSupportTicketMessage,
    emitSupportTicketUpdated,
} from "../../socket/chatEmitter.js";
import { recordAuditLog } from "../admin/adminAuditLog.model.js";
import { createCustomerNotification } from "../customers/notificationDispatcher.js";
import { uploadAndPersistMedia } from "../media/media.service.js";
import {
    ProviderNotificationModel,
    SupportTicketModel,
} from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { SupportTicketMessageModel } from "./supportMessage.model.js";

export type SupportAttachmentDto = {
    publicId: string;
    secureUrl: string;
    resourceType: string;
    format?: string;
    originalName?: string;
    mimeType?: string;
    bytes?: number;
};

export type SupportTicketDto = {
    id: string;
    ticketId: string;
    creatorId: string;
    creatorRole: "customer" | "provider";
    creatorName?: string;
    creatorEmail?: string;
    creatorMobile?: string;
    category:
        | "PAYMENT_DISPUTE"
        | "CUSTOMER_ISSUE"
        | "KYC_INQUIRY"
        | "APP_ISSUE"
        | "SAFETY_REPORT";
    subject: string;
    description: string;
    bookingId?: string;
    attachments: SupportAttachmentDto[];
    status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
    createdAt: string;
    updatedAt?: string;
    resolutionNote?: string;
    messageCount: number;
    unreadCount: number;
};

export type SupportTicketMessageDto = {
    id: string;
    messageId: string;
    ticketId: string;
    senderId: string;
    senderRole: "customer" | "provider" | "admin";
    senderName: string;
    text: string;
    attachments: SupportAttachmentDto[];
    sentAt: string;
};

function sanitizeAttachments(raw: unknown): SupportAttachmentDto[] {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item) => ({
            publicId: String(item.publicId || ""),
            secureUrl: String(item.secureUrl || ""),
            resourceType: String(item.resourceType || "image"),
            ...(item.format ? { format: String(item.format) } : {}),
            ...(item.originalName ? { originalName: String(item.originalName) } : {}),
            ...(item.mimeType ? { mimeType: String(item.mimeType) } : {}),
            ...(typeof item.bytes === "number" ? { bytes: item.bytes } : {}),
        }))
        .filter((item) => Boolean(item.secureUrl));
}

function formatMessage(doc: any): SupportTicketMessageDto {
    return {
        id: String(doc._id),
        messageId: String(doc.messageId),
        ticketId: String(doc.ticketId),
        senderId: String(doc.senderId),
        senderRole: doc.senderRole,
        senderName: String(doc.senderName || "Support User"),
        text: String(doc.text || ""),
        attachments: sanitizeAttachments(doc.attachments),
        sentAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    };
}

function formatTicket(
    doc: any,
    stats?: { messageCount?: number; unreadCount?: number }
): SupportTicketDto {
    const populatedUser =
        doc.providerId && typeof doc.providerId === "object" && "fullName" in doc.providerId
            ? doc.providerId
            : null;
    const creatorId = populatedUser
        ? String(populatedUser._id || populatedUser.id)
        : String(doc.providerId);
    const creatorRole: "customer" | "provider" =
        doc.creatorRole === "provider" || populatedUser?.role === "provider"
            ? "provider"
            : "customer";

    return {
        id: String(doc._id),
        ticketId: String(doc.ticketId),
        creatorId,
        creatorRole,
        ...(populatedUser
            ? {
                  creatorName: String(populatedUser.fullName || ""),
                  creatorEmail: String(populatedUser.email || ""),
                  creatorMobile: String(populatedUser.mobile || ""),
              }
            : {}),
        category: doc.category,
        subject: String(doc.subject),
        description: String(doc.description),
        bookingId: doc.bookingId ? String(doc.bookingId) : undefined,
        attachments: sanitizeAttachments(doc.attachments),
        status: doc.status,
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : "",
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
        resolutionNote: doc.adminRemarks ? String(doc.adminRemarks) : undefined,
        messageCount: stats?.messageCount ?? 0,
        unreadCount: stats?.unreadCount ?? 0,
    };
}

async function processSupportAttachments(
    userId: string,
    files: Express.Multer.File[] = [],
    entityType: "SupportTicket" | "SupportTicketMessage"
): Promise<SupportAttachmentDto[]> {
    const uploadedAttachments: SupportAttachmentDto[] = [];

    for (const file of files) {
        if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
            throw new ApiError(
                400,
                "CORRUPT_OR_SPOOFED_FILE",
                `File "${file.originalname}" does not match a valid image or document signature.`
            );
        }

        try {
            if (process.env.NODE_ENV === "test" || !isCloudinaryConfigured) {
                const isInlinePreviewable =
                    file.buffer &&
                    file.buffer.length <= 2 * 1024 * 1024 &&
                    (file.mimetype.startsWith("image/") || file.mimetype === "application/pdf");
                const secureUrl = isInlinePreviewable
                    ? `data:${file.mimetype};base64,${file.buffer.toString("base64")}`
                    : `https://res.cloudinary.com/nexora/raw/upload/${encodeURIComponent(
                          file.originalname || "attachment"
                      )}`;
                uploadedAttachments.push({
                    publicId: `local_support_${randomUUID()}`,
                    secureUrl,
                    resourceType: file.mimetype.startsWith("image/") ? "image" : "raw",
                    format: file.originalname?.split(".").pop()?.toLowerCase(),
                    originalName: file.originalname,
                    mimeType: file.mimetype,
                    bytes: file.size,
                });
            } else {
                const uploaded = await uploadAndPersistMedia({
                    file: file.buffer ? file : file.path,
                    folder: CLOUDINARY_FOLDERS.GENERAL,
                    usage: "support_ticket_attachment",
                    originalName: file.originalname,
                    isPublic: true,
                    deliveryType: "upload",
                    relatedEntityId: userId,
                    relatedEntityType: entityType,
                    uploadedBy: userId,
                });
                uploadedAttachments.push({
                    publicId: uploaded.publicId,
                    secureUrl: uploaded.secureUrl,
                    resourceType: uploaded.resourceType || "image",
                    format: uploaded.format,
                    originalName: file.originalname,
                    mimeType: file.mimetype,
                    bytes: file.size,
                });
            }
        } finally {
            if (file.path) {
                await cleanupTempFile(file.path);
            }
        }
    }

    return uploadedAttachments;
}

async function loadMessageStatsMap(
    ticketIds: string[],
    viewerRole: "admin" | "creator"
): Promise<Map<string, { messageCount: number; unreadCount: number }>> {
    const map = new Map<string, { messageCount: number; unreadCount: number }>();
    if (ticketIds.length === 0) return map;

    const unreadField = viewerRole === "admin" ? "$readByAdmin" : "$readByCreator";
    const rows = await SupportTicketMessageModel.aggregate([
        { $match: { ticketId: { $in: ticketIds } } },
        {
            $group: {
                _id: "$ticketId",
                messageCount: { $sum: 1 },
                unreadCount: {
                    $sum: {
                        $cond: [{ $eq: [unreadField, false] }, 1, 0],
                    },
                },
            },
        },
    ]);

    for (const row of rows) {
        map.set(String(row._id), {
            messageCount: Number(row.messageCount || 0),
            unreadCount: Number(row.unreadCount || 0),
        });
    }
    return map;
}

async function findTicketAndAuthorize(
    ticketIdentifier: string,
    viewerId: string,
    viewerRole: "customer" | "provider" | "admin"
) {
    const cleanId = String(ticketIdentifier || "").trim();
    if (!cleanId) {
        throw new ApiError(400, "TICKET_ID_REQUIRED", "Ticket ID is required.");
    }

    const query = Types.ObjectId.isValid(cleanId)
        ? { $or: [{ ticketId: cleanId }, { _id: cleanId }] }
        : { ticketId: cleanId };

    const ticket = await SupportTicketModel.findOne(query);
    if (!ticket) {
        throw new ApiError(404, "TICKET_NOT_FOUND", "Support ticket not found.");
    }

    if (viewerRole !== "admin" && String(ticket.providerId) !== String(viewerId)) {
        throw new ApiError(
            403,
            "FORBIDDEN",
            "You do not have permission to access this support ticket."
        );
    }

    return ticket;
}

class SupportTicketService {
    async createTicket(
        userId: string,
        creatorRole: "customer" | "provider",
        data: {
            category:
                | "PAYMENT_DISPUTE"
                | "CUSTOMER_ISSUE"
                | "KYC_INQUIRY"
                | "APP_ISSUE"
                | "SAFETY_REPORT";
            subject: string;
            description: string;
            bookingId?: string;
        },
        files: Express.Multer.File[] = []
    ): Promise<SupportTicketDto> {
        const attachments = await processSupportAttachments(
            userId,
            files,
            "SupportTicket"
        );
        const ticketId = `TKT-${Math.floor(1000 + Math.random() * 9000)}-${Date.now()
            .toString()
            .slice(-3)}`;

        const ticket = await SupportTicketModel.create({
            ticketId,
            providerId: userId,
            creatorRole,
            category: data.category,
            subject: data.subject,
            description: data.description,
            bookingId: data.bookingId || undefined,
            attachments,
            status: "OPEN",
        });

        if (creatorRole === "customer") {
            await createCustomerNotification(
                userId,
                "SYSTEM",
                `Support Ticket Opened: #${ticketId}`,
                `Your support complaint "${data.subject}" has been logged with the NEXORA team.`,
                "/customer/support",
                {
                    emailEventType: "COMPLAINT_UPDATED",
                    idempotencyKey: `ticket-open-${ticketId}`,
                }
            );
        } else {
            await ProviderNotificationModel.create({
                recipientId: userId,
                type: "ANNOUNCEMENT",
                title: `Support Ticket Opened: #${ticketId}`,
                message: `Your support ticket "${data.subject}" has been logged with the NEXORA support desk.`,
                link: "/provider/help",
                read: false,
            }).catch(() => {});
        }

        return formatTicket(ticket, { messageCount: 0, unreadCount: 0 });
    }

    async getUserTickets(userId: string): Promise<SupportTicketDto[]> {
        const docs = await SupportTicketModel.find({ providerId: userId }).sort({
            createdAt: -1,
        });
        const statsMap = await loadMessageStatsMap(
            docs.map((d) => String(d.ticketId)),
            "creator"
        ).catch(() => new Map());

        return docs.map((t) => formatTicket(t, statsMap.get(String(t.ticketId))));
    }

    async getAdminTickets(filters: {
        status?: string;
        creatorRole?: string;
    } = {}): Promise<SupportTicketDto[]> {
        const query: Record<string, unknown> = {};
        if (filters.status && filters.status !== "ALL") {
            query.status = filters.status;
        }
        if (filters.creatorRole && filters.creatorRole !== "ALL") {
            query.creatorRole = filters.creatorRole;
        }

        const docs = await SupportTicketModel.find(query)
            .populate("providerId", "fullName email mobile role")
            .sort({ createdAt: -1 });

        const statsMap = await loadMessageStatsMap(
            docs.map((d) => String(d.ticketId)),
            "admin"
        ).catch(() => new Map());

        return docs.map((t) => formatTicket(t, statsMap.get(String(t.ticketId))));
    }

    async updateAdminTicket(
        ticketIdentifier: string,
        adminUser: { id: string; fullName: string; email: string },
        updates: {
            status?: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
            adminRemarks?: string;
        },
        ip: string
    ): Promise<SupportTicketDto> {
        const ticket = await findTicketAndAuthorize(
            ticketIdentifier,
            adminUser.id,
            "admin"
        );

        if (updates.status) {
            ticket.status = updates.status;
            if (updates.status === "RESOLVED") {
                ticket.resolvedAt = new Date();
            }
        }
        if (typeof updates.adminRemarks === "string") {
            ticket.adminRemarks = updates.adminRemarks.trim();
        }
        await ticket.save();

        await ticket.populate("providerId", "fullName email mobile role");

        await recordAuditLog({
            admin: {
                id: adminUser.id,
                fullName: adminUser.fullName,
                email: adminUser.email,
            },
            action: "UPDATE_SUPPORT_TICKET",
            module: "Complaints & Support",
            recordId: ticket.ticketId,
            reason: updates.adminRemarks || `Updated ticket status to ${ticket.status}`,
            details: {
                status: ticket.status,
                ticketId: ticket.ticketId,
            },
            ip,
        });

        const creatorId =
            ticket.providerId && typeof ticket.providerId === "object" && "_id" in ticket.providerId
                ? String((ticket.providerId as any)._id)
                : String(ticket.providerId);
        const creatorRole: "customer" | "provider" =
            ticket.creatorRole === "provider" ||
            (ticket.providerId as any)?.role === "provider"
                ? "provider"
                : "customer";

        if (creatorRole === "customer") {
            await createCustomerNotification(
                creatorId,
                "SYSTEM",
                `Ticket #${ticket.ticketId} ${ticket.status.replace(/_/g, " ")}`,
                ticket.adminRemarks ||
                    `Your support ticket "${ticket.subject}" status is now ${ticket.status}.`,
                "/customer/support",
                {
                    emailEventType: "COMPLAINT_UPDATED",
                    idempotencyKey: `ticket-status-${ticket.ticketId}-${ticket.status}-${Date.now()}`,
                }
            ).catch(() => {});
        } else {
            await ProviderNotificationModel.create({
                recipientId: creatorId,
                type: "ANNOUNCEMENT",
                title: `Ticket #${ticket.ticketId} ${ticket.status.replace(/_/g, " ")}`,
                message:
                    ticket.adminRemarks ||
                    `Your support ticket "${ticket.subject}" status is now ${ticket.status}.`,
                link: "/provider/help",
                read: false,
            }).catch(() => {});
        }

        emitSupportTicketUpdated(ticket.ticketId, {
            ticketId: ticket.ticketId,
            status: ticket.status,
            resolutionNote: ticket.adminRemarks || undefined,
        });

        return formatTicket(ticket);
    }

    async getTicketMessages(
        ticketIdentifier: string,
        viewerId: string,
        viewerRole: "customer" | "provider" | "admin"
    ): Promise<{ ticket: SupportTicketDto; messages: SupportTicketMessageDto[] }> {
        const ticket = await findTicketAndAuthorize(
            ticketIdentifier,
            viewerId,
            viewerRole
        );

        if (viewerRole === "admin") {
            await SupportTicketMessageModel.updateMany(
                { ticketId: ticket.ticketId, readByAdmin: false },
                { $set: { readByAdmin: true } }
            );
        } else {
            await SupportTicketMessageModel.updateMany(
                { ticketId: ticket.ticketId, readByCreator: false },
                { $set: { readByCreator: true } }
            );
        }

        const messages = await SupportTicketMessageModel.find({
            ticketId: ticket.ticketId,
        }).sort({ createdAt: 1 });

        return {
            ticket: formatTicket(ticket, {
                messageCount: messages.length,
                unreadCount: 0,
            }),
            messages: messages.map(formatMessage),
        };
    }

    async sendTicketMessage(
        ticketIdentifier: string,
        senderId: string,
        senderRole: "customer" | "provider" | "admin",
        senderNameFromAuth: string | undefined,
        text: string,
        files: Express.Multer.File[] = []
    ): Promise<SupportTicketMessageDto> {
        const ticket = await findTicketAndAuthorize(
            ticketIdentifier,
            senderId,
            senderRole
        );

        if (ticket.status === "RESOLVED" || ticket.status === "REJECTED") {
            throw new ApiError(
                409,
                "TICKET_CLOSED",
                "This support ticket is closed. Please submit a new ticket for additional assistance."
            );
        }

        const cleanText = String(text || "").trim();
        if (!cleanText && files.length === 0) {
            throw new ApiError(
                400,
                "MESSAGE_REQUIRED",
                "Enter a message or attach a file to send."
            );
        }

        const attachments = await processSupportAttachments(
            senderId,
            files,
            "SupportTicketMessage"
        );

        let senderName = senderNameFromAuth?.trim() || "";
        if (!senderName) {
            const user = await UserModel.findById(senderId).select("fullName").lean();
            senderName =
                user?.fullName ||
                (senderRole === "admin"
                    ? "NEXORA Support Admin"
                    : senderRole === "provider"
                      ? "Service Provider"
                      : "Customer");
        }

        const msg = await SupportTicketMessageModel.create({
            messageId: `SMSG-${randomUUID()}`,
            ticketId: ticket.ticketId,
            senderId,
            senderRole,
            senderName,
            text: cleanText,
            attachments,
            readByAdmin: senderRole === "admin",
            readByCreator: senderRole !== "admin",
        });

        const formatted = formatMessage(msg);
        const creatorId = String(ticket.providerId);

        emitSupportTicketMessage(creatorId, formatted);

        if (senderRole === "admin") {
            const creatorRole: "customer" | "provider" =
                ticket.creatorRole === "provider" ? "provider" : "customer";
            if (creatorRole === "customer") {
                await createCustomerNotification(
                    creatorId,
                    "SYSTEM",
                    `New Support Reply on #${ticket.ticketId}`,
                    cleanText
                        ? `${senderName}: ${cleanText.slice(0, 120)}`
                        : `${senderName} sent an attachment on ticket #${ticket.ticketId}.`,
                    "/customer/support"
                ).catch(() => {});
            } else {
                await ProviderNotificationModel.create({
                    recipientId: creatorId,
                    type: "ANNOUNCEMENT",
                    title: `New Support Reply on #${ticket.ticketId}`,
                    message: cleanText
                        ? `${senderName}: ${cleanText.slice(0, 120)}`
                        : `${senderName} sent an attachment on ticket #${ticket.ticketId}.`,
                    link: "/provider/help",
                    read: false,
                }).catch(() => {});
            }
        }

        return formatted;
    }
}

export const supportTicketService = new SupportTicketService();
