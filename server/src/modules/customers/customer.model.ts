import { Schema, model } from "mongoose";
import {
    MANPOWER_STATUSES,
    PAYMENT_METHODS,
    PAYMENT_STATUSES,
} from "./customer.constants.js";

// --- Manpower Requirement Model ---
const manpowerAssetSchema = new Schema(
    {
        publicId: { type: String, required: true },
        secureUrl: { type: String },
        resourceType: { type: String, default: "image" },
    },
    { _id: false }
);

const manpowerRequirementSchema = new Schema(
    {
        requirementId: { type: String, required: true, unique: true, index: true },
        customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        customerName: { type: String, required: true },
        customerPhone: { type: String, required: true },
        customerEmail: { type: String },
        workTitle: { type: String, trim: true, maxlength: 160 },
        category: { type: String, trim: true, default: "General Helper / Labour" },
        workType: { type: String, required: true },
        numWorkers: { type: Number, required: true, min: 1, max: 100 },
        requiredSkills: { type: [String], default: [] },
        description: { type: String, required: true, maxlength: 2000 },
        address: { type: String, required: true },
        formattedAddress: { type: String, trim: true, maxlength: 400 },
        placeId: { type: String, trim: true, maxlength: 256 },
        city: { type: String, default: "Dinhata" },
        district: { type: String, default: "Cooch Behar" },
        state: { type: String, default: "West Bengal" },
        pinCode: { type: String, default: "736135" },
        latitude: { type: Number },
        longitude: { type: Number },
        location: {
            type: {
                type: String,
                enum: ["Point"],
            },
            coordinates: {
                type: [Number],
                default: undefined,
            },
        },
        requiredDate: { type: String, required: true },
        endDate: { type: String },
        durationDays: { type: Number, default: 1, min: 1 },
        workingHours: { type: String, default: "09:00 AM - 06:00 PM" },
        dailyWagePerWorker: { type: Number, default: 500, min: 0 },
        budgetEstimated: { type: Number, default: 1000, min: 0 },
        specialInstructions: { type: String, maxlength: 1000 },
        supportingImages: { type: [manpowerAssetSchema], default: [] },
        status: {
            type: String,
            enum: MANPOWER_STATUSES,
            default: "PENDING_REVIEW",
            index: true,
        },
        adminRemarks: String,
        rejectionReason: String,
        clarificationNote: String,
        reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
        reviewedByName: String,
        reviewedAt: Date,
        reviewAction: String,
        assignedSupervisor: String,
        supervisor: {
            supervisorId: { type: Schema.Types.ObjectId, ref: "User" },
            name: String,
            phone: String,
            role: { type: String, default: "Field Supervisor" },
            responsibilities: String,
            assignedAt: Date,
            assignedBy: { type: Schema.Types.ObjectId, ref: "User" },
            status: { type: String, default: "ASSIGNED" },
            shareContactWithCustomer: { type: Boolean, default: true },
        },
        assignedWorkersCount: { type: Number, default: 0 },
        dispatchedAt: Date,
        dispatchedBy: { type: Schema.Types.ObjectId, ref: "User" },
        workStartedAt: Date,
        workCompletedAt: Date,
        completionNotes: String,
        customerConfirmedAt: Date,
        customerConfirmationNote: String,
        idempotencyKey: { type: String, sparse: true },
    },
    { timestamps: true }
);

manpowerRequirementSchema.index({ location: "2dsphere" }, { sparse: true });
manpowerRequirementSchema.index(
    { customerId: 1, idempotencyKey: 1 },
    {
        unique: true,
        partialFilterExpression: { idempotencyKey: { $type: "string" } },
    }
);

export const ManpowerRequirementModel = model(
    "ManpowerRequirement",
    manpowerRequirementSchema
);

// --- Review Model (Two-Way Reviews on `reviews` collection) ---
const moderationHistoryEntrySchema = new Schema(
    {
        status: {
            type: String,
            enum: ["PUBLISHED", "FLAGGED", "HIDDEN", "REMOVED", "REVISION_REQUIRED"],
            required: true,
        },
        previousStatus: {
            type: String,
            enum: ["PUBLISHED", "FLAGGED", "HIDDEN", "REMOVED", "REVISION_REQUIRED"],
        },
        actorId: { type: Schema.Types.ObjectId, ref: "User" },
        actorRole: { type: String },
        actorName: { type: String },
        reason: { type: String, maxlength: 500 },
        timestamp: { type: Date, default: Date.now },
    },
    { _id: false }
);

