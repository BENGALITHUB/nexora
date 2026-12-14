import { Schema, model } from "mongoose";
import {
    BOOKING_STATUSES,
    type BookingStatus,
} from "./provider.constants.js";

// --- Service Request / Offer Model ---
const serviceOfferSchema = new Schema(
    {
        offerId: { type: String, required: true, unique: true, index: true },
        providerId: { type: Schema.Types.ObjectId, ref: "User", required: false, index: true },
        customerId: { type: Schema.Types.ObjectId, ref: "User" },
        customerName: { type: String, required: true },
        customerPhone: { type: String, required: true },
        serviceId: { type: String, index: true },
        serviceName: { type: String, required: true },
        categoryId: { type: String, index: true },
        category: { type: String, required: true },
        subcategoryId: { type: String },
        subcategory: { type: String },
        description: { type: String, required: true },
        address: { type: String, required: true },
        formattedAddress: { type: String, trim: true, maxlength: 400 },
        placeId: { type: String, trim: true, maxlength: 256 },
        city: { type: String, default: "" },
        pinCode: { type: String, default: "" },
        latitude: { type: Number },
        longitude: { type: Number },
        locationCoords: {
            type: {
                type: String,
                enum: ["Point"],
            },
            coordinates: {
                type: [Number],
                default: undefined,
            },
        },
        distanceKm: { type: Number },
        urgency: {
            type: String,
            enum: [
                "IMMEDIATE",
                "TODAY",
                "SCHEDULED",
                "STANDARD",
                "HIGH",
                "EMERGENCY",
            ],
            default: "TODAY",
        },
        requestedDate: { type: String, required: true },
        preferredTime: { type: String, required: true },
        durationMinutes: { type: Number, required: false },
        budget: { type: Number, required: false },
        bookingId: { type: String, index: true },
        preferredProviderId: { type: Schema.Types.ObjectId, ref: "User" },
        mediaAttachments: [
            {
                publicId: { type: String, required: true },
                secureUrl: { type: String, required: true },
                resourceType: { type: String, default: "image" },
                format: { type: String },
                originalName: { type: String },
                _id: false,
            },
        ],
        questionResponses: [
            {
                questionId: { type: String, required: true },
                prompt: { type: String, required: true },
                answer: { type: String, required: true },
                _id: false,
            },
        ],
        matchingMeta: {
            dispatchId: { type: String },
            candidatesEvaluated: { type: Number, default: 0 },
            radiusTierKm: { type: Number, default: 5 },
            providerAssignedName: { type: String },
            noMatchReason: { type: String },
            currentRound: { type: Number, default: 1 },
            batchNumber: { type: Number },
            isPaused: { type: Boolean },
            pausedAt: { type: Date },
            pausedReason: { type: String },
            matchingRetryCount: { type: Number },
            lastMatchingError: { type: String },
        },
        matchingLockUntil: { type: Date, index: true },
        reviewStatus: {
            type: String,
            enum: ["PENDING_REVIEW", "APPROVED", "REJECTED", "NEEDS_CLARIFICATION"],
            default: "PENDING_REVIEW",
            index: true,
        },
        dispatchStatus: {
            type: String,
            enum: [
                "PENDING_REVIEW",
                "APPROVED",
                "MATCHING",
                "OFFER_SENT",
                "PROVIDER_ACCEPTED",
                "ASSIGNED",
                "IN_PROGRESS",
                "COMPLETED",
                "CUSTOMER_CONFIRMED",
                "NEEDS_CLARIFICATION",
                "REJECTED",
                "NO_MATCH",
                "EXPIRED",
                "CANCELLED",
            ],
            default: "PENDING_REVIEW",
            index: true,
        },
        reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
        reviewedByName: { type: String },
        reviewedAt: { type: Date },
        reviewRemarks: { type: String },
        rejectionReason: { type: String },
        clarificationNote: { type: String },
        dispatchOffers: [
            {
                providerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
                providerName: { type: String, required: true },
                distanceKm: { type: Number },
                roundBand: { type: Number, default: 1 },
                batchNumber: { type: Number, default: 1 },
                sentAt: { type: Date, default: Date.now },
                expiresAt: { type: Date, required: true },
                status: {
                    type: String,
                    enum: ["PENDING", "ACCEPTED", "DECLINED", "EXPIRED", "CLOSED"],
                    default: "PENDING",
                },
                respondedAt: { type: Date },
                declineReason: { type: String },
                _id: false,
            },
        ],
        history: [
            {
                previousState: { type: String, required: true },
                nextState: { type: String, required: true },
                actorId: { type: Schema.Types.ObjectId, ref: "User" },
                actorRole: { type: String, required: true },
                actorName: { type: String, required: true },
                reason: { type: String },
                timestamp: { type: Date, default: Date.now },
                _id: false,
            },
        ],
        expiresAt: { type: Date, required: true, index: true },
        status: {
            type: String,
            enum: [
                "PENDING",
                "MATCHING",
                "NO_MATCH",
                "ACCEPTED",
                "REJECTED",
                "EXPIRED",
                "CANCELLED",
            ],
            default: "PENDING",
            index: true,
        },
    },
    { timestamps: true }
);

