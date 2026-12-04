import { Schema, model, type Document, type Types } from "mongoose";
import {
    ONGOING_PRICING_BASES,
    PROVIDER_ENQUIRY_RESPONSE_STATUSES,
    type OngoingPricingBasis,
    type ProviderEnquiryResponseStatus,
    type ProviderProposalHistoryEntry,
} from "./ongoingEnquiry.constants.js";

export interface ProviderEnquiryResponse {
    responseId: string;
    enquiryObjectId: Types.ObjectId;
    providerId: Types.ObjectId;
    status: ProviderEnquiryResponseStatus;
    proposedRate?: number;
    pricingBasis?: OngoingPricingBasis;
    proposedSchedule?: string;
    proposedAvailability?: string;
    proposedStartDate?: string;
    durationCommitment?: string;
    termsAndConditions?: string;
    message?: string;
    proposalHistory: ProviderProposalHistoryEntry[];
    interestedAt?: Date;
    proposalSubmittedAt?: Date;
    respondedAt?: Date;
    withdrawnAt?: Date;
    declinedAt?: Date;
}

export interface ProviderEnquiryResponseDocument
    extends ProviderEnquiryResponse,
        Document {
    createdAt: Date;
    updatedAt: Date;
}

const proposalHistorySchema = new Schema<ProviderProposalHistoryEntry>(
    {
        action: {
            type: String,
            enum: ["UPDATED", "WITHDRAWN"],
            required: true,
        },
        previousStatus: {
            type: String,
            enum: PROVIDER_ENQUIRY_RESPONSE_STATUSES,
            required: true,
        },
        proposedRate: { type: Number, min: 0 },
        pricingBasis: { type: String, enum: ONGOING_PRICING_BASES },
        proposedSchedule: { type: String, trim: true, maxlength: 500 },
        proposedAvailability: { type: String, trim: true, maxlength: 300 },
        proposedStartDate: { type: String, trim: true },
        durationCommitment: { type: String, trim: true, maxlength: 200 },
        termsAndConditions: { type: String, trim: true, maxlength: 2000 },
        message: { type: String, trim: true, maxlength: 1000 },
        recordedAt: { type: Date, default: Date.now },
    },
    { _id: false }
);

const providerEnquiryResponseSchema =
    new Schema<ProviderEnquiryResponseDocument>(
        {
            responseId: {
                type: String,
                required: true,
                unique: true,
                trim: true,
            },
            enquiryObjectId: {
                type: Schema.Types.ObjectId,
                ref: "OngoingServiceEnquiry",
                required: true,
            },
            providerId: {
                type: Schema.Types.ObjectId,
                ref: "User",
                required: true,
            },
            status: {
                type: String,
                enum: PROVIDER_ENQUIRY_RESPONSE_STATUSES,
                default: "INTERESTED",
            },
            proposedRate: { type: Number, min: 0.01 },
            pricingBasis: {
                type: String,
                enum: ONGOING_PRICING_BASES,
            },
            proposedSchedule: { type: String, trim: true, maxlength: 500 },
            proposedAvailability: { type: String, trim: true, maxlength: 300 },
            proposedStartDate: { type: String, trim: true },
            durationCommitment: { type: String, trim: true, maxlength: 200 },
            termsAndConditions: { type: String, trim: true, maxlength: 2000 },
            message: { type: String, trim: true, maxlength: 1000 },
            proposalHistory: { type: [proposalHistorySchema], default: [] },
            interestedAt: { type: Date },
            proposalSubmittedAt: { type: Date },
            respondedAt: { type: Date },
            withdrawnAt: { type: Date },
            declinedAt: { type: Date },
        },
        { timestamps: true }
    );

providerEnquiryResponseSchema.index(
    { enquiryObjectId: 1, providerId: 1 },
    { unique: true }
);
providerEnquiryResponseSchema.index({ providerId: 1, status: 1, createdAt: -1 });
providerEnquiryResponseSchema.index({ enquiryObjectId: 1, status: 1 });

export const ProviderEnquiryResponseModel =
    model<ProviderEnquiryResponseDocument>(
        "ProviderEnquiryResponse",
        providerEnquiryResponseSchema
    );
