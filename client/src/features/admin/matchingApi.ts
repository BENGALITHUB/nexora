import { adminRequest } from "./adminApiClient";

export interface MatchingSettings {
    batchSize: number;
    responseTimeoutSeconds: number;
    autoReassign: boolean;
    round1Km: number;
    round2Km: number;
    round3Km: number;
}

export interface MatchingEngineHealth {
    isRunning: boolean;
    status: "HEALTHY" | "DEGRADED" | "STOPPED";
    workerId: string;
    pendingMatchingJobs: number;
    activeDispatches: number;
    noMatchCount: number;
    failedJobs: number;
    lastSuccessfulRunAt: string | null;
    lastHeartbeatAt: string | null;
    lastError: string | null;
    totalCycles: number;
    totalExpiredProcessed: number;
    totalEscalations: number;
}

export interface DispatchNotifiedProvider {
    providerId: string;
    providerName: string;
    distanceKm: number | null;
    roundBand: number;
    batchNumber: number;
    status: "PENDING" | "ACCEPTED" | "DECLINED" | "EXPIRED" | "CLOSED";
    sentAt: string;
    expiresAt: string;
    respondedAt?: string;
    declineReason?: string;
}

export interface DispatchHistoryEntry {
    previousState: string;
    nextState: string;
    actorRole: string;
    actorName: string;
    reason?: string;
    timestamp: string;
}

export interface DispatchFeedItem {
    dispatchId: string;
    offerId: string;
    serviceName: string;
    category: string;
    customerName: string;
    address: string;
    latitude?: number | null;
    longitude?: number | null;
    missingCoordinates?: boolean;
    requestedDate: string;
    preferredTime: string;
    dispatchStatus: string;
    currentRound: number;
    radiusTierKm: number;
    batchNumber: number;
    isPaused: boolean;
    expiresAt: string | null;
    remainingSeconds: number;
    acceptedProvider: string | null;
    noMatchReason: string | null;
    bookingId: string | null;
    providersNotified: DispatchNotifiedProvider[];
    activePendingCount: number;
    history: DispatchHistoryEntry[];
}

export interface MatchingOverviewResponse {
    settings: MatchingSettings;
    engineHealth: MatchingEngineHealth;
    feeds: DispatchFeedItem[];
}

export interface EligibleProviderCandidate {
    id: string;
    name: string;
    mobile: string;
    category: string;
    skills: string[];
    area: string;
    yearsExperience: number;
    averageRating: number;
    completedJobsCount: number;
    isAvailable: boolean;
    hasConflict: boolean;
    withinWorkingHours: boolean;
    categoryMatch: boolean;
    skillScore: number;
    skillsMatch?: boolean;
    distanceKm: number | null;
    travelRadiusKm?: number | null;
    roundBand?: 1 | 2 | 3 | null;
    activeWorkloadCount?: number;
    eligibilityReason?: string;
    latitude?: number | null;
    longitude?: number | null;
}

export interface RoundCounts {
    round1: number;
    round2: number;
    round3: number;
}

export interface ProximityScanPreview {
    scannedAt: string;
    matchableCount: number;
    requests: Array<{
        offerId: string;
        serviceName: string;
        category: string;
        customerName: string;
        address: string;
        latitude?: number | null;
        longitude?: number | null;
        requestedDate: string;
        preferredTime: string;
        dispatchStatus: string;
        missingCoordinates: boolean;
        eligibleCount: number;
        roundCounts?: RoundCounts;
        topCandidates: EligibleProviderCandidate[];
    }>;
}

export async function getMatchingOverview(): Promise<MatchingOverviewResponse> {
    return adminRequest<MatchingOverviewResponse>("/matching/overview");
}

export async function updateMatchingSettings(
    patch: Partial<MatchingSettings>
): Promise<MatchingSettings> {
    return adminRequest<MatchingSettings>("/matching/settings", {
        method: "PATCH",
        body: JSON.stringify(patch),
    });
}

export async function scanProximity(): Promise<ProximityScanPreview> {
    return adminRequest<ProximityScanPreview>("/matching/scan-proximity", {
        method: "POST",
    });
}

export async function startOrRetryDispatch(
    offerId: string,
    options?: { round?: number; forceRetry?: boolean }
) {
    return adminRequest<unknown>(
        `/matching/dispatch/${encodeURIComponent(offerId)}/start`,
        {
            method: "POST",
            body: JSON.stringify(options || {}),
        }
    );
}

export async function pauseDispatch(offerId: string, reason?: string) {
    return adminRequest<unknown>(
        `/matching/dispatch/${encodeURIComponent(offerId)}/pause`,
        {
            method: "POST",
            body: JSON.stringify({ reason }),
        }
    );
}

export async function cancelDispatch(offerId: string, reason?: string) {
    return adminRequest<unknown>(
        `/matching/dispatch/${encodeURIComponent(offerId)}/cancel`,
        {
            method: "POST",
            body: JSON.stringify({ reason }),
        }
    );
}

export async function searchEligibleProviders(
    offerId: string,
    search?: string,
    availableOnly = true,
    round?: 1 | 2 | 3
): Promise<{
    missingCoordinates: boolean;
    roundCounts?: RoundCounts;
    candidates: EligibleProviderCandidate[];
    diagnostics?: {
        offerId: string;
        category: string;
        dispatchStatus: string;
        currentRound: number;
        noMatchReason: string | null;
        selectedRound: 1 | 2 | 3 | null;
    };
}> {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    params.set("availableOnly", String(availableOnly));
    if (round) params.set("round", String(round));
    return adminRequest(
        `/matching/dispatch/${encodeURIComponent(offerId)}/providers?${params.toString()}`
    );
}

export async function manualOfferOrAssign(
    offerId: string,
    providerId: string,
    mode: "OFFER" | "ASSIGN" = "OFFER"
) {
    return adminRequest<unknown>(
        `/matching/dispatch/${encodeURIComponent(offerId)}/manual-offer`,
        {
            method: "POST",
            body: JSON.stringify({ providerId, mode }),
        }
    );
}
