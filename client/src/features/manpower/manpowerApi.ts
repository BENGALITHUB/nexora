import { env } from "../../config/environment";
import { adminRequest } from "../admin/adminApiClient";

export type ManpowerStatus =
    | "DRAFT"
    | "PENDING_REVIEW"
    | "APPROVED"
    | "SOURCING"
    | "PARTIALLY_ASSIGNED"
    | "ASSIGNED"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "REJECTED"
    | "CANCELLED"
    | "NEEDS_CLARIFICATION"
    | "SUBMITTED"
    | "UNDER_REVIEW"
    | "FULFILLED";

export interface ManpowerRequirementRecord {
    _id?: string;
    id?: string;
    requirementId: string;
    customerId: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    workTitle?: string;
    category?: string;
    workType: string;
    numWorkers: number;
    requiredSkills?: string[];
    description: string;
    address: string;
    formattedAddress?: string;
    placeId?: string;
    city: string;
    district?: string;
    state?: string;
    pinCode: string;
    latitude?: number;
    longitude?: number;
    location?: {
        type: "Point";
        coordinates: [number, number];
    };
    requiredDate: string;
    endDate?: string;
    durationDays: number;
    workingHours?: string;
    dailyWagePerWorker?: number;
    budgetEstimated: number;
    specialInstructions?: string;
    status: ManpowerStatus;
    adminRemarks?: string;
    rejectionReason?: string;
    clarificationNote?: string;
    reviewedByName?: string;
    reviewedAt?: string;
    assignedSupervisor?: string;
    supervisor?: {
        supervisorId?: string;
        name?: string;
        phone?: string;
        role?: string;
        responsibilities?: string;
        status?: string;
        assignedAt?: string;
        shareContactWithCustomer?: boolean;
    } | null;
    assignedWorkersCount?: number;
    dispatchedAt?: string;
    workStartedAt?: string;
    workCompletedAt?: string;
    completionNotes?: string;
    customerConfirmedAt?: string;
    customerConfirmationNote?: string;
    createdAt: string;
    assignments?: ManpowerAssignmentRecord[];
    history?: RequirementHistoryRecord[];
}

export interface ManpowerOfferRecord {
    offerId: string;
    requirementId: string;
    providerId: string;
    providerName: string;
    providerPhone?: string;
    category: string;
    workTitle: string;
    workLocation: string;
    startDate: string;
    endDate?: string;
    durationDays: number;
    workingHours?: string;
    offeredDailyWage: number;
    description?: string;
    status: "PENDING" | "ACCEPTED" | "DECLINED" | "EXPIRED" | "WITHDRAWN" | "CONFIRMED";
    respondedAt?: string;
    declineReason?: string;
}

export interface ManpowerAssignmentRecord {
    assignmentId: string;
    requirementId: string;
    providerId: string;
    providerName: string;
    providerPhone?: string;
    category: string;
    roleTitle: string;
    dailyWage: number;
    startDate: string;
    endDate: string;
    workingHours?: string;
    status: "CONFIRMED" | "DISPATCHED" | "ARRIVED" | "IN_PROGRESS" | "COMPLETED" | "REPLACED" | "CANCELLED";
    confirmedAt?: string;
    dispatchedAt?: string;
    arrivedAt?: string;
    startedAt?: string;
    completedAt?: string;
    requirement?: Partial<ManpowerRequirementRecord> | null;
    attendance?: WorkerAttendanceRecord[];
}

export interface WorkerAttendanceRecord {
    attendanceId: string;
    requirementId: string;
    assignmentId: string;
    providerId: string;
    providerName: string;
    date: string;
    status: "PRESENT" | "ABSENT" | "HALF_DAY" | "COMPLETED";
    arrivalTime?: string;
    startTime?: string;
    endTime?: string;
    progressNote?: string;
}

export interface RequirementHistoryRecord {
    requirementId: string;
    previousState: string;
    nextState: string;
    actorRole: string;
    actorName: string;
    reason?: string;
    timestamp: string;
}

