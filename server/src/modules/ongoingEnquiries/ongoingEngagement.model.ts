import { Schema, model, type Document, type Types } from "mongoose";
import {
    ONGOING_DURATION_TYPES,
    ONGOING_ENGAGEMENT_STATUSES,
    ONGOING_FREQUENCIES,
    ONGOING_PRICING_BASES,
    ONGOING_WEEKDAYS,
    type OngoingDurationType,
    type OngoingEngagementStatus,
    type OngoingEngagementStatusHistoryEntry,
    type OngoingEnquiryLocation,
    type OngoingFrequency,
    type OngoingPricingBasis,
    type OngoingWeekday,
} from "./ongoingEnquiry.constants.js";

export interface OngoingEngagementServiceSnapshot {
    categoryId: string;
    categoryName: string;
    subcategoryId?: string;
    subcategoryName?: string;
    serviceId?: string;
    serviceName: string;
    description: string;
    location: OngoingEnquiryLocation;
}

export interface OngoingEngagement {
    engagementId: string;
    enquiryObjectId: Types.ObjectId;
    selectedResponseObjectId: Types.ObjectId;
    customerId: Types.ObjectId;
    providerId: Types.ObjectId;
    serviceSnapshot: OngoingEngagementServiceSnapshot;
    agreedPrice: number;
    pricingBasis: OngoingPricingBasis;
    agreedFrequency: OngoingFrequency;
    recurringSchedule: {
        preferredDays: OngoingWeekday[];
        preferredTimeWindow: string;
        startTime?: string;
        endTime?: string;
        timezone?: string;
        monthlyDayOfMonth?: number;
        customIntervalDays?: number;
        customDates?: string[];
        expectedDurationPerVisitMinutes?: number;
        proposedScheduleNote?: string;
    };
    startDate: string;
    endDate?: string;
    durationType: OngoingDurationType;
    effectiveTerminationDate?: string;
    termsAndConditions?: string;
    status: OngoingEngagementStatus;
    pausedAt?: Date;
    completedAt?: Date;
    terminatedAt?: Date;
    cancelledAt?: Date;
    terminationReason?: string;
    statusHistory: OngoingEngagementStatusHistoryEntry[];
}

export interface OngoingEngagementDocument
    extends OngoingEngagement,
        Document {
    createdAt: Date;
    updatedAt: Date;
}

const snapshotLocationSchema = new Schema<OngoingEnquiryLocation>(
    {
        address: { type: String, required: true, trim: true, maxlength: 300 },
        locality: { type: String, required: true, trim: true, maxlength: 120 },
        city: { type: String, trim: true, maxlength: 80, default: "" },
        pinCode: { type: String, required: true, trim: true, maxlength: 12 },
    },
    { _id: false }
);

const serviceSnapshotSchema = new Schema<OngoingEngagementServiceSnapshot>(
    {
        categoryId: { type: String, required: true, trim: true },
        categoryName: { type: String, required: true, trim: true, maxlength: 120 },
        subcategoryId: { type: String, trim: true },
        subcategoryName: { type: String, trim: true, maxlength: 120 },
        serviceId: { type: String, trim: true },
        serviceName: { type: String, required: true, trim: true, maxlength: 160 },
        description: { type: String, required: true, trim: true, maxlength: 2000 },
        location: { type: snapshotLocationSchema, required: true },
    },
    { _id: false }
);

const statusHistorySchema = new Schema<OngoingEngagementStatusHistoryEntry>(
    {
        previousStatus: {
            type: String,
            enum: ONGOING_ENGAGEMENT_STATUSES,
            required: true,
        },
        nextStatus: {
            type: String,
            enum: ONGOING_ENGAGEMENT_STATUSES,
            required: true,
        },
        changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        changedByRole: {
            type: String,
            enum: ["customer", "provider", "admin"],
            required: true,
        },
        reason: { type: String, trim: true, maxlength: 500 },
        changedAt: { type: Date, default: Date.now },
    },
    { _id: false }
);

const ongoingEngagementSchema = new Schema<OngoingEngagementDocument>(
    {
        engagementId: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        enquiryObjectId: {
            type: Schema.Types.ObjectId,
            ref: "OngoingServiceEnquiry",
            required: true,
            unique: true,
        },
        selectedResponseObjectId: {
            type: Schema.Types.ObjectId,
            ref: "ProviderEnquiryResponse",
            required: true,
        },
        customerId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        providerId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        serviceSnapshot: { type: serviceSnapshotSchema, required: true },
        agreedPrice: { type: Number, required: true, min: 0 },
        pricingBasis: {
            type: String,
            enum: ONGOING_PRICING_BASES,
            required: true,
        },
        agreedFrequency: {
            type: String,
            enum: ONGOING_FREQUENCIES,
            required: true,
        },
        recurringSchedule: {
            preferredDays: {
                type: [
                    {
                        type: String,
                        enum: ONGOING_WEEKDAYS,
                    },
                ],
                default: [],
            },
            preferredTimeWindow: {
                type: String,
                required: true,
                trim: true,
                maxlength: 80,
            },
            startTime: { type: String, trim: true },
            endTime: { type: String, trim: true },
            timezone: { type: String, default: "Asia/Kolkata", trim: true },
            monthlyDayOfMonth: { type: Number, min: 1, max: 31 },
            customIntervalDays: { type: Number, min: 1, max: 365 },
            customDates: { type: [String], default: undefined },
            expectedDurationPerVisitMinutes: { type: Number, min: 15, max: 1440 },
            proposedScheduleNote: { type: String, trim: true, maxlength: 500 },
        },
        startDate: { type: String, required: true, trim: true },
        endDate: { type: String, trim: true },
        durationType: {
            type: String,
            enum: ONGOING_DURATION_TYPES,
            required: true,
        },
        effectiveTerminationDate: { type: String, trim: true },
        termsAndConditions: { type: String, trim: true, maxlength: 2000 },
        status: {
            type: String,
            enum: ONGOING_ENGAGEMENT_STATUSES,
            default: "ACTIVE",
        },
        pausedAt: { type: Date },
        completedAt: { type: Date },
        terminatedAt: { type: Date },
        cancelledAt: { type: Date },
        terminationReason: { type: String, trim: true, maxlength: 500 },
        statusHistory: { type: [statusHistorySchema], default: [] },
    },
    { timestamps: true }
);

ongoingEngagementSchema.index({ customerId: 1, status: 1, createdAt: -1 });
ongoingEngagementSchema.index({ providerId: 1, status: 1, createdAt: -1 });

export const OngoingEngagementModel = model<OngoingEngagementDocument>(
    "OngoingEngagement",
    ongoingEngagementSchema
);