const customerReviewSchema = new Schema(
    {
        reviewId: { type: String, required: true, unique: true, index: true },
        bookingId: { type: String, required: true, index: true },
        reviewerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        reviewerRole: {
            type: String,
            enum: ["customer", "provider"],
            required: true,
            index: true,
        },
        reviewerName: { type: String, required: true },
        revieweeId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        revieweeRole: {
            type: String,
            enum: ["customer", "provider"],
            required: true,
            index: true,
        },
        revieweeName: { type: String, required: true },
        // Compatibility fields for existing customer/provider discovery queries
        customerId: { type: Schema.Types.ObjectId, ref: "User", index: true },
        customerName: { type: String },
        providerId: { type: Schema.Types.ObjectId, ref: "User", index: true },
        providerName: { type: String },
        serviceName: { type: String, required: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        comment: { type: String, default: "", maxlength: 1000 },
        originalComment: { type: String, default: "", maxlength: 1000 },
        filteredComment: { type: String, default: "", maxlength: 1000 },
        matchedRules: [
            {
                ruleId: { type: String, required: true },
                term: { type: String, required: true },
                severity: { type: String, required: true },
                action: { type: String, enum: ["MASK", "HOLD"], required: true },
                _id: false,
            },
        ],
        moderatedAt: { type: Date },
        moderationStatus: {
            type: String,
            enum: ["PUBLISHED", "FLAGGED", "HIDDEN", "REMOVED", "REVISION_REQUIRED"],
            default: "PUBLISHED",
            index: true,
        },
        submittedAt: { type: Date, default: Date.now },
        moderationHistory: { type: [moderationHistoryEntrySchema], default: [] },
        revisionRequested: { type: Boolean, default: false },
        revisionReason: { type: String, maxlength: 500 },
        revisionRequestedAt: { type: Date },
        revisionRequestedBy: { type: Schema.Types.ObjectId, ref: "User" },
        revisionHistory: [
            {
                previousOriginalComment: { type: String, default: "" },
                previousFilteredComment: { type: String, default: "" },
                revisedOriginalComment: { type: String, default: "" },
                revisedFilteredComment: { type: String, default: "" },
                moderationStatus: { type: String },
                reason: { type: String },
                revisedAt: { type: Date, default: Date.now },
                _id: false,
            },
        ],
        verifiedBooking: { type: Boolean, default: true },
        providerReply: String,
    },
    { timestamps: true, collection: "reviews" }
);

customerReviewSchema.index({ bookingId: 1, reviewerId: 1 }, { unique: true });
customerReviewSchema.index({ revieweeId: 1, revieweeRole: 1, moderationStatus: 1, createdAt: -1 });
customerReviewSchema.index({ reviewerId: 1, createdAt: -1 });

export const CustomerReviewModel = model(
    "CustomerReview",
    customerReviewSchema
);

export const ReviewModel = CustomerReviewModel;

// --- Customer Message Model ---
const customerMessageSchema = new Schema(
    {
        messageId: { type: String, required: true, unique: true, index: true },
        conversationId: { type: String, required: true, index: true },
        bookingId: { type: String, index: true },
        senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        senderRole: { type: String, enum: ["customer", "provider", "admin"], required: true },
        recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        text: { type: String, required: true, maxlength: 1000 },
        read: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export const CustomerMessageModel = model(
    "CustomerMessage",
    customerMessageSchema
);

// --- Saved Address Schema (embedded on user or standalone) ---
export const savedAddressSchema = new Schema(
    {
        addressId: { type: String, required: true },
        customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        label: { type: String, enum: ["Home", "Office", "Other"], default: "Home" },
        addressLine: { type: String, required: true },
        area: { type: String, required: true },
        city: { type: String, default: "" },
        pinCode: { type: String, required: true },
        state: { type: String, default: "" },
        latitude: { type: Number },
        longitude: { type: Number },
        isDefault: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export const SavedAddressModel = model("SavedAddress", savedAddressSchema);

// --- Customer Notification Model ---
const customerNotificationSchema = new Schema(
    {
        customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        type: {
            type: String,
            enum: ["BOOKING", "MATCH", "PAYMENT", "SYSTEM", "MANPOWER", "ONGOING_ENQUIRY"],
            required: true,
        },
        title: { type: String, required: true },
        message: { type: String, required: true },
        link: { type: String, default: "/customer/overview" },
        read: { type: Boolean, default: false, index: true },
        emailEventType: { type: String },
        emailStatus: {
            type: String,
            enum: ["NOT_APPLICABLE", "PENDING", "SENT", "FAILED"],
            default: "NOT_APPLICABLE",
        },
        emailOutboxId: { type: String },
        eventKey: { type: String, index: true, sparse: true },
    },
    { timestamps: true }
);

customerNotificationSchema.index(
    { customerId: 1, eventKey: 1 },
    {
        unique: true,
        partialFilterExpression: { eventKey: { $type: "string" } },
    }
);

export const CustomerNotificationModel = model(
    "CustomerNotification",
    customerNotificationSchema
);
