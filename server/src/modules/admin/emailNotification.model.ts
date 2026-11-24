import { Schema, model } from "mongoose";

export type EmailNotificationTemplate =
    | "REGISTRATION_APPROVED"
    | "REGISTRATION_REJECTED"
    | "KYC_VERIFIED"
    | "KYC_REJECTED";

export type EmailDeliveryStatus = "pending" | "sent" | "failed";

const emailNotificationSchema = new Schema(
    {
        recipient: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
            index: true,
        },
        recipientId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        recipientName: { type: String, required: true },
        template: {
            type: String,
            enum: [
                "REGISTRATION_APPROVED",
                "REGISTRATION_REJECTED",
                "KYC_VERIFIED",
                "KYC_REJECTED",
            ],
            required: true,
        },
        subject: { type: String, required: true },
        bodyText: { type: String, required: true },
        bodyHtml: { type: String, required: true },
        status: {
            type: String,
            enum: ["pending", "sent", "failed"],
            default: "pending",
            index: true,
        },
        attempts: { type: Number, default: 0 },
        lastAttemptAt: { type: Date },
        sentAt: { type: Date },
        error: { type: String },
        idempotencyKey: {
            type: String,
            unique: true,
            index: true,
            required: true,
        },
        metadata: { type: Schema.Types.Mixed },
    },
    { timestamps: true }
);

export const EmailNotificationModel = model(
    "EmailNotification",
    emailNotificationSchema
);
export type EmailNotificationDocument = InstanceType<
    typeof EmailNotificationModel
>;