export interface EligibleWorkerItem {
    id: string;
    fullName: string;
    mobile: string;
    city: string;
    mainCategory: string;
    skills: string[];
    yearsExperience: number;
    expectedCharges: number;
    averageRating: number;
    categoryMatch: boolean;
    skillsMatched: number;
    distanceKm: number | null;
    travelRadiusKm?: number | null;
    roundBand?: 1 | 2 | 3 | null;
    isAvailable?: boolean;
    latitude?: number | null;
    longitude?: number | null;
    offerStatus: string | null;
}

export interface AdminManpowerGeographicAnalytics {
    summary: {
        totalRequirements: number;
        activeWorkSites: number;
        totalWorkersRequested: number;
        totalDeployedWorkers: number;
        unfilledManpowerDemand: number;
        availableEligibleWorkers: number;
        missingCoordinatesCount: number;
    };
    requirementsByRegion: Array<{
        region: string;
        requirementsCount: number;
        activeWorkSites: number;
        workersRequested: number;
        workersAssigned: number;
        unfilledDemand: number;
        availableEligibleWorkers: number;
        coverageGap: number;
    }>;
    workersByArea: Array<{
        area: string;
        totalVerifiedWorkers: number;
        availableEligibleWorkers: number;
    }>;
    coverageGaps: Array<{
        region: string;
        unfilledDemand: number;
        availableEligibleWorkers: number;
        coverageGap: number;
    }>;
}

export interface EligibleSupervisorItem {
    id: string;
    fullName: string;
    mobile: string;
    roleLabel: string;
}

export interface AdminManpowerStats {
    activeContracts: number;
    pendingRequirements: number;
    partiallyAssigned: number;
    totalWorkersRequested: number;
    totalDeployedToday: number;
    averageDailyWage: number;
    manpowerGmvEstimated: number;
    manpowerGmvCompleted: number;
    totalRequirements: number;
}

export interface ManpowerDossierResponse {
    requirement: ManpowerRequirementRecord;
    offers: ManpowerOfferRecord[];
    assignments: ManpowerAssignmentRecord[];
    attendance: WorkerAttendanceRecord[];
    history: RequirementHistoryRecord[];
    documents: Array<{
        documentId: string;
        docType: string;
        generatedAt: string;
    }>;
}

function getPublicCsrfToken(): string | undefined {
    if (typeof document === "undefined") return undefined;
    return document.cookie
        .split("; ")
        .find((value) => value.startsWith("nexora_csrf="))
        ?.split("=")
        .slice(1)
        .join("=");
}

let publicRefreshPromise: Promise<unknown> | undefined;

async function publicRequest<T>(
    path: string,
    init: RequestInit = {},
    allowRefresh = true
): Promise<T> {
    const csrf = getPublicCsrfToken();
    const isFormData =
        typeof FormData !== "undefined" && init.body instanceof FormData;

    const response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
        ...init,
        credentials: "include",
        headers: {
            ...(isFormData ? {} : { "Content-Type": "application/json" }),
            ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
            ...((init.headers as Record<string, string>) || {}),
        },
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || !payload.success) {
        const error = payload && !payload.success ? payload.error : undefined;
        if (
            allowRefresh &&
            response.status === 401 &&
            (error?.code === "SESSION_EXPIRED" || error?.code === "UNAUTHENTICATED")
        ) {
            publicRefreshPromise ??= publicRequest(
                "/auth/refresh",
                { method: "POST" },
                false
            ).finally(() => {
                publicRefreshPromise = undefined;
            });
            await publicRefreshPromise;
            return publicRequest<T>(path, init, false);
        }
        throw new Error(error?.message || "Manpower request failed.");
    }

    return payload.data;
}

/* -------------------------------------------------------------------------- */
/*                               CUSTOMER APIs                                */
/* -------------------------------------------------------------------------- */

export function fetchCustomerManpowerRequirements(): Promise<ManpowerRequirementRecord[]> {
    return publicRequest<ManpowerRequirementRecord[]>("/manpower");
}

