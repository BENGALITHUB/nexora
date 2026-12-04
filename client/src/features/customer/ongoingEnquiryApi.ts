import { env } from "../../config/environment";

export type OngoingFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";
export type OngoingDurationType = "FIXED" | "INDEFINITE";
export type OngoingPricingBasis =
    | "PER_VISIT"
    | "PER_HOUR"
    | "PER_DAY"
    | "PER_WEEK"
    | "PER_MONTH"
    | "FIXED";
export type OngoingDispatchMode = "DIRECT" | "BROADCAST";
export type OngoingEnquiryStatus =
    | "OPEN"
    | "RESPONSES_RECEIVED"
    | "ENGAGEMENT_CREATED"
    | "EXPIRED"
    | "CANCELLED";
export type ProviderEnquiryResponseStatus =
    | "INVITED"
    | "INTERESTED"
    | "PROPOSAL_SUBMITTED"
    | "DECLINED"
    | "WITHDRAWN"
    | "SELECTED"
    | "NOT_SELECTED"
    | "EXPIRED"
    | "CANCELLED";
export type OngoingEngagementStatus =
    | "ACTIVE"
    | "PAUSED"
    | "COMPLETED"
    | "TERMINATED"
    | "CANCELLED";

export interface OngoingEnquiryLocation {
    address: string;
    locality: string;
    city?: string;
    pinCode: string;
}

export interface OngoingServiceEnquiryItem {
    _id: string;
    enquiryId: string;
    customerId: string;
    categoryId: string;
    categoryName: string;
    subcategoryId?: string;
    subcategoryName?: string;
    serviceId?: string;
    serviceName: string;
    description: string;
    attachments?: Array<{
        attachmentId?: string;
        publicId: string;
        secureUrl?: string;
        resourceType: string;
        format?: string;
        mimeType?: string;
        sizeBytes?: number;
        originalName?: string;
    }>;
    location: OngoingEnquiryLocation;
    frequency: OngoingFrequency;
    durationType: OngoingDurationType;
    startDate: string;
    endDate?: string;
    preferredDays: string[];
    preferredTimeWindow: string;
    expectedDurationPerVisitMinutes?: number;
    budgetMin?: number;
    budgetMax?: number;
    pricingBasis?: OngoingPricingBasis;
    dispatchMode: OngoingDispatchMode;
    invitedProviderId?: string;
    status: OngoingEnquiryStatus;
    expiresAt: string;
    extensionCount: number;
    selectedResponseObjectId?: string;
    engagementObjectId?: string;
    repostedFromEnquiryObjectId?: string;
    repostHistory?: Array<{
        previousEnquiryObjectId: string;
        repostedAt: string;
        reason?: string;
    }>;
    cancellationReason?: string;
    createdAt: string;
    updatedAt: string;
    responseSummary?: {
        totalInvited: number;
        interestedCount: number;
        proposalCount: number;
    };
}

export interface PopulatedProviderSummary {
    _id: string;
    fullName: string;
    profilePhoto?: { secureUrl?: string };
    providerProfile?: {
        mainCategory?: string;
        skills?: string[];
        kycStatus?: string;
        completedJobsCount?: number;
        averageRating?: number;
        yearsExperience?: number;
    };
}

export interface ProviderEnquiryResponseItem {
    _id: string;
    responseId: string;
    enquiryObjectId: string;
    providerId: string | PopulatedProviderSummary;
    status: ProviderEnquiryResponseStatus;
    proposedRate?: number;
    pricingBasis?: OngoingPricingBasis;
    proposedSchedule?: string;
    proposedAvailability?: string;
    proposedStartDate?: string;
    durationCommitment?: string;
    termsAndConditions?: string;
    message?: string;
    interestedAt?: string;
    proposalSubmittedAt?: string;
    respondedAt?: string;
    createdAt: string;
    updatedAt: string;
}

