import { Schema, model, type Document } from "mongoose";

export interface MatchingEngineHealthDocument extends Document {
    key: string;
    isRunning: boolean;
    status: "HEALTHY" | "DEGRADED" | "STOPPED";
    workerId: string;
    lastHeartbeatAt?: Date;
    lastSuccessfulRunAt?: Date;
    lastError?: string;
    lastErrorAt?: Date;
    totalCycles: number;
    totalExpiredProcessed: number;
    totalEscalations: number;
    failedJobsCount: number;
    createdAt: Date;
    updatedAt: Date;
}

const matchingEngineHealthSchema = new Schema<MatchingEngineHealthDocument>(
    {
        key: { type: String, required: true, unique: true, default: "primary" },
        isRunning: { type: Boolean, default: true },
        status: {
            type: String,
            enum: ["HEALTHY", "DEGRADED", "STOPPED"],
            default: "HEALTHY",
        },
        workerId: { type: String, default: "nexora-main-worker" },
        lastHeartbeatAt: { type: Date },
        lastSuccessfulRunAt: { type: Date },
        lastError: { type: String },
        lastErrorAt: { type: Date },
        totalCycles: { type: Number, default: 0 },
        totalExpiredProcessed: { type: Number, default: 0 },
        totalEscalations: { type: Number, default: 0 },
        failedJobsCount: { type: Number, default: 0 },
    },
    { timestamps: true }
);

export const MatchingEngineHealthModel = model<MatchingEngineHealthDocument>(
    "MatchingEngineHealth",
    matchingEngineHealthSchema
);

export async function getOrCreateMatchingEngineHealth(): Promise<MatchingEngineHealthDocument> {
    let doc = await MatchingEngineHealthModel.findOne({ key: "primary" });
    if (!doc) {
        doc = await MatchingEngineHealthModel.create({
            key: "primary",
            isRunning: true,
            status: "HEALTHY",
            workerId: `pid-${process.pid}`,
            lastHeartbeatAt: new Date(),
        });
    }
    return doc;
}
