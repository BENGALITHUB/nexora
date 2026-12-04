import { Schema, model } from "mongoose";

const supportMessageAttachmentSchema = new Schema(
    {
        publicId: { type: String, required: true },
        secureUrl: { type: String, required: true },
        resourceType: { type: String, default: "image" },
        format: String,
        originalName: String,
        mimeType: String,
        bytes: Number,
    },
    { _id: false }
);

const supportTicketMessageSchema = new Schema(
    {
        messageId: { type: String, required: true, unique: true, index: true },
        ticketId: { type: String, required: true, index: true },
        senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        senderRole: {
            type: String,
            enum: ["customer", "provider", "admin"],
            required: true,
        },
        senderName: { type: String, required: true },
        text: { type: String, default: "", maxlength: 2000 },
        attachments: { type: [supportMessageAttachmentSchema], default: [] },
        readByAdmin: { type: Boolean, default: false },
        readByCreator: { type: Boolean, default: false },
    },
    { timestamps: true }
);

supportTicketMessageSchema.index({ ticketId: 1, createdAt: 1 });

export const SupportTicketMessageModel = model(
    "SupportTicketMessage",
    supportTicketMessageSchema
);
