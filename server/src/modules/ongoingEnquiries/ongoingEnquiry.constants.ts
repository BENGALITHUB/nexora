import type { Types } from "mongoose";

export const ONGOING_FREQUENCIES = [
    "DAILY",
    "WEEKLY",
    "MONTHLY",
    "CUSTOM",
] as const;
export type OngoingFrequency = (typeof ONGOING_FREQUENCIES)[number];

export const ONGOING_DURATION_TYPES = ["FIXED", "INDEFINITE"] as const;
export type OngoingDurationType = (typeof ONGOING_DURATION_TYPES)[number];

export const ONGOING_PRICING_BASES = [
    "PER_VISIT",
    "PER_HOUR",
    "PER_DAY",
    "PER_WEEK",
    "PER_MONTH",
    "FIXED",
] as const;
export type OngoingPricingBasis = (typeof ONGOING_PRICING_BASES)[number];

export const ONGOING_DISPATCH_MODES = ["DIRECT", "BROADCAST"] as const;
export type OngoingDispatchMode = (typeof ONGOING_DISPATCH_MODES)[number];

export const ONGOING_ENQUIRY_STATUSES = [
    "OPEN",
    "RESPONSES_RECEIVED",
    "ENGAGEMENT_CREATED",
    "EXPIRED",
    "CANCELLED",
] as const;
export type OngoingEnquiryStatus = (typeof ONGOING_ENQUIRY_STATUSES)[number];

export const PROVIDER_ENQUIRY_RESPONSE_STATUSES = [
    "INVITED",
    "INTERESTED",
    "PROPOSAL_SUBMITTED",
    "DECLINED",
    "WITHDRAWN",
    "SELECTED",
    "NOT_SELECTED",
    "EXPIRED",
    "CANCELLED",
] as const;
export type ProviderEnquiryResponseStatus =
    (typeof PROVIDER_ENQUIRY_RESPONSE_STATUSES)[number];

export const ONGOING_ENGAGEMENT_STATUSES = [
    "ACTIVE",
    "PAUSED",
    "COMPLETED",
    "TERMINATED",
    "CANCELLED",
] as const;
export type OngoingEngagementStatus =
    (typeof ONGOING_ENGAGEMENT_STATUSES)[number];

export const ONGOING_WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
] as const;
export type OngoingWeekday = (typeof ONGOING_WEEKDAYS)[number];

export interface OngoingMediaAttachment {
    publicId: string;
    secureUrl: string;
    resourceType: string;
    format?: string;
    mimeType?: string;
    sizeBytes?: number;
    originalName?: string;
}

export interface OngoingEnquiryLocation {
    address: string;
    locality: string;
    city?: string;
    pinCode: string;
}

export interface OngoingEnquiryRepostHistoryEntry {
    previousEnquiryObjectId: Types.ObjectId;
    repostedAt: Date;
    reason?: string;
}

export interface ProviderProposalHistoryEntry {
    action: "UPDATED" | "WITHDRAWN";
    previousStatus: ProviderEnquiryResponseStatus;
    proposedRate?: number;
    pricingBasis?: OngoingPricingBasis;
    proposedSchedule?: string;
    proposedAvailability?: string;
    proposedStartDate?: string;
    durationCommitment?: string;
    termsAndConditions?: string;
    message?: string;
    recordedAt: Date;
}

export interface OngoingEngagementStatusHistoryEntry {
    previousStatus: OngoingEngagementStatus;
    nextStatus: OngoingEngagementStatus;
    changedBy: Types.ObjectId;
    changedByRole: "customer" | "provider" | "admin";
    reason?: string;
    changedAt: Date;
}
