import { env } from "../../config/environment";
import type {
    OngoingEngagementItem,
    OngoingEngagementStatus,
    OngoingPricingBasis,
    OngoingServiceEnquiryItem,
    ProviderEnquiryResponseStatus,
} from "../customer/ongoingEnquiryApi";

export interface ProviderOngoingEnquiryFeedItem {
    response: {
        _id: string;
        responseId: string;
        enquiryObjectId: string;
        providerId: string;
        status: ProviderEnquiryResponseStatus;
        proposedRate?: number;
        pricingBasis?: OngoingPricingBasis;
        proposedSchedule?: string;
        proposedAvailability?: string;
        proposedStartDate?: string;
        durationCommitment?: string;
        termsAndConditions?: string;
        message?: string;
        proposalHistory?: Array<{
            action: "UPDATED" | "WITHDRAWN";
            previousStatus: ProviderEnquiryResponseStatus;
            proposedRate?: number;
            pricingBasis?: OngoingPricingBasis;
            proposedSchedule?: string;
            recordedAt: string;
        }>;
        interestedAt?: string;
        proposalSubmittedAt?: string;
        respondedAt?: string;
        withdrawnAt?: string;
        declinedAt?: string;
        createdAt: string;
        updatedAt: string;
    };
    enquiry: OngoingServiceEnquiryItem;
}

export interface SubmitProposalPayload {
    proposedRate: number;
    pricingBasis: OngoingPricingBasis;
    proposedSchedule: string;
    proposedAvailability?: string;
    proposedStartDate: string;
    durationCommitment?: string;
    termsAndConditions: string;
    message?: string;
}

async function providerOngoingFetch<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const res = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
        },
        ...options,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
        const message =
            json?.error?.message ||
            json?.message ||
            `Request failed (${res.status})`;
        const err = new Error(message) as Error & {
            code?: string;
            status?: number;
        };
        err.code = json?.error?.code;
        err.status = res.status;
        throw err;
    }
    return json.data as T;
}

export async function updateProviderOngoingOptIn(
    acceptingOngoingEnquiries: boolean
): Promise<any> {
    return providerOngoingFetch("/providers/profile", {
        method: "PUT",
        body: JSON.stringify({ acceptingOngoingEnquiries }),
    });
}

export async function getProviderOngoingEnquiries(): Promise<
    ProviderOngoingEnquiryFeedItem[]
> {
    return providerOngoingFetch("/ongoing-enquiries/provider");
}

export async function getProviderProposalHistory(): Promise<
    ProviderOngoingEnquiryFeedItem[]
> {
    return providerOngoingFetch("/ongoing-enquiries/provider/history");
}

export async function expressOngoingEnquiryInterest(
    enquiryId: string,
    message?: string
): Promise<ProviderOngoingEnquiryFeedItem["response"]> {
    return providerOngoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/interest`,
        {
            method: "POST",
            body: JSON.stringify({ message }),
        }
    );
}

export async function submitOngoingEnquiryProposal(
    enquiryId: string,
    payload: SubmitProposalPayload
): Promise<ProviderOngoingEnquiryFeedItem["response"]> {
    return providerOngoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/proposal`,
        {
            method: "POST",
            body: JSON.stringify(payload),
        }
    );
}

export async function declineOngoingEnquiry(
    enquiryId: string
): Promise<ProviderOngoingEnquiryFeedItem["response"]> {
    return providerOngoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/decline`,
        {
            method: "PATCH",
            body: JSON.stringify({}),
        }
    );
}

export async function withdrawOngoingProposal(
    enquiryId: string
): Promise<ProviderOngoingEnquiryFeedItem["response"]> {
    return providerOngoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/withdraw`,
        {
            method: "PATCH",
            body: JSON.stringify({}),
        }
    );
}

export async function getProviderEnquiryAttachmentUrl(
    enquiryId: string,
    attachmentId: string
): Promise<{
    url: string;
    expiresAt: number;
    expiresInSeconds: number;
    originalName?: string;
}> {
    return providerOngoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/attachments/${encodeURIComponent(attachmentId)}`
    );
}

export async function getProviderOngoingEngagements(): Promise<
    Array<
        Omit<OngoingEngagementItem, "customerId"> & {
            customerId:
                | string
                | { _id: string; fullName: string; mobile?: string };
        }
    >
> {
    return providerOngoingFetch("/ongoing-engagements/provider");
}

export async function updateProviderEngagementStatus(
    engagementId: string,
    status: OngoingEngagementStatus,
    reason?: string
): Promise<OngoingEngagementItem> {
    return providerOngoingFetch(
        `/ongoing-engagements/${encodeURIComponent(engagementId)}/status`,
        {
            method: "PATCH",
            body: JSON.stringify({ status, reason }),
        }
    );
}
