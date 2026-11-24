import { env } from "../../config/environment";
import { AdminAuthApiError } from "./adminAuthApi";

export interface RegistrationItem {
    id: string;
    userId: string;
    fullName: string;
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
    approvedBy?: { id: string; name: string; email: string } | null;
    rejectedAt?: string;
    rejectedBy?: { id: string; name: string; email: string } | null;
    profilePhoto?: { publicId: string; secureUrl?: string };
    providerProfile?: {
        mainCategory?: string;
        additionalCategories?: string[];
        skills?: string[];
        yearsExperience?: number;
        serviceArea?: string;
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

function csrfToken(): string | undefined {
    if (typeof document === "undefined") return undefined;
    return document.cookie
        .split("; ")
        .find((value) => value.startsWith("nexora_csrf="))
        ?.split("=")
        .slice(1)
        .join("=");
}

async function adminApi<T>(path: string, init: RequestInit = {}): Promise<T> {
    const csrf = csrfToken();
    let response: Response;
    try {
        response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
            ...init,
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
                ...init.headers,
            },
        });
    } catch {
        throw new AdminAuthApiError(
            "NETWORK_ERROR",
            "Unable to communicate with the administrative gateway. Please verify network status.",
            0
        );
    }

    const payload = (await response.json().catch(() => null)) as
        | { success: true; data: T; message?: string }
        | { success: false; error: { code: string; message: string } }
        | null;

    if (!response.ok || !payload || !payload.success) {
        const error = payload && !payload.success ? payload.error : undefined;
        throw new AdminAuthApiError(
            error?.code ?? "REQUEST_FAILED",
            error?.message ?? "The administrative request could not be completed.",
            response.status
        );
    }

    return payload.data;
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
