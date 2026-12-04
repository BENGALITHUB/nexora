import { Schema, model } from "mongoose";

export const auditLogSchema = new Schema(
    {
        adminId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        adminEmail: { type: String, required: true },
        action: {
            type: String,
            enum: [
                "APPROVE_REGISTRATION",
                "REJECT_REGISTRATION",
                "REVIEW_REGISTRATION",
                "VERIFY_KYC",
                "REJECT_KYC",
                "REISSUE_CREDENTIALS",
                "SUSPEND_USER",
                "UNSUSPEND_USER",
                "MIGRATE_PENDING_CUSTOMERS",
            ],
            required: true,
            index: true,
        },
        targetUserId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: false,
            index: true,
        },
        targetRole: {
            type: String,
            enum: ["customer", "provider", "admin"],
            required: true,
        },
        details: { type: Schema.Types.Mixed, default: {} },
        ip: { type: String, default: "unknown" },
        userAgent: { type: String, default: "" },
    },
    { timestamps: true }
);

export const AuditLogModel = model("AuditLog", auditLogSchema);
export type AuditLogDocument = InstanceType<typeof AuditLogModel>;
