import { Schema, model, type Document } from "mongoose";

export interface AdminAuditLog {
    logId: string;
    adminId?: any;
    adminName: string;
    adminEmail: string;
    action: string;
    module: string;
    recordId?: string;
    reason: string;
    details?: Record<string, any>;
    ip: string;
    timestamp: Date;
}

export interface AdminAuditLogDocument extends AdminAuditLog, Document {
    createdAt: Date;
    updatedAt: Date;
}

const adminAuditLogSchema = new Schema<AdminAuditLogDocument>(
    {
        logId: { type: String, required: true, unique: true, index: true },
        adminId: { type: Schema.Types.ObjectId, ref: "User", index: true },
        adminName: { type: String, required: true, trim: true },
        adminEmail: { type: String, required: true, trim: true },
        action: { type: String, required: true, trim: true, index: true },
        module: { type: String, required: true, trim: true, index: true },
        recordId: { type: String, trim: true },
        reason: { type: String, required: true, trim: true },
        details: { type: Schema.Types.Mixed },
        ip: { type: String, default: "127.0.0.1" },
        timestamp: { type: Date, default: Date.now, index: true },
    },
    { timestamps: true }
);

adminAuditLogSchema.index({ timestamp: -1 });

export const AdminAuditLogModel = model<AdminAuditLogDocument>(
    "AdminAuditLog",
    adminAuditLogSchema
);

export interface RecordAuditParams {
    admin: {
        id?: string;
        fullName?: string;
        email?: string;
    };
    action: string;
    module: string;
    recordId?: string;
    reason: string;
    details?: Record<string, any>;
    ip?: string;
}

/**
 * Persists an immutable administrative audit trail event.
 * Will not throw or crash parent operations if logging fails.
 */
export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
    try {
        const timestampSuffix = Date.now().toString().slice(-6);
        const randomPart = Math.floor(10 + Math.random() * 90);
        const logId = `LOG-${timestampSuffix}${randomPart}`;

        await AdminAuditLogModel.create({
            logId,
            adminId: params.admin.id,
            adminName: params.admin.fullName || "Administrative Operator",
            adminEmail: params.admin.email || "admin@nexora.in",
            action: params.action,
            module: params.module,
            recordId: params.recordId || "SYSTEM",
            reason: params.reason,
            details: params.details,
            ip: params.ip || "127.0.0.1",
            timestamp: new Date(),
        });
    } catch (err) {
        console.error("[AdminAuditLog] Failed to record audit log event:", err);
    }
}