export function submitCustomerManpowerRequirement(
    payload: Record<string, unknown>
): Promise<ManpowerRequirementRecord> {
    return publicRequest<ManpowerRequirementRecord>("/manpower", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export function fetchCustomerManpowerDossier(
    requirementId: string
): Promise<ManpowerDossierResponse> {
    return publicRequest<ManpowerDossierResponse>(
        `/manpower/${encodeURIComponent(requirementId)}`
    );
}

export function confirmCustomerManpowerCompletion(
    requirementId: string,
    note?: string
): Promise<ManpowerRequirementRecord> {
    return publicRequest<ManpowerRequirementRecord>(
        `/manpower/${encodeURIComponent(requirementId)}/confirm-completion`,
        {
            method: "POST",
            body: JSON.stringify({ note }),
        }
    );
}

export function cancelCustomerManpowerRequirement(
    requirementId: string,
    reason?: string
): Promise<ManpowerRequirementRecord> {
    return publicRequest<ManpowerRequirementRecord>(
        `/manpower/${encodeURIComponent(requirementId)}/cancel`,
        {
            method: "POST",
            body: JSON.stringify({ reason }),
        }
    );
}

/* -------------------------------------------------------------------------- */
/*                                ADMIN APIs                                  */
/* -------------------------------------------------------------------------- */

export function fetchAdminManpowerStats(): Promise<AdminManpowerStats> {
    return adminRequest<AdminManpowerStats>("/manpower/admin/stats");
}

export function fetchAdminManpowerGeographicAnalytics(filters?: {
    dateFrom?: string;
    dateTo?: string;
    category?: string;
    region?: string;
    status?: string;
}): Promise<AdminManpowerGeographicAnalytics> {
    const qs = new URLSearchParams();
    if (filters?.dateFrom) qs.set("dateFrom", filters.dateFrom);
    if (filters?.dateTo) qs.set("dateTo", filters.dateTo);
    if (filters?.category && filters.category !== "ALL") qs.set("category", filters.category);
    if (filters?.region && filters.region !== "ALL") qs.set("region", filters.region);
    if (filters?.status && filters.status !== "ALL") qs.set("status", filters.status);
    const query = qs.toString();
    return adminRequest<AdminManpowerGeographicAnalytics>(
        `/manpower/admin/geographic-analytics${query ? `?${query}` : ""}`
    );
}

export function fetchAdminManpowerDirectory(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    category?: string;
    region?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
}): Promise<{
    items: ManpowerRequirementRecord[];
    pagination: {
        page: number;
        limit: number;
        totalCount: number;
        totalPages: number;
    };
}> {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.search) qs.set("search", params.search);
    if (params.status) qs.set("status", params.status);
    if (params.category && params.category !== "ALL") qs.set("category", params.category);
    if (params.region && params.region !== "ALL") qs.set("region", params.region);
    if (params.sortBy) qs.set("sortBy", params.sortBy);
    if (params.sortOrder) qs.set("sortOrder", params.sortOrder);
    return adminRequest(`/manpower/admin/directory?${qs.toString()}`);
}

export function fetchAdminManpowerDossier(
    requirementId: string
): Promise<ManpowerDossierResponse> {
    return adminRequest<ManpowerDossierResponse>(
        `/manpower/${encodeURIComponent(requirementId)}`
    );
}

export function reviewAdminManpowerRequirement(
    requirementId: string,
    body: {
        decision: "APPROVED" | "REJECTED" | "NEEDS_CLARIFICATION";
        reason?: string;
        remarks?: string;
    }
): Promise<ManpowerRequirementRecord> {
    return adminRequest<ManpowerRequirementRecord>(
        `/manpower/${encodeURIComponent(requirementId)}/review`,
        {
            method: "PATCH",
            body: JSON.stringify(body),
        }
    );
}

export function fetchEligibleWorkersForRequirement(
    requirementId: string,
    options?: { round?: 1 | 2 | 3; maxRadiusKm?: number }
): Promise<{
    missingCoordinates?: boolean;
    workSite?: {
        requirementId: string;
        workTitle: string;
        category: string;
        address: string;
        latitude: number | null;
        longitude: number | null;
    };
    eligibleWorkers: EligibleWorkerItem[];
    eligibleSupervisors: EligibleSupervisorItem[];
}> {
    const qs = new URLSearchParams();
    if (options?.round) qs.set("round", String(options.round));
    if (options?.maxRadiusKm) qs.set("maxRadiusKm", String(options.maxRadiusKm));
    const query = qs.toString();
    return adminRequest(
        `/manpower/${encodeURIComponent(requirementId)}/eligible-workers${query ? `?${query}` : ""}`
    );
}