export interface OngoingEngagementItem {
    _id: string;
    engagementId: string;
    enquiryObjectId: string;
    selectedResponseObjectId: string;
    customerId: string;
    providerId: string;
    serviceSnapshot: {
        categoryId: string;
        categoryName: string;
        subcategoryId?: string;
        subcategoryName?: string;
        serviceId?: string;
        serviceName: string;
        description: string;
        location: OngoingEnquiryLocation;
    };
    agreedPrice: number;
    pricingBasis: OngoingPricingBasis;
    agreedFrequency: OngoingFrequency;
    recurringSchedule: {
        preferredDays: string[];
        preferredTimeWindow: string;
        expectedDurationPerVisitMinutes?: number;
        proposedScheduleNote?: string;
    };
    startDate: string;
    endDate?: string;
    durationType: OngoingDurationType;
    termsAndConditions?: string;
    status: OngoingEngagementStatus;
    terminationReason?: string;
    statusHistory: Array<{
        previousStatus: OngoingEngagementStatus;
        nextStatus: OngoingEngagementStatus;
        changedBy: string;
        changedByRole: "customer" | "provider" | "admin";
        reason?: string;
        changedAt: string;
    }>;
    createdAt: string;
    updatedAt: string;
}

export interface CreateOngoingEnquiryPayload {
    categoryId: string;
    categoryName: string;
    subcategoryId?: string;
    subcategoryName?: string;
    serviceId?: string;
    serviceName: string;
    description: string;
    attachments?: Array<{
        attachmentId?: string;
        publicId: string;
        secureUrl?: string;
        resourceType: string;
        format?: string;
        mimeType?: string;
        sizeBytes?: number;
        originalName?: string;
    }>;
    location: OngoingEnquiryLocation;
    frequency: OngoingFrequency;
    durationType: OngoingDurationType;
    startDate: string;
    endDate?: string;
    preferredDays: string[];
    preferredTimeWindow: string;
    expectedDurationPerVisitMinutes?: number;
    budgetMin?: number;
    budgetMax?: number;
    pricingBasis?: OngoingPricingBasis;
    dispatchMode: OngoingDispatchMode;
    invitedProviderId?: string;
}

async function ongoingFetch<T>(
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

export async function createOngoingEnquiry(
    payload: CreateOngoingEnquiryPayload,
    files: File[] = [],
    onProgress?: (percent: number) => void
): Promise<{ enquiry: OngoingServiceEnquiryItem; invitedCount: number }> {
    if (!files || files.length === 0) {
        return ongoingFetch("/ongoing-enquiries", {
            method: "POST",
            body: JSON.stringify(payload),
        });
    }

    const formData = new FormData();
    formData.append("categoryId", payload.categoryId);
    formData.append("categoryName", payload.categoryName);
    if (payload.subcategoryId) formData.append("subcategoryId", payload.subcategoryId);
    if (payload.subcategoryName) formData.append("subcategoryName", payload.subcategoryName);
    if (payload.serviceId) formData.append("serviceId", payload.serviceId);
    formData.append("serviceName", payload.serviceName);
    formData.append("description", payload.description);
    formData.append("location", JSON.stringify(payload.location));
    formData.append("frequency", payload.frequency);
    formData.append("durationType", payload.durationType);
    formData.append("startDate", payload.startDate);
    if (payload.endDate) formData.append("endDate", payload.endDate);
    formData.append("preferredDays", JSON.stringify(payload.preferredDays));
    formData.append("preferredTimeWindow", payload.preferredTimeWindow);
    if (payload.expectedDurationPerVisitMinutes !== undefined) {
        formData.append(
            "expectedDurationPerVisitMinutes",
            String(payload.expectedDurationPerVisitMinutes)
        );
    }
    if (payload.budgetMin !== undefined) formData.append("budgetMin", String(payload.budgetMin));
    if (payload.budgetMax !== undefined) formData.append("budgetMax", String(payload.budgetMax));
    if (payload.pricingBasis) formData.append("pricingBasis", payload.pricingBasis);
    formData.append("dispatchMode", payload.dispatchMode);
    if (payload.invitedProviderId) {
        formData.append("invitedProviderId", payload.invitedProviderId);
    }
    for (const file of files) {
        formData.append("attachments", file);
    }

    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${env.VITE_API_BASE_URL}/ongoing-enquiries`);
        xhr.withCredentials = true;

        xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable && onProgress) {
                onProgress(Math.round((evt.loaded / evt.total) * 100));
            }
        };

        xhr.onload = () => {
            try {
                const json = JSON.parse(xhr.responseText || "{}");
                if (xhr.status >= 200 && xhr.status < 300 && json.success !== false) {
                    onProgress?.(100);
                    resolve(json.data);
                } else {
                    reject(
                        new Error(
                            json?.error?.message ||
                                json?.message ||
                                `Request failed (${xhr.status})`
                        )
                    );
                }
            } catch {
                reject(new Error(`Request failed (${xhr.status})`));
            }
        };

        xhr.onerror = () => {
            reject(new Error("Network error while uploading enquiry attachments."));
        };

        xhr.send(formData);
    });
}

export async function getCustomerOngoingEnquiries(): Promise<
    OngoingServiceEnquiryItem[]
> {
    return ongoingFetch("/ongoing-enquiries/customer");
}

export async function getCustomerOngoingEnquiryDetail(
    enquiryId: string
): Promise<{
    enquiry: OngoingServiceEnquiryItem;
    responses: ProviderEnquiryResponseItem[];
}> {
    return ongoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}`
    );
}

