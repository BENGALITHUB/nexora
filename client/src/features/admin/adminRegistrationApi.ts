import { adminRequest } from "./adminApiClient";

export interface RegistrationItem {
    id: string;
    userId: string;
    fullName: string;
    organizationName?: string;
    authorizedContactPerson?: string;
    email: string;
    mobile: string;
    role: "customer" | "provider";
    status: string;
    approvalStatus: "pending" | "under_review" | "approved" | "rejected";
    rejectionReason?: string;
    emailVerified: boolean;
    emailVerifiedAt?: string;
    phoneVerified: boolean;
    location?: {
        address?: string;
        state?: string;
        district?: string;
        city?: string;
        pinCode?: string;
    };
    locationDisplay: string;
    createdAt: string;
    registeredAt: string;
    approvedAt?: string;
    activationSource?: "automatic" | "admin" | "migration";
    activatedAt?: string;
    approvedBy?: { id: string; name: string; email: string } | null;
    rejectedAt?: string;
    rejectedBy?: { id: string; name: string; email: string } | null;
    profilePhoto?: { publicId: string; secureUrl?: string };
    providerProfile?: {
        organizationName?: string;
        authorizedContactPerson?: string;
        serviceCategoryIds?: string[];
        mainCategory?: string;
        additionalCategories?: string[];
        skills?: string[];
        skillCapabilities?: Array<{
            skill: string;
            category?: string;
            categoryId?: string;
            verificationStatus: "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
            updatedAt?: string;
        }>;
        capabilitiesUpdatedAt?: string | null;
        yearsExperience?: number;
        serviceArea?: string;
        travelRadiusKm?: number;
        workingAddress?: string;
        expectedCharges?: number;
        availability?: string;
        isAvailable?: boolean;
        identityDocumentType?: string;
        identityDocument?: { publicId: string; secureUrl?: string };
        professionalCertificate?: { publicId: string; secureUrl?: string };
        kycStatus?: "not_submitted" | "pending" | "under_review" | "verified" | "rejected";
        kycRemarks?: string;
        kycSubmittedAt?: string;
        kycReviewedAt?: string;
        panLast4?: string;
        bankAccountName?: string;
        bankAccountLast4?: string;
        bankIfsc?: string;
    };
    customerProfile?: {
        totalBookingsCount?: number;
        activeBookingsCount?: number;
        completedServicesCount?: number;
        pendingRequestsCount?: number;
    };
}

export interface RegistrationStatsResponse {
    customer: {
        total: number;
        pending: number;
        under_review: number;
        approved: number;
        rejected: number;
    };
    provider: {
        total: number;
        pending: number;
        under_review: number;
        approved: number;
        rejected: number;
        kycPending: number;
        kycUnderReview: number;
        kycVerified: number;
        kycRejected: number;
    };
    overall: {
        totalRegistrations: number;
        pendingApprovals: number;
        underReview: number;
        totalApproved: number;
        totalRejected: number;
    };
}

export interface ListRegistrationsParams {
    role?: "customer" | "provider" | "all";
    status?: "pending" | "under_review" | "approved" | "rejected" | "all";
    kycStatus?: "not_submitted" | "pending" | "under_review" | "verified" | "rejected" | "all";
    search?: string;
    page?: number;
    limit?: number;
}

export interface PaginatedRegistrationsResponse {
    items: RegistrationItem[];
    pagination: {
        page: number;
        limit: number;
        totalCount: number;
        totalPages: number;
    };
}

function adminApi<T>(path: string, init: RequestInit = {}): Promise<T> {
    return adminRequest<T>(path, init);
}

export function fetchRegistrationStats(): Promise<RegistrationStatsResponse> {
    return adminApi<RegistrationStatsResponse>("/admin/registrations/stats");
}

export function fetchRegistrations(
    params: ListRegistrationsParams = {}
): Promise<PaginatedRegistrationsResponse> {
    const query = new URLSearchParams();
    if (params.role) query.set("role", params.role);
    if (params.status) query.set("status", params.status);
    if (params.kycStatus) query.set("kycStatus", params.kycStatus);
    if (params.search) query.set("search", params.search);
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));

    const qs = query.toString();
    return adminApi<PaginatedRegistrationsResponse>(
        `/admin/registrations${qs ? `?${qs}` : ""}`
    );
}

export function fetchRegistrationDetail(id: string): Promise<{
    user: any;
    auditLogs: any[];
    emailHistory: any[];
}> {
    return adminApi<{ user: any; auditLogs: any[]; emailHistory: any[] }>(
        `/admin/registrations/${id}`
    );
}

export function reviewRegistration(
    id: string,
    remarks?: string
): Promise<{ id: string; approvalStatus: string }> {
    return adminApi<{ id: string; approvalStatus: string }>(
        `/admin/registrations/${id}/review`,
        {
            method: "PATCH",
            body: JSON.stringify({ remarks }),
        }
    );
}

export function approveRegistration(
    id: string,
    remarks?: string
): Promise<{ id: string; approvalStatus: string; emailSent: boolean }> {
    return adminApi<{ id: string; approvalStatus: string; emailSent: boolean }>(
        `/admin/registrations/${id}/approve`,
        {
            method: "PATCH",
            body: JSON.stringify({ remarks }),
        }
    );
}

export function rejectRegistration(
    id: string,
    reason: string
): Promise<{ id: string; approvalStatus: string; rejectionReason: string; emailSent: boolean }> {
    return adminApi<{
        id: string;
        approvalStatus: string;
        rejectionReason: string;
        emailSent: boolean;
    }>(`/admin/registrations/${id}/reject`, {
        method: "PATCH",
        body: JSON.stringify({ reason }),
    });
}

export function decideProviderKyc(
    providerId: string,
    status: "verified" | "rejected",
    remarks?: string,
    reason?: string
): Promise<{ id: string; kycStatus: string; isAvailable: boolean }> {
    return adminApi<{ id: string; kycStatus: string; isAvailable: boolean }>(
        `/admin/registrations/kyc/${providerId}/decision`,
        {
            method: "PATCH",
            body: JSON.stringify({ status, remarks, reason }),
        }
    );
}

export function updateAccountStatus(
    id: string,
    action: "suspend" | "reactivate",
    reason: string
): Promise<{ id: string; status: string; accountStatus: string }> {
    return adminApi<{ id: string; status: string; accountStatus: string }>(
        `/admin/registrations/${id}/status`,
        {
            method: "PATCH",
            body: JSON.stringify({ action, reason }),
        }
    );
}