export function sendManpowerOffers(
    requirementId: string,
    providerIds: string[],
    offeredDailyWage?: number
): Promise<ManpowerOfferRecord[]> {
    return adminRequest(
        `/manpower/${encodeURIComponent(requirementId)}/offers`,
        {
            method: "POST",
            body: JSON.stringify({ providerIds, offeredDailyWage }),
        }
    );
}

export function confirmManpowerCrew(
    requirementId: string,
    providerIds: string[]
): Promise<{
    requirement: ManpowerRequirementRecord;
    assignments: ManpowerAssignmentRecord[];
}> {
    return adminRequest(
        `/manpower/${encodeURIComponent(requirementId)}/crew/confirm`,
        {
            method: "POST",
            body: JSON.stringify({ providerIds }),
        }
    );
}

export function assignManpowerSupervisor(
    requirementId: string,
    body: {
        supervisorId: string;
        responsibilities: string;
        shareContactWithCustomer: boolean;
    }
): Promise<ManpowerRequirementRecord> {
    return adminRequest(
        `/manpower/${encodeURIComponent(requirementId)}/supervisor`,
        {
            method: "POST",
            body: JSON.stringify(body),
        }
    );
}

export function dispatchManpowerCrew(
    requirementId: string
): Promise<ManpowerRequirementRecord> {
    return adminRequest(
        `/manpower/${encodeURIComponent(requirementId)}/dispatch`,
        { method: "POST" }
    );
}

export function adminBulkManpowerAction(
    requirementIds: string[],
    action: "APPROVED" | "REJECTED",
    reason?: string
): Promise<Array<{ requirementId: string; ok: boolean; error?: string }>> {
    return adminRequest("/manpower/admin/bulk-action", {
        method: "POST",
        body: JSON.stringify({ requirementIds, action, reason }),
    });
}

export function createAdminManualManpower(
    payload: Record<string, unknown>
): Promise<ManpowerRequirementRecord> {
    return adminRequest<ManpowerRequirementRecord>("/manpower", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function downloadManpowerPdf(
    requirementId: string,
    docType: "agreement" | "wage-slip"
): Promise<void> {
    const response = await fetch(
        `${env.VITE_API_BASE_URL}/manpower/${encodeURIComponent(requirementId)}/documents/${docType}`,
        { credentials: "include" }
    );
    if (!response.ok) {
        const err = await response.json().catch(() => null);
        throw new Error(
            err?.error?.message || `Unable to download ${docType} document.`
        );
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NEXORA-${docType}-${requirementId}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/* -------------------------------------------------------------------------- */
/*                               PROVIDER APIs                                */
/* -------------------------------------------------------------------------- */

export function fetchProviderManpowerOffers(): Promise<ManpowerOfferRecord[]> {
    return publicRequest<ManpowerOfferRecord[]>("/manpower/provider/offers");
}

export function respondToManpowerOffer(
    offerId: string,
    action: "accept" | "decline",
    reason?: string
): Promise<ManpowerOfferRecord> {
    return publicRequest<ManpowerOfferRecord>(
        `/manpower/provider/offers/${encodeURIComponent(offerId)}/respond`,
        {
            method: "POST",
            body: JSON.stringify({ action, reason }),
        }
    );
}

export function fetchProviderManpowerAssignments(): Promise<ManpowerAssignmentRecord[]> {
    return publicRequest<ManpowerAssignmentRecord[]>(
        "/manpower/provider/assignments"
    );
}

export function recordProviderManpowerAttendance(
    assignmentId: string,
    action: "ARRIVED" | "START_WORK" | "PRESENT" | "HALF_DAY" | "ABSENT" | "COMPLETE_WORK",
    progressNote?: string
): Promise<{
    assignment: ManpowerAssignmentRecord;
    attendance: WorkerAttendanceRecord;
    requirementStatus: string;
}> {
    return publicRequest(
        `/manpower/provider/assignments/${encodeURIComponent(assignmentId)}/attendance`,
        {
            method: "POST",
            body: JSON.stringify({ action, progressNote }),
        }
    );
}