export async function getOngoingEnquiryAttachmentUrl(
    enquiryId: string,
    attachmentId: string
): Promise<{
    url: string;
    expiresAt: number;
    expiresInSeconds: number;
    originalName?: string;
}> {
    return ongoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/attachments/${encodeURIComponent(attachmentId)}`
    );
}

export async function cancelOngoingEnquiry(
    enquiryId: string,
    reason: string
): Promise<OngoingServiceEnquiryItem> {
    return ongoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/cancel`,
        {
            method: "PATCH",
            body: JSON.stringify({ reason }),
        }
    );
}

export async function extendOngoingEnquiryDeadline(
    enquiryId: string,
    extraDays = 7
): Promise<OngoingServiceEnquiryItem> {
    return ongoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/extend`,
        {
            method: "PATCH",
            body: JSON.stringify({ extraDays }),
        }
    );
}

export async function repostOngoingEnquiry(
    enquiryId: string,
    payload: { reason?: string; startDate?: string; endDate?: string } = {}
): Promise<{ enquiry: OngoingServiceEnquiryItem; invitedCount: number }> {
    return ongoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/repost`,
        {
            method: "POST",
            body: JSON.stringify(payload),
        }
    );
}

export async function selectOngoingProposal(
    enquiryId: string,
    responseId: string
): Promise<{
    enquiry: OngoingServiceEnquiryItem;
    engagement: OngoingEngagementItem;
}> {
    return ongoingFetch(
        `/ongoing-enquiries/${encodeURIComponent(enquiryId)}/select-proposal`,
        {
            method: "POST",
            body: JSON.stringify({ responseId }),
        }
    );
}

export async function getCustomerOngoingEngagements(): Promise<
    OngoingEngagementItem[]
> {
    return ongoingFetch("/ongoing-engagements/customer");
}

export async function updateCustomerEngagementStatus(
    engagementId: string,
    status: OngoingEngagementStatus,
    reason?: string
): Promise<OngoingEngagementItem> {
    return ongoingFetch(
        `/ongoing-engagements/${encodeURIComponent(engagementId)}/status`,
        {
            method: "PATCH",
            body: JSON.stringify({ status, reason }),
        }
    );
}

export async function getOngoingEligibleProviders(params?: {
    category?: string;
    city?: string;
    pinCode?: string;
}): Promise<
    Array<{
        id: string;
        fullName: string;
        profilePhoto: string;
        mainCategory: string;
        yearsExperience: number;
        averageRating: number;
        reviewCount: number;
        serviceArea: string;
        kycVerified: boolean;
        acceptingOngoingEnquiries: boolean;
    }>
> {
    const qs = new URLSearchParams();
    qs.set("acceptingOngoingEnquiries", "true");
    if (params?.category) qs.set("category", params.category);
    if (params?.city) qs.set("city", params.city);
    if (params?.pinCode) qs.set("pinCode", params.pinCode);
    const data = await ongoingFetch<any>(
        `/matching/professionals?${qs.toString()}`
    );
    return Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
}
