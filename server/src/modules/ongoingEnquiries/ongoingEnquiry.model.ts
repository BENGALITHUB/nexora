import { Schema, model, type Document, type Types } from "mongoose";
import {
    ONGOING_DISPATCH_MODES,
    ONGOING_DURATION_TYPES,
    ONGOING_ENQUIRY_STATUSES,
    ONGOING_FREQUENCIES,
    ONGOING_PRICING_BASES,
    ONGOING_WEEKDAYS,
    type OngoingDispatchMode,
    type OngoingDurationType,
    type OngoingEnquiryLocation,
    type OngoingEnquiryRepostHistoryEntry,
    type OngoingEnquiryStatus,
    type OngoingFrequency,
    type OngoingMediaAttachment,
    type OngoingPricingBasis,
    type OngoingWeekday,
} from "./ongoingEnquiry.constants.js";

export interface OngoingServiceEnquiry {
    enquiryId: string;
    customerId: Types.ObjectId;
    categoryId: string;
    categoryName: string;
    subcategoryId?: string;
    subcategoryName?: string;
    serviceId?: string;
    serviceName: string;
    description: string;
    attachments: OngoingMediaAttachment[];
    location: OngoingEnquiryLocation;
    frequency: OngoingFrequency;
    durationType: OngoingDurationType;
    startDate: string;
    endDate?: string;
    preferredDays: OngoingWeekday[];
    preferredTimeWindow: string;
    expectedDurationPerVisitMinutes?: number;
    budgetMin?: number;
    budgetMax?: number;
    pricingBasis?: OngoingPricingBasis;
    dispatchMode: OngoingDispatchMode;
    invitedProviderId?: Types.ObjectId;
    status: OngoingEnquiryStatus;
    expiresAt: Date;
    expiredAt?: Date;
    extensionCount: number;
    selectedResponseObjectId?: Types.ObjectId;
    engagementObjectId?: Types.ObjectId;
    cancellationReason?: string;
    cancelledAt?: Date;
    cancelledBy?: Types.ObjectId;
    repostedFromEnquiryObjectId?: Types.ObjectId;
    repostHistory: OngoingEnquiryRepostHistoryEntry[];
}

export interface OngoingServiceEnquiryDocument
    extends OngoingServiceEnquiry,
        Document {
    createdAt: Date;
    updatedAt: Date;
}

const attachmentSchema = new Schema<OngoingMediaAttachment>(
    {
        publicId: { type: String, required: true, trim: true },
        secureUrl: { type: String, required: true, trim: true },
        resourceType: { type: String, default: "image", trim: true },
        format: { type: String, trim: true },
        mimeType: { type: String, trim: true },
        sizeBytes: { type: Number, min: 0 },
        originalName: { type: String, trim: true },
    },
    { _id: false }
);

const locationSchema = new Schema<OngoingEnquiryLocation>(
    {
        address: { type: String, required: true, trim: true, maxlength: 300 },
        locality: { type: String, required: true, trim: true, maxlength: 120 },
        city: { type: String, trim: true, maxlength: 80, default: "" },
        pinCode: { type: String, required: true, trim: true, maxlength: 12 },
    },
    { _id: false }
);

const repostHistorySchema = new Schema<OngoingEnquiryRepostHistoryEntry>(
    {
        previousEnquiryObjectId: {
            type: Schema.Types.ObjectId,
            ref: "OngoingServiceEnquiry",
            required: true,
        },
        repostedAt: { type: Date, default: Date.now },
        reason: { type: String, trim: true, maxlength: 500 },
    },
    { _id: false }
);

const ongoingServiceEnquirySchema = new Schema<OngoingServiceEnquiryDocument>(
    {
        enquiryId: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        customerId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        categoryId: { type: String, required: true, trim: true },
        categoryName: { type: String, required: true, trim: true, maxlength: 120 },
        subcategoryId: { type: String, trim: true },
        subcategoryName: { type: String, trim: true, maxlength: 120 },
        serviceId: { type: String, trim: true },
        serviceName: { type: String, required: true, trim: true, maxlength: 160 },
        description: { type: String, required: true, trim: true, maxlength: 2000 },
        attachments: { type: [attachmentSchema], default: [] },
        location: { type: locationSchema, required: true },
        frequency: {
            type: String,
            enum: ONGOING_FREQUENCIES,
            required: true,
        },
        durationType: {
            type: String,
            enum: ONGOING_DURATION_TYPES,
            required: true,
        },
        startDate: { type: String, required: true, trim: true },
        endDate: { type: String, trim: true },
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
        expectedDurationPerVisitMinutes: { type: Number, min: 15, max: 1440 },
        budgetMin: { type: Number, min: 0 },
        budgetMax: { type: Number, min: 0 },
        pricingBasis: {
            type: String,
            enum: ONGOING_PRICING_BASES,
        },
        dispatchMode: {
            type: String,
            enum: ONGOING_DISPATCH_MODES,
            required: true,
        },
        invitedProviderId: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
        status: {
            type: String,
            enum: ONGOING_ENQUIRY_STATUSES,
            default: "OPEN",
        },
        expiresAt: { type: Date, required: true },
        expiredAt: { type: Date },
        extensionCount: { type: Number, default: 0, min: 0 },
        selectedResponseObjectId: {
            type: Schema.Types.ObjectId,
            ref: "ProviderEnquiryResponse",
        },
        engagementObjectId: {
            type: Schema.Types.ObjectId,
            ref: "OngoingEngagement",
        },
        cancellationReason: { type: String, trim: true, maxlength: 500 },
        cancelledAt: { type: Date },
        cancelledBy: { type: Schema.Types.ObjectId, ref: "User" },
        repostedFromEnquiryObjectId: {
            type: Schema.Types.ObjectId,
            ref: "OngoingServiceEnquiry",
        },
        repostHistory: { type: [repostHistorySchema], default: [] },
    },
    { timestamps: true }
);

ongoingServiceEnquirySchema.pre("validate", function () {
    if (this.durationType === "FIXED" && !this.endDate) {
        this.invalidate("endDate", "End date is required when durationType is FIXED.");
    }
    if (this.endDate && this.startDate && this.endDate < this.startDate) {
        this.invalidate("endDate", "End date cannot be earlier than start date.");
    }
});

ongoingServiceEnquirySchema.index({ customerId: 1, status: 1, createdAt: -1 });
ongoingServiceEnquirySchema.index({ status: 1, expiresAt: 1 });
ongoingServiceEnquirySchema.index(
    { invitedProviderId: 1, status: 1 },
    { partialFilterExpression: { invitedProviderId: { $type: "objectId" } } }
);

export const OngoingServiceEnquiryModel = model<OngoingServiceEnquiryDocument>(
    "OngoingServiceEnquiry",
    ongoingServiceEnquirySchema
);
