import { Schema, model } from "mongoose";
export { ManpowerRequirementModel } from "../customers/customer.model.js";

// --- Manpower Offer Model ---
const manpowerOfferSchema = new Schema(
    {
        offerId: { type: String, required: true, unique: true, index: true },
        requirementId: { type: String, required: true, index: true },
        requirementRef: {
            type: Schema.Types.ObjectId,
            ref: "ManpowerRequirement",
            required: true,
            index: true,
        },
        providerId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        providerName: { type: String, required: true },
        providerPhone: String,
        category: { type: String, required: true },
        workTitle: { type: String, required: true },
        workLocation: { type: String, required: true },
        startDate: { type: String, required: true },
        endDate: String,
        durationDays: { type: Number, default: 1 },
        workingHours: { type: String, default: "09:00 AM - 06:00 PM" },
        offeredDailyWage: { type: Number, required: true, min: 0 },
        description: String,
        status: {
            type: String,
            enum: ["PENDING", "ACCEPTED", "DECLINED", "EXPIRED", "WITHDRAWN", "CONFIRMED"],
            default: "PENDING",
            index: true,
        },
        respondedAt: Date,
        declineReason: String,
        sentBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true }
);

manpowerOfferSchema.index({ requirementId: 1, providerId: 1 }, { unique: true });

export const ManpowerOfferModel = model("ManpowerOffer", manpowerOfferSchema);

// --- Manpower Assignment Model ---
const manpowerAssignmentSchema = new Schema(
    {
        assignmentId: { type: String, required: true, unique: true, index: true },
        requirementId: { type: String, required: true, index: true },
        requirementRef: {
            type: Schema.Types.ObjectId,
            ref: "ManpowerRequirement",
            required: true,
            index: true,
        },
        providerId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        providerName: { type: String, required: true },
        providerPhone: String,
        category: { type: String, required: true },
        roleTitle: { type: String, default: "Verified Labourer" },
        dailyWage: { type: Number, required: true, min: 0 },
        startDate: { type: String, required: true },
        endDate: { type: String, required: true },
        workingHours: { type: String, default: "09:00 AM - 06:00 PM" },
        status: {
            type: String,
            enum: [
                "CONFIRMED",
                "DISPATCHED",
                "ARRIVED",
                "IN_PROGRESS",
                "COMPLETED",
                "REPLACED",
                "CANCELLED",
            ],
            default: "CONFIRMED",
            index: true,
        },
        confirmedAt: { type: Date, default: Date.now },
        dispatchedAt: Date,
        arrivedAt: Date,
        startedAt: Date,
        completedAt: Date,
        replacedAt: Date,
        replacementReason: String,
        replacedByProviderId: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true }
);

manpowerAssignmentSchema.index({ providerId: 1, status: 1, startDate: 1, endDate: 1 });
manpowerAssignmentSchema.index(
    { requirementId: 1, providerId: 1 },
    {
        unique: true,
        partialFilterExpression: { status: { $nin: ["REPLACED", "CANCELLED"] } },
    }
);

export const ManpowerAssignmentModel = model(
    "ManpowerAssignment",
    manpowerAssignmentSchema
);

// --- Worker Attendance Model ---
const workerAttendanceSchema = new Schema(
    {
        attendanceId: { type: String, required: true, unique: true, index: true },
        requirementId: { type: String, required: true, index: true },
        assignmentId: { type: String, required: true, index: true },
        providerId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        providerName: { type: String, required: true },
        date: { type: String, required: true },
        status: {
            type: String,
            enum: ["PRESENT", "ABSENT", "HALF_DAY", "COMPLETED"],
            default: "PRESENT",
        },
        arrivalTime: Date,
        startTime: Date,
        endTime: Date,
        progressNote: String,
        markedBy: { type: Schema.Types.ObjectId, ref: "User" },
        markedByRole: { type: String, enum: ["provider", "admin"], default: "provider" },
    },
    { timestamps: true }
);

workerAttendanceSchema.index({ assignmentId: 1, date: 1 }, { unique: true });

export const WorkerAttendanceModel = model(
    "WorkerAttendance",
    workerAttendanceSchema
);

// --- Requirement Status History Model ---
const requirementStatusHistorySchema = new Schema(
    {
        requirementId: { type: String, required: true, index: true },
        previousState: { type: String, required: true },
        nextState: { type: String, required: true },
        actorId: { type: Schema.Types.ObjectId, ref: "User" },
        actorRole: {
            type: String,
            enum: ["customer", "admin", "provider", "system"],
            required: true,
        },
        actorName: { type: String, required: true },
        reason: String,
        timestamp: { type: Date, default: Date.now },
    },
    { timestamps: false }
);

export const RequirementStatusHistoryModel = model(
    "RequirementStatusHistory",
    requirementStatusHistorySchema
);

// --- Generated Document Metadata Model ---
const generatedDocumentSchema = new Schema(
    {
        documentId: { type: String, required: true, unique: true, index: true },
        requirementId: { type: String, required: true, index: true },
        docType: {
            type: String,
            enum: ["AGREEMENT", "WAGE_SLIP"],
            required: true,
        },
        generatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        generatedByRole: { type: String, required: true },
        targetProviderId: { type: Schema.Types.ObjectId, ref: "User" },
        metadata: { type: Schema.Types.Mixed },
        generatedAt: { type: Date, default: Date.now },
    },
    { timestamps: false }
);

export const GeneratedDocumentModel = model(
    "GeneratedDocument",
    generatedDocumentSchema
);