export const ServiceOfferModel = model("ServiceOffer", serviceOfferSchema);

serviceOfferSchema.index({ providerId: 1, status: 1, expiresAt: 1 });
serviceOfferSchema.index({ locationCoords: "2dsphere" }, { sparse: true });

// --- Booking Model ---
const bookingSchema = new Schema(
    {
        bookingId: { type: String, required: true, unique: true, index: true },
        offerId: { type: String },
        providerId: { type: Schema.Types.ObjectId, ref: "User", required: false, index: true },
        customerId: { type: Schema.Types.ObjectId, ref: "User" },
        customerName: { type: String, required: true },
        customerPhone: { type: String, required: true },
        serviceName: { type: String, required: true },
        category: { type: String, required: true },
        address: { type: String, required: true },
        scheduledDate: { type: String, required: true },
        scheduledTime: { type: String, required: true },
        durationMinutes: { type: Number, required: false },
        amount: { type: Number, required: true },
        commission: { type: Number, required: true },
        providerNet: { type: Number, required: true },
        paymentMethod: {
            type: String,
            enum: ["CASH", "ONLINE"],
            default: "CASH",
        },
        paymentStatus: {
            type: String,
            enum: ["PENDING", "PAID", "REFUNDED"],
            default: "PENDING",
        },
        settlementStatus: {
            type: String,
            enum: ["PENDING", "SETTLED", "RECONCILED"],
            default: "PENDING",
        },
        status: {
            type: String,
            enum: BOOKING_STATUSES,
            default: "PROVIDER_ACCEPTED",
            index: true,
        },
        serviceOtp: { type: String, required: false, select: false },
        startJobOtp: {
            otpId: { type: String },
            otpHash: { type: String, select: false },
            encryptedOtp: { type: String, select: false },
            customerId: { type: Schema.Types.ObjectId, ref: "User" },
            providerId: { type: Schema.Types.ObjectId, ref: "User" },
            generatedAt: { type: Date },
            expiresAt: { type: Date },
            attempts: { type: Number, default: 0 },
            generationCount: { type: Number, default: 0 },
            lastGeneratedAt: { type: Date },
            usedAt: { type: Date },
            invalidatedAt: { type: Date },
            invalidationReason: { type: String },
        },
        confirmedAt: { type: Date },
        adminPaymentVerified: { type: Boolean, default: false },
        adminPaymentVerifiedAt: { type: Date },
        adminPaymentVerifiedBy: { type: String },
        paidAt: { type: Date },
        transactionRef: { type: String },
        cancellation: {
            reason: { type: String, trim: true, maxlength: 500 },
            cancelledBy: {
                type: String,
                enum: ["customer", "provider", "admin"],
            },
            cancelledAt: { type: Date },
        },
        timeline: [
            {
                status: { type: String, required: true },
                timestamp: { type: Date, default: Date.now },
                note: String,
            },
        ],
    },
    { timestamps: true }
);

bookingSchema.index(
    { offerId: 1 },
    {
        unique: true,
        partialFilterExpression: { offerId: { $type: "string" } },
    }
);
bookingSchema.index({ providerId: 1, scheduledDate: 1, status: 1 });

export const BookingModel = model("Booking", bookingSchema);

// --- Provider Notification Model ---
const providerNotificationSchema = new Schema(
    {
        recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        type: {
            type: String,
            enum: ["OFFER", "BOOKING", "PAYMENT", "KYC", "ANNOUNCEMENT", "ONGOING_ENQUIRY"],
            required: true,
        },
        title: { type: String, required: true },
        message: { type: String, required: true },
        link: { type: String, default: "/provider/overview" },
        read: { type: Boolean, default: false, index: true },
        eventKey: { type: String, trim: true },
    },
    { timestamps: true }
);

providerNotificationSchema.index(
    { recipientId: 1, eventKey: 1 },
    {
        unique: true,
        partialFilterExpression: { eventKey: { $type: "string" } },
    }
);

export const ProviderNotificationModel = model(
    "ProviderNotification",
    providerNotificationSchema
);

const supportAttachmentSchema = new Schema(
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

// --- Support Ticket Model ---
const supportTicketSchema = new Schema(
    {
        ticketId: { type: String, required: true, unique: true, index: true },
        providerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        creatorRole: {
            type: String,
            enum: ["customer", "provider"],
            default: "customer",
        },
        category: {
            type: String,
            enum: [
                "PAYMENT_DISPUTE",
                "CUSTOMER_ISSUE",
                "KYC_INQUIRY",
                "APP_ISSUE",
                "SAFETY_REPORT",
            ],
            required: true,
        },
        subject: { type: String, required: true, maxlength: 150 },
        description: { type: String, required: true, maxlength: 2000 },
        bookingId: { type: String, trim: true },
        attachments: { type: [supportAttachmentSchema], default: [] },
        status: {
            type: String,
            enum: ["OPEN", "UNDER_REVIEW", "RESOLVED", "REJECTED"],
            default: "OPEN",
            index: true,
        },
        adminRemarks: String,
        resolvedAt: Date,
    },
    { timestamps: true }
);

export const SupportTicketModel = model("SupportTicket", supportTicketSchema);
