import { Schema, model } from "mongoose";
import {
    MANPOWER_STATUSES,
    PAYMENT_METHODS,
    PAYMENT_STATUSES,
} from "./customer.constants.js";

// --- Manpower Requirement Model ---
const manpowerRequirementSchema = new Schema(
    {
        requirementId: { type: String, required: true, unique: true, index: true },
        customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        customerName: { type: String, required: true },
        customerPhone: { type: String, required: true },
        workType: { type: String, required: true },
        numWorkers: { type: Number, required: true, min: 1, max: 100 },
        description: { type: String, required: true, maxlength: 2000 },
        address: { type: String, required: true },
        city: { type: String, default: "Dinhata" },
        pinCode: { type: String, default: "736135" },
        requiredDate: { type: String, required: true },
        durationDays: { type: Number, default: 1 },
        budgetEstimated: { type: Number, default: 1000 },
        status: {
            type: String,
            enum: MANPOWER_STATUSES,
            default: "SUBMITTED",
            index: true,
        },
        adminRemarks: String,
        assignedSupervisor: String,
    },
    { timestamps: true }
);

export const ManpowerRequirementModel = model(
    "ManpowerRequirement",
    manpowerRequirementSchema
);

// --- Customer Review Model ---
const customerReviewSchema = new Schema(
    {
        reviewId: { type: String, required: true, unique: true, index: true },
        bookingId: { type: String, required: true, index: true },
        customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        customerName: { type: String, required: true },
        providerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        providerName: { type: String, required: true },
        serviceName: { type: String, required: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        comment: { type: String, required: true, maxlength: 1000 },
        verifiedBooking: { type: Boolean, default: true },
        providerReply: String,
    },
    { timestamps: true }
);

export const CustomerReviewModel = model(
    "CustomerReview",
    customerReviewSchema
);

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
        city: { type: String, default: "Dinhata" },
        pinCode: { type: String, required: true },
        state: { type: String, default: "West Bengal" },
        isDefault: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export const SavedAddressModel = model("SavedAddress", savedAddressSchema);
