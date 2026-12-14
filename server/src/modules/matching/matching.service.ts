import { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { recordAuditLog } from "../admin/adminAuditLog.model.js";
import { getPlatformPreferences, PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
} from "../providers/provider.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { UserModel, resolveProviderDisplayName } from "../users/user.model.js";
import { sendManpowerEventEmail } from "../../services/email/email.service.js";
import {
    getOrCreateMatchingEngineHealth,
    MatchingEngineHealthModel,
} from "./matching.model.js";

export interface MatchingSettingsDTO {
    batchSize: number;
    responseTimeoutSeconds: number;
    autoReassign: boolean;
    round1Km: number;
    round2Km: number;
    round3Km: number;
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
    skillsMatch: boolean;
    distanceKm: number | null;
    travelRadiusKm?: number | null;
    roundBand: 1 | 2 | 3 | null;
    activeWorkloadCount: number;
    availabilityStatus: string;
    withinCoverageRadius: boolean;
    eligibilityReason?: string;
    latitude?: number | null;
    longitude?: number | null;
}

export interface RoundCounts {
    round1: number;
    round2: number;
    round3: number;
}

function escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function hasValidCoordinates(lat?: unknown, lon?: unknown): boolean {
    if (typeof lat !== "number" || typeof lon !== "number") return false;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return false;
    if (lat === 0 && lon === 0) return false;
    return true;
}

function parseTimeToMinutes(timeStr?: string): number | null {
    if (!timeStr) return null;
    const trimmed = timeStr.trim().toUpperCase();
    const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (match12) {
        let h = Number(match12[1]);
        const m = Number(match12[2]);
        const period = match12[3];
        if (period === "PM" && h < 12) h += 12;
        if (period === "AM" && h === 12) h = 0;
        return h * 60 + m;
    }
    const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
        return Number(match24[1]) * 60 + Number(match24[2]);
    }
    return null;
}

function isWithinWorkingHours(
    workingStart?: string,
    workingEnd?: string,
    preferredTime?: string
): boolean {
    const reqMin = parseTimeToMinutes(preferredTime);
    const startMin = parseTimeToMinutes(workingStart);
    const endMin = parseTimeToMinutes(workingEnd);
    if (reqMin === null || startMin === null || endMin === null) {
        return true;
    }
    if (endMin < startMin) {
        return reqMin >= startMin || reqMin <= endMin;
    }
    return reqMin >= startMin && reqMin <= endMin;
}

function computeSkillScore(
    skills: string[],
    offer: { serviceName?: string; subcategory?: string; description?: string }
): number {
    if (!Array.isArray(skills) || skills.length === 0) return 0;
    const haystack = `${offer.serviceName || ""} ${offer.subcategory || ""} ${offer.description || ""}`
        .toLowerCase();
    let score = 0;
    for (const skill of skills) {
        const normalized = String(skill || "").trim().toLowerCase();
        if (normalized && haystack.includes(normalized)) {
            score += 1;
        }
    }
    return score;
}

function extractOfferCoordinates(offer: any): { latitude: number; longitude: number } | null {
    if (hasValidCoordinates(offer?.latitude, offer?.longitude)) {
        return { latitude: offer.latitude, longitude: offer.longitude };
    }
    const coords = offer?.locationCoords?.coordinates;
    if (Array.isArray(coords) && coords.length === 2 && hasValidCoordinates(coords[1], coords[0])) {
        return { latitude: coords[1], longitude: coords[0] };
    }
    return null;
}

function resolveRoundBand(
    distanceKm: number | null,
    settings: Pick<MatchingSettingsDTO, "round1Km" | "round2Km" | "round3Km">
): 1 | 2 | 3 | null {
    if (distanceKm === null || !Number.isFinite(distanceKm) || distanceKm < 0) return null;
    if (distanceKm <= settings.round1Km) return 1;
    if (distanceKm <= settings.round2Km) return 2;
    if (distanceKm <= settings.round3Km) return 3;
    return null;
}

function isProviderScheduledForDate(pp: any, requestedDate?: string): boolean {
    if (!requestedDate) return true;
    if (pp?.temporaryOffDate && String(pp.temporaryOffDate).trim() === String(requestedDate).trim()) {
        return false;
    }
    if (Array.isArray(pp?.serviceDays) && pp.serviceDays.length > 0) {
        const parsed = new Date(`${requestedDate}T00:00:00Z`);
        if (!Number.isNaN(parsed.getTime())) {
            const weekdayNames = [
                "Sunday",
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
            ];
            const dayName = weekdayNames[parsed.getUTCDay()];
            if (dayName && !pp.serviceDays.includes(dayName)) {
                return false;
            }
        }
    }
    return true;
}

async function notifyAdminsOnNoMatch(offer: any, reason: string) {
    try {
        const admins = await UserModel.find({ role: "admin", status: "active" })
            .select("_id email fullName")
            .lean();
        for (const admin of admins) {
            if (admin.email) {
                await sendManpowerEventEmail({
                    recipient: admin.email,
                    recipientId: admin._id as Types.ObjectId,
                    recipientName: admin.fullName || "NEXORA Admin",
                    subject: `Matching Escalation Required: ${offer.offerId} (NO_MATCH)`,
                    text: `${offer.serviceName} for ${offer.customerName} (${offer.address}) could not be matched. Reason: ${reason}`,
                    idempotencyKey: `matching-nomatch:${offer.offerId}:${admin._id}:${offer.matchingMeta?.batchNumber || 0}`,
                    metadata: { offerId: offer.offerId, reason },
                }).catch(() => {});
            }
        }
    } catch {
        // Non-blocking notification
    }
}

async function notifyCustomerOnRequestUpdate(params: {
    customerId?: Types.ObjectId | string;
    offerId: string;
    title: string;
    message: string;
    eventKey: string;
}) {
    if (!params.customerId) return;
    try {
        await CustomerNotificationModel.create({
            customerId: params.customerId,
            type: "MATCH",
            title: params.title,
            message: params.message,
            link: "/customer/requests",
        }).catch(() => {});
    } catch {
        // Non-blocking
    }
}

export class MatchingService {
    async getMatchingSettings(): Promise<MatchingSettingsDTO> {
        const prefs = await getPlatformPreferences().catch(() => null);
        const m = prefs?.matching;
        return {
            batchSize: Math.min(10, Math.max(1, m?.maxDispatchCandidates ?? 3)),
            responseTimeoutSeconds: Math.min(1800, Math.max(30, m?.providerTimeoutSeconds ?? 180)),
            autoReassign: m?.autoRetryDispatch ?? true,
            round1Km: m?.primaryRadiusKm ?? 5,
            round2Km: m?.secondaryRadiusKm ?? 10,
            round3Km: m?.tertiaryRadiusKm ?? 20,
        };
    }

    async updateMatchingSettings(
        admin: { id: string; fullName: string; email: string },
        patch: Partial<MatchingSettingsDTO>,
        ip = "127.0.0.1"
    ): Promise<MatchingSettingsDTO> {
        const prefs = await getPlatformPreferences();
        const current = await this.getMatchingSettings();

        const nextBatch =
            patch.batchSize !== undefined
                ? Math.min(10, Math.max(1, Math.round(patch.batchSize)))
                : current.batchSize;
        const nextTimeout =
            patch.responseTimeoutSeconds !== undefined
                ? Math.min(1800, Math.max(30, Math.round(patch.responseTimeoutSeconds)))
                : current.responseTimeoutSeconds;
        const nextAutoReassign =
            patch.autoReassign !== undefined ? Boolean(patch.autoReassign) : current.autoReassign;
        const nextR1 =
            patch.round1Km !== undefined ? Math.max(1, patch.round1Km) : current.round1Km;
        const nextR2 =
            patch.round2Km !== undefined
                ? Math.max(nextR1 + 1, patch.round2Km)
                : Math.max(nextR1 + 1, current.round2Km);
        const nextR3 =
            patch.round3Km !== undefined
                ? Math.max(nextR2 + 1, patch.round3Km)
                : Math.max(nextR2 + 1, current.round3Km);

        await PlatformPreferencesModel.updateOne(
            { _id: prefs._id },
            {
                $set: {
                    "matching.maxDispatchCandidates": nextBatch,
                    "matching.providerTimeoutSeconds": nextTimeout,
                    "matching.autoRetryDispatch": nextAutoReassign,
                    "matching.primaryRadiusKm": nextR1,
                    "matching.secondaryRadiusKm": nextR2,
                    "matching.tertiaryRadiusKm": nextR3,
                    updatedBy: new Types.ObjectId(admin.id),
                },
            }
        );

        await recordAuditLog({
            admin,
            action: "UPDATE_MATCHING_SETTINGS",
            module: "Provider Matching",
            recordId: "matching-settings",
            reason: `Updated batchSize=${nextBatch}, timeout=${nextTimeout}s, autoReassign=${nextAutoReassign}`,
            details: {
                previous: current,
                next: {
                    batchSize: nextBatch,
                    responseTimeoutSeconds: nextTimeout,
                    autoReassign: nextAutoReassign,
                    round1Km: nextR1,
                    round2Km: nextR2,
                    round3Km: nextR3,
                },
            },
            ip,
        });

        return {
            batchSize: nextBatch,
            responseTimeoutSeconds: nextTimeout,
            autoReassign: nextAutoReassign,
            round1Km: nextR1,
            round2Km: nextR2,
            round3Km: nextR3,
        };
    }

    async discoverEligibleProviders(
        offer: any,
        options?: {
            search?: string;
            availableOnly?: boolean;
            minRadiusKm?: number;
            maxRadiusKm?: number;
            round?: 1 | 2 | 3;
            requireValidCoordinates?: boolean;
            includeAdminMapCoordinates?: boolean;
        }
    ): Promise<{
        missingCoordinates: boolean;
        roundCounts: RoundCounts;
        candidates: EligibleProviderCandidate[];
    }> {
        const settings = await this.getMatchingSettings();
        const offerCoords = extractOfferCoordinates(offer);
        const coordsValid = offerCoords !== null;
        if (!coordsValid && options?.requireValidCoordinates) {
            return {
                missingCoordinates: true,
                roundCounts: { round1: 0, round2: 0, round3: 0 },
                candidates: [],
            };
        }

        let effectiveMinKm = options?.minRadiusKm ?? 0;
        let effectiveMaxKm = options?.maxRadiusKm;
        if (options?.round === 1) {
            effectiveMinKm = 0;
            effectiveMaxKm = settings.round1Km;
        } else if (options?.round === 2) {
            effectiveMinKm = settings.round1Km;
            effectiveMaxKm = settings.round2Km;
        } else if (options?.round === 3) {
            effectiveMinKm = settings.round2Km;
            effectiveMaxKm = settings.round3Km;
        }

        const baseQuery: Record<string, unknown> = {
            role: "provider",
            status: "active",
            accountStatus: { $in: ["active", null] },
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
        };
        if (options?.availableOnly) {
            baseQuery["providerProfile.isAvailable"] = true;
            baseQuery["providerProfile.availability"] = { $ne: "unavailable" };
        }
        if (options?.search?.trim()) {
            const regex = new RegExp(escapeRegex(options.search.trim()), "i");
            baseQuery.$or = [
                { fullName: regex },
                { "providerProfile.mainCategory": regex },
                { "providerProfile.skills": regex },
                { "providerProfile.serviceArea": regex },
                { "location.city": regex },
            ];
        }

        let providers: any[] = [];
        if (coordsValid && effectiveMaxKm) {
            try {
                const geoNearStage: Record<string, unknown> = {
                    near: {
                        type: "Point",
                        coordinates: [offerCoords.longitude, offerCoords.latitude],
                    },
                    distanceField: "geoDistanceMeters",
                    maxDistance: effectiveMaxKm * 1000,
                    spherical: true,
                    query: baseQuery,
                };
                if (effectiveMinKm > 0) {
                    geoNearStage.minDistance = effectiveMinKm * 1000;
                }
                providers = await UserModel.aggregate([
                    { $geoNear: geoNearStage as any },
                    {
                        $project: {
                            fullName: 1,
                            mobile: 1,
                            location: 1,
                            providerProfile: 1,
                            geoDistanceMeters: 1,
                        },
                    },
                ]);
            } catch {
                providers = await UserModel.find(baseQuery)
                    .select("fullName mobile location providerProfile")
                    .lean();
            }
        } else {
            providers = await UserModel.find(baseQuery)
                .select("fullName mobile location providerProfile")
                .lean();
        }

        const activeDateBookings = await BookingModel.find({
            scheduledDate: offer.requestedDate,
            status: {
                $in: [
                    "PROVIDER_ASSIGNED",
                    "PROVIDER_ACCEPTED",
                    "PROVIDER_EN_ROUTE",
                    "PROVIDER_ARRIVED",
                    "SERVICE_STARTED",
                ],
            },
        } as Record<string, any>)
            .select("providerId scheduledTime")
            .lean();

        const offerStart = parseTimeToMinutes(offer.preferredTime);
        const offerDuration =
            typeof (offer as any).durationMinutes === "number" &&
            (offer as any).durationMinutes > 0
                ? (offer as any).durationMinutes
                : 60;
        const offerEnd = offerStart !== null ? offerStart + offerDuration : null;
        const busySet = new Set<string>();
        const workloadMap = new Map<string, number>();
        for (const b of activeDateBookings as any[]) {
            const pid = String(b.providerId);
            workloadMap.set(pid, (workloadMap.get(pid) || 0) + 1);
            if (!offer.preferredTime || b.scheduledTime === offer.preferredTime) {
                busySet.add(pid);
                continue;
            }
            const bookingStart = parseTimeToMinutes(b.scheduledTime) ?? 9 * 60;
            const bookingEnd = bookingStart + 60;
            if (offerStart !== null && offerEnd !== null && offerStart < bookingEnd && bookingStart < offerEnd) {
                busySet.add(pid);
            }
        }

        const mapped: EligibleProviderCandidate[] = providers.map((p: any) => {
            const pp = p.providerProfile || {};
            const catMatch =
                (pp.mainCategory || "").toLowerCase() === (offer.category || "").toLowerCase() ||
                (pp.additionalCategories || []).some(
                    (c: string) => c.toLowerCase() === (offer.category || "").toLowerCase()
                );

            let distanceKm: number | null = null;
            if (typeof p.geoDistanceMeters === "number" && Number.isFinite(p.geoDistanceMeters)) {
                distanceKm = Math.round((p.geoDistanceMeters / 1000) * 10) / 10;
            } else {
                const provCoords = pp.coordinates?.coordinates;
                if (
                    coordsValid &&
                    Array.isArray(provCoords) &&
                    provCoords.length === 2 &&
                    hasValidCoordinates(provCoords[1], provCoords[0])
                ) {
                    distanceKm = haversineKm(
                        offerCoords.latitude,
                        offerCoords.longitude,
                        provCoords[1],
                        provCoords[0]
                    );
                }
            }

            const withinHours =
                isWithinWorkingHours(pp.workingStart, pp.workingEnd, offer.preferredTime) &&
                isProviderScheduledForDate(pp, offer.requestedDate);
            const travelRadiusKm =
                typeof pp.travelRadiusKm === "number" ? pp.travelRadiusKm : null;
            const withinCoverageRadius =
                !coordsValid ||
                distanceKm === null ||
                travelRadiusKm === null ||
                distanceKm <= travelRadiusKm;
            const eligibleSkills =
                Array.isArray(pp.skillCapabilities) && pp.skillCapabilities.length > 0
                    ? pp.skillCapabilities
                          .filter((c: any) => c?.verificationStatus === "VERIFIED")
                          .map((c: any) => String(c.skill || ""))
                          .filter(Boolean)
                    : pp.skills || [];
            const skillScore = computeSkillScore(eligibleSkills, offer);
            const pid = String(p._id);
            const isAvailable =
                pp.isAvailable !== false && pp.availability !== "unavailable";
            const provCoords = pp.coordinates?.coordinates;
            const provCoordsValid =
                Array.isArray(provCoords) &&
                provCoords.length === 2 &&
                hasValidCoordinates(provCoords[1], provCoords[0]);
            const hasConflict = busySet.has(pid);

            let eligibilityReason = "Eligible for dispatch";
            if (!catMatch) eligibilityReason = "Category mismatch";
            else if (hasConflict) eligibilityReason = "Schedule conflict at requested time";
            else if (!isAvailable) eligibilityReason = "Provider is currently offline/unavailable";
            else if (!withinHours) eligibilityReason = "Outside configured working hours or off-day";
            else if (!withinCoverageRadius)
                eligibilityReason = "Outside provider coverage radius";

            return {
                id: pid,
                name: resolveProviderDisplayName(p),
                mobile: p.mobile,
                category: pp.mainCategory || "General",
                skills: pp.skills || [],
                area: pp.serviceArea || p.location?.city || "Local Zone",
                yearsExperience: pp.yearsExperience || 0,
                averageRating: pp.averageRating || 5.0,
                completedJobsCount: pp.completedJobsCount || 0,
                isAvailable,
                availabilityStatus: pp.availability || (isAvailable ? "available" : "unavailable"),
                hasConflict,
                withinWorkingHours: withinHours,
                categoryMatch: catMatch,
                skillScore,
                skillsMatch: skillScore > 0,
                distanceKm,
                travelRadiusKm,
                roundBand: resolveRoundBand(distanceKm, settings),
                activeWorkloadCount: workloadMap.get(pid) || 0,
                withinCoverageRadius,
                eligibilityReason,
                ...(options?.includeAdminMapCoordinates
                    ? {
                          latitude: provCoordsValid ? Number(provCoords[1]) : null,
                          longitude: provCoordsValid ? Number(provCoords[0]) : null,
                      }
                    : {}),
            };
        });

        const roundCounts: RoundCounts = { round1: 0, round2: 0, round3: 0 };
        for (const c of mapped) {
            if (!c.withinCoverageRadius || c.distanceKm === null) continue;
            if (c.roundBand === 1) roundCounts.round1 += 1;
            else if (c.roundBand === 2) roundCounts.round2 += 1;
            else if (c.roundBand === 3) roundCounts.round3 += 1;
        }

        const candidates = mapped
            .filter((c) => {
                if (options?.requireValidCoordinates && c.distanceKm === null) {
                    return false;
                }
                if (coordsValid && !c.withinCoverageRadius) {
                    return false;
                }
                if (effectiveMinKm > 0 && coordsValid) {
                    if (c.distanceKm === null || c.distanceKm <= effectiveMinKm) {
                        return false;
                    }
                }
                if (effectiveMaxKm !== undefined && coordsValid) {
                    if (c.distanceKm === null || c.distanceKm > effectiveMaxKm) {
                        return false;
                    }
                }
                return true;
            })
            .sort((a, b) => {
                if (a.categoryMatch !== b.categoryMatch) return a.categoryMatch ? -1 : 1;
                if (a.hasConflict !== b.hasConflict) return a.hasConflict ? 1 : -1;
                if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
                if (a.withinWorkingHours !== b.withinWorkingHours)
                    return a.withinWorkingHours ? -1 : 1;
                if (a.skillScore !== b.skillScore) return b.skillScore - a.skillScore;
                if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
                    return a.distanceKm - b.distanceKm;
                }
                if (a.distanceKm !== null && b.distanceKm === null) return -1;
                if (a.distanceKm === null && b.distanceKm !== null) return 1;
                if (a.activeWorkloadCount !== b.activeWorkloadCount) {
                    return a.activeWorkloadCount - b.activeWorkloadCount;
                }
                if (a.averageRating !== b.averageRating) return b.averageRating - a.averageRating;
                return b.completedJobsCount - a.completedJobsCount;
            });

        return { missingCoordinates: !coordsValid, roundCounts, candidates };
    }

    async dispatchNextBatch(params: {
        offerId: string;
        actor: { id?: string; role: "admin" | "system"; name: string; email?: string };
        requestedRound?: number;
        allowActiveOverwrite?: boolean;
        ip?: string;
    }) {
        const now = new Date();
        const lockUntil = new Date(now.getTime() + 30_000);
        const offer: any = await ServiceOfferModel.findOneAndUpdate(
            {
                offerId: params.offerId,
                $or: [
                    { matchingLockUntil: { $exists: false } },
                    { matchingLockUntil: null },
                    { matchingLockUntil: { $lte: now } },
                ],
            },
            { $set: { matchingLockUntil: lockUntil } },
            { new: true }
        );
        if (!offer) {
            const exists = await ServiceOfferModel.findOne({ offerId: params.offerId })
                .select("_id")
                .lean();
            if (!exists) {
                throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
            }
            throw new ApiError(
                409,
                "MATCHING_IN_PROGRESS",
                `Another matching operation is currently in progress for ${params.offerId}.`
            );
        }

        try {
            const currentStatus = offer.dispatchStatus || "PENDING_REVIEW";
            if (
                [
                    "REJECTED",
                    "CANCELLED",
                    "PROVIDER_ACCEPTED",
                    "ASSIGNED",
                    "IN_PROGRESS",
                    "COMPLETED",
                    "CUSTOMER_CONFIRMED",
                ].includes(currentStatus)
            ) {
                throw new ApiError(
                    409,
                    "MATCHING_NOT_ALLOWED",
                    `Cannot run provider matching in ${currentStatus} state.`
                );
            }
            if (offer.reviewStatus === "REJECTED" || currentStatus === "PENDING_REVIEW") {
                throw new ApiError(
                    409,
                    "APPROVAL_REQUIRED",
                    "Approve the service request before starting provider matching."
                );
            }

            if (
                !params.allowActiveOverwrite &&
                currentStatus === "OFFER_SENT" &&
                offer.status === "PENDING" &&
                !offer.matchingMeta?.isPaused &&
                offer.expiresAt > now
            ) {
                throw new ApiError(
                    409,
                    "DISPATCH_ALREADY_ACTIVE",
                    `Dispatch is already active for ${offer.offerId} until ${offer.expiresAt.toISOString()}.`
                );
            }

            const settings = await this.getMatchingSettings();
            const rounds = [
                { round: 1, minKm: 0, maxKm: settings.round1Km },
                { round: 2, minKm: settings.round1Km, maxKm: settings.round2Km },
                { round: 3, minKm: settings.round2Km, maxKm: settings.round3Km },
            ];

            // Validate coordinates first — never fabricate distances
            if (!extractOfferCoordinates(offer)) {
                const reason =
                    "Valid GPS coordinates are missing for this service request. Please update location or assign a provider manually.";
                offer.dispatchStatus = "NEEDS_CLARIFICATION";
                offer.reviewStatus = "NEEDS_CLARIFICATION";
                offer.clarificationNote = reason;
                offer.matchingLockUntil = undefined;
                offer.matchingMeta = {
                    ...(offer.matchingMeta || {}),
                    noMatchReason: reason,
                };
                offer.history = offer.history || [];
                offer.history.push({
                    previousState: currentStatus,
                    nextState: "NEEDS_CLARIFICATION",
                    actorId: params.actor.id ? new Types.ObjectId(params.actor.id) : undefined,
                    actorRole: params.actor.role,
                    actorName: params.actor.name,
                    reason,
                    timestamp: now,
                });
                await offer.save();
                await notifyCustomerOnRequestUpdate({
                    customerId: offer.customerId,
                    offerId: offer.offerId,
                    title: `Location Verification Needed (${offer.offerId})`,
                    message: reason,
                    eventKey: "missing_coordinates",
                });
                return offer.toObject();
            }

            const startRound = Math.min(
                3,
                Math.max(1, params.requestedRound || (offer.matchingMeta?.currentRound ?? 1))
            );
            const alreadyNotified = new Set(
                (offer.dispatchOffers || []).map((d: any) => String(d.providerId))
            );

            let chosenRound = startRound;
            let chosenBand = rounds[startRound - 1];
            let selected: EligibleProviderCandidate[] = [];
            let totalEvaluated = 0;

            for (let r = startRound; r <= 3; r++) {
                const band = rounds[r - 1];
                const { candidates } = await this.discoverEligibleProviders(offer, {
                    availableOnly: true,
                    minRadiusKm: band.minKm,
                    maxRadiusKm: band.maxKm,
                    requireValidCoordinates: true,
                });
                totalEvaluated += candidates.length;

                const seenInBatch = new Set<string>();
                const eligible = candidates.filter((c) => {
                    if (!c.categoryMatch || c.hasConflict || !c.withinWorkingHours) return false;
                    if (alreadyNotified.has(c.id) || seenInBatch.has(c.id)) return false;
                    seenInBatch.add(c.id);
                    return true;
                });

                if (eligible.length > 0) {
                    chosenRound = r;
                    chosenBand = band;
                    selected = eligible.slice(0, settings.batchSize);
                    break;
                }
            }

            if (selected.length === 0) {
                const reason = `No eligible KYC-verified ${offer.category} providers available across Rounds ${startRound}–3 (up to ${settings.round3Km} km).`;
                offer.status = "NO_MATCH";
                offer.dispatchStatus = "NO_MATCH";
                offer.matchingLockUntil = undefined;
                offer.matchingMeta = {
                    ...(offer.matchingMeta || {}),
                    dispatchId:
                        offer.matchingMeta?.dispatchId ||
                        `DSP-${offer.offerId.replace(/^REQ-/, "")}`,
                    candidatesEvaluated: totalEvaluated,
                    radiusTierKm: settings.round3Km,
                    currentRound: 3,
                    isPaused: false,
                    noMatchReason: reason,
                };
                offer.history = offer.history || [];
                offer.history.push({
                    previousState: currentStatus,
                    nextState: "NO_MATCH",
                    actorId: params.actor.id ? new Types.ObjectId(params.actor.id) : undefined,
                    actorRole: params.actor.role,
                    actorName: params.actor.name,
                    reason,
                    timestamp: now,
                });
                await offer.save();

                await notifyAdminsOnNoMatch(offer, reason);
                if (params.actor.role === "admin" && params.actor.id && params.actor.email) {
                    await recordAuditLog({
                        admin: {
                            id: params.actor.id,
                            fullName: params.actor.name,
                            email: params.actor.email,
                        },
                        action: "SERVICE_REQUEST_NO_MATCH",
                        module: "Provider Matching",
                        recordId: offer.offerId,
                        reason,
                        ip: params.ip || "127.0.0.1",
                    });
                }
                return offer.toObject();
            }

            const nextBatch = (offer.matchingMeta?.batchNumber || 0) + 1;
            const dispatchId =
                offer.matchingMeta?.dispatchId || `DSP-${offer.offerId.replace(/^REQ-/, "")}`;
            const expiresAt = new Date(now.getTime() + settings.responseTimeoutSeconds * 1000);

            offer.dispatchOffers = offer.dispatchOffers || [];
            for (const prov of selected) {
                offer.dispatchOffers.push({
                    providerId: new Types.ObjectId(prov.id),
                    providerName: prov.name,
                    distanceKm: prov.distanceKm ?? undefined,
                    roundBand: chosenRound,
                    batchNumber: nextBatch,
                    sentAt: now,
                    expiresAt,
                    status: "PENDING",
                });

                await ProviderNotificationModel.create({
                    recipientId: new Types.ObjectId(prov.id),
                    type: "OFFER",
                    title: `New Service Offer (${offer.offerId})`,
                    message: `${offer.serviceName} in ${offer.address}${
                        prov.distanceKm !== null ? ` (~${prov.distanceKm} km away)` : ""
                    } on ${offer.requestedDate} (${offer.preferredTime}).`,
                    link: "/provider/requests",
                }).catch(() => {});
            }

            if (selected[0]) {
                offer.providerId = new Types.ObjectId(selected[0].id);
                if (selected[0].distanceKm !== null) {
                    offer.distanceKm = selected[0].distanceKm;
                }
            }

            offer.status = "PENDING";
            offer.dispatchStatus = "OFFER_SENT";
            offer.expiresAt = expiresAt;
            offer.matchingLockUntil = undefined;
            offer.matchingMeta = {
                ...(offer.matchingMeta || {}),
                dispatchId,
                candidatesEvaluated: totalEvaluated,
                radiusTierKm: chosenBand.maxKm,
                currentRound: chosenRound,
                batchNumber: nextBatch,
                isPaused: false,
                noMatchReason: undefined,
                providerAssignedName: undefined,
            };
            offer.history = offer.history || [];
            offer.history.push({
                previousState: currentStatus,
                nextState: "OFFER_SENT",
                actorId: params.actor.id ? new Types.ObjectId(params.actor.id) : undefined,
                actorRole: params.actor.role,
                actorName: params.actor.name,
                reason: `Round ${chosenRound} (${chosenBand.minKm}–${chosenBand.maxKm} km), Batch #${nextBatch}: sent offers to ${selected.length} verified provider(s).`,
                timestamp: now,
            });
            await offer.save();

            if (params.actor.role === "admin" && params.actor.id && params.actor.email) {
                await recordAuditLog({
                    admin: {
                        id: params.actor.id,
                        fullName: params.actor.name,
                        email: params.actor.email,
                    },
                    action: "START_PROVIDER_MATCHING",
                    module: "Provider Matching",
                    recordId: offer.offerId,
                    reason: `Round ${chosenRound} Batch #${nextBatch} sent to ${selected.length} provider(s) within ${chosenBand.maxKm} km`,
                    ip: params.ip || "127.0.0.1",
                });
            }

            return offer.toObject();
        } finally {
            if (offer?.matchingLockUntil) {
                await ServiceOfferModel.updateOne(
                    { _id: offer._id, matchingLockUntil: lockUntil },
                    { $set: { matchingLockUntil: null } }
                ).catch(() => undefined);
            }
        }
    }

    async pauseDispatch(
        offerId: string,
        admin: { id: string; fullName: string; email: string },
        reason = "Paused by Admin",
        ip = "127.0.0.1"
    ) {
        const offer: any = await ServiceOfferModel.findOne({ offerId });
        if (!offer) {
            throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
        }
        const prev = offer.dispatchStatus || "PENDING_REVIEW";
        if (["COMPLETED", "CUSTOMER_CONFIRMED", "CANCELLED", "REJECTED"].includes(prev)) {
            throw new ApiError(409, "CANNOT_PAUSE", `Cannot pause dispatch in ${prev} state.`);
        }

        const now = new Date();
        if (Array.isArray(offer.dispatchOffers)) {
            offer.dispatchOffers = offer.dispatchOffers.map((d: any) => ({
                ...d,
                status: d.status === "PENDING" ? "CLOSED" : d.status,
            }));
        }
        offer.status = "PENDING";
        offer.dispatchStatus = "APPROVED";
        offer.matchingLockUntil = undefined;
        offer.matchingMeta = {
            ...(offer.matchingMeta || {}),
            isPaused: true,
            pausedAt: now,
            pausedReason: reason,
        };
        offer.history = offer.history || [];
        offer.history.push({
            previousState: prev,
            nextState: "APPROVED",
            actorId: new Types.ObjectId(admin.id),
            actorRole: "admin",
            actorName: admin.fullName,
            reason: `Dispatch paused: ${reason}`,
            timestamp: now,
        });
        await offer.save();

        await recordAuditLog({
            admin,
            action: "PAUSE_DISPATCH",
            module: "Provider Matching",
            recordId: offer.offerId,
            reason,
            ip,
        });

        return offer.toObject();
    }

    async scanProximity() {
        const settings = await this.getMatchingSettings();
        const matchableRequests: any[] = await ServiceOfferModel.find({
            reviewStatus: "APPROVED",
            dispatchStatus: { $in: ["APPROVED", "NO_MATCH", "EXPIRED"] },
            bookingId: { $in: [null, ""] },
        } as Record<string, any>)
            .sort({ updatedAt: -1 })
            .limit(20)
            .lean();

        const previews = [];
        for (const req of matchableRequests) {
            const { missingCoordinates, candidates } = await this.discoverEligibleProviders(req, {
                availableOnly: true,
                maxRadiusKm: settings.round3Km,
                requireValidCoordinates: true,
            });
            const eligible = candidates.filter(
                (c) => c.categoryMatch && !c.hasConflict && c.withinWorkingHours
            );
            const roundCounts = {
                round1: eligible.filter((c) => c.roundBand === 1).length,
                round2: eligible.filter((c) => c.roundBand === 2).length,
                round3: eligible.filter((c) => c.roundBand === 3).length,
            };
            const reqCoords = extractOfferCoordinates(req);
            previews.push({
                offerId: req.offerId,
                serviceName: req.serviceName,
                category: req.category,
                customerName: req.customerName,
                address: req.address,
                requestedDate: req.requestedDate,
                preferredTime: req.preferredTime,
                dispatchStatus: req.dispatchStatus,
                latitude: reqCoords?.latitude ?? null,
                longitude: reqCoords?.longitude ?? null,
                missingCoordinates,
                eligibleCount: eligible.length,
                roundCounts,
                topCandidates: eligible.slice(0, 5),
            });
        }

        return {
            scannedAt: new Date().toISOString(),
            matchableCount: previews.length,
            requests: previews,
        };
    }

    async getOverview() {
        const [settings, healthDoc, offers, pendingMatchingJobs, activeDispatches, noMatchCount] =
            await Promise.all([
                this.getMatchingSettings(),
                getOrCreateMatchingEngineHealth(),
                ServiceOfferModel.find({
                    dispatchStatus: {
                        $in: [
                            "APPROVED",
                            "MATCHING",
                            "OFFER_SENT",
                            "PROVIDER_ACCEPTED",
                            "ASSIGNED",
                            "NO_MATCH",
                            "EXPIRED",
                        ],
                    },
                })
                    .sort({ updatedAt: -1 })
                    .limit(24)
                    .lean(),
                ServiceOfferModel.countDocuments({
                    reviewStatus: "APPROVED",
                    dispatchStatus: { $in: ["APPROVED", "MATCHING"] },
                }),
                ServiceOfferModel.countDocuments({
                    dispatchStatus: "OFFER_SENT",
                    status: "PENDING",
                }),
                ServiceOfferModel.countDocuments({
                    dispatchStatus: "NO_MATCH",
                }),
            ]);

        const nowMs = Date.now();
        const feeds = offers.map((offer: any) => {
            const dispatchOffers = Array.isArray(offer.dispatchOffers) ? offer.dispatchOffers : [];
            const activeBatch = dispatchOffers.filter((d: any) => d.status === "PENDING");
            const accepted = dispatchOffers.find((d: any) => d.status === "ACCEPTED");
            const expiresAtMs = offer.expiresAt ? new Date(offer.expiresAt).getTime() : 0;
            const remainingSeconds =
                offer.dispatchStatus === "OFFER_SENT" && expiresAtMs > nowMs
                    ? Math.max(0, Math.floor((expiresAtMs - nowMs) / 1000))
                    : 0;

            const reqCoords = extractOfferCoordinates(offer);
            return {
                dispatchId:
                    offer.matchingMeta?.dispatchId ||
                    `DSP-${String(offer.offerId || "").replace(/^REQ-/, "")}`,
                offerId: offer.offerId,
                serviceName: offer.serviceName,
                category: offer.category,
                customerName: offer.customerName,
                address: offer.address,
                latitude: reqCoords?.latitude ?? null,
                longitude: reqCoords?.longitude ?? null,
                missingCoordinates: !reqCoords,
                requestedDate: offer.requestedDate,
                preferredTime: offer.preferredTime,
                dispatchStatus: offer.dispatchStatus || "PENDING_REVIEW",
                currentRound: offer.matchingMeta?.currentRound ?? 1,
                radiusTierKm: offer.matchingMeta?.radiusTierKm ?? settings.round1Km,
                batchNumber: offer.matchingMeta?.batchNumber ?? (dispatchOffers.length > 0 ? 1 : 0),
                isPaused: Boolean(offer.matchingMeta?.isPaused),
                expiresAt: offer.expiresAt ? new Date(offer.expiresAt).toISOString() : null,
                remainingSeconds,
                acceptedProvider:
                    accepted?.providerName || offer.matchingMeta?.providerAssignedName || null,
                noMatchReason: offer.matchingMeta?.noMatchReason || null,
                bookingId: offer.bookingId || null,
                providersNotified: dispatchOffers.map((d: any) => ({
                    providerId: String(d.providerId),
                    providerName: d.providerName,
                    distanceKm: d.distanceKm ?? null,
                    roundBand: d.roundBand ?? 1,
                    batchNumber: d.batchNumber ?? 1,
                    status: d.status,
                    sentAt: d.sentAt,
                    expiresAt: d.expiresAt,
                    respondedAt: d.respondedAt,
                    declineReason: d.declineReason,
                })),
                activePendingCount: activeBatch.length,
                history: (offer.history || []).slice(-10),
            };
        });

        return {
            settings,
            engineHealth: {
                isRunning: healthDoc.isRunning,
                status: healthDoc.status,
                workerId: healthDoc.workerId,
                pendingMatchingJobs,
                activeDispatches,
                noMatchCount,
                failedJobs: healthDoc.failedJobsCount,
                lastSuccessfulRunAt: healthDoc.lastSuccessfulRunAt
                    ? healthDoc.lastSuccessfulRunAt.toISOString()
                    : null,
                lastHeartbeatAt: healthDoc.lastHeartbeatAt
                    ? healthDoc.lastHeartbeatAt.toISOString()
                    : null,
                lastError: healthDoc.lastError || null,
                totalCycles: healthDoc.totalCycles,
                totalExpiredProcessed: healthDoc.totalExpiredProcessed,
                totalEscalations: healthDoc.totalEscalations,
            },
            feeds,
        };
    }

    /**
     * Durable background worker cycle: atomically claims expired OFFER_SENT dispatches
     * and either escalates to next batch/round or marks EXPIRED / NO_MATCH.
     */
    async processMatchingEngineCycle(): Promise<{
        processed: number;
        escalated: number;
        failed: number;
    }> {
        const now = new Date();
        const lockUntil = new Date(now.getTime() + 30_000);
        const settings = await this.getMatchingSettings();

        let processed = 0;
        let escalated = 0;
        let failed = 0;

        for (let i = 0; i < 20; i++) {
            const claimed: any = await ServiceOfferModel.findOneAndUpdate(
                {
                    dispatchStatus: "OFFER_SENT",
                    status: "PENDING",
                    "matchingMeta.isPaused": { $ne: true },
                    expiresAt: { $lte: now },
                    $or: [
                        { matchingLockUntil: { $exists: false } },
                        { matchingLockUntil: null },
                        { matchingLockUntil: { $lte: now } },
                    ],
                },
                {
                    $set: { matchingLockUntil: lockUntil },
                },
                { returnDocument: "after" }
            );

            if (!claimed) break;
            processed += 1;

            try {
                if (Array.isArray(claimed.dispatchOffers)) {
                    claimed.dispatchOffers = claimed.dispatchOffers.map((d: any) =>
                        d.status === "PENDING" && new Date(d.expiresAt) <= now
                            ? { ...d, status: "EXPIRED", respondedAt: now }
                            : d
                    );
                }
                claimed.history = claimed.history || [];
                claimed.history.push({
                    previousState: "OFFER_SENT",
                    nextState: settings.autoReassign ? "MATCHING" : "EXPIRED",
                    actorRole: "system",
                    actorName: "NEXORA Matching Engine",
                    reason: `Batch #${claimed.matchingMeta?.batchNumber || 1} timed out after ${settings.responseTimeoutSeconds}s.`,
                    timestamp: now,
                });

                if (settings.autoReassign) {
                    claimed.dispatchStatus = "MATCHING";
                    claimed.matchingLockUntil = undefined;
                    await claimed.save();
                    await this.dispatchNextBatch({
                        offerId: claimed.offerId,
                        actor: { role: "system", name: "NEXORA Matching Engine" },
                        requestedRound: claimed.matchingMeta?.currentRound ?? 1,
                        allowActiveOverwrite: true,
                    });
                    escalated += 1;
                } else {
                    claimed.status = "EXPIRED";
                    claimed.dispatchStatus = "EXPIRED";
                    claimed.matchingLockUntil = undefined;
                    await claimed.save();
                    await notifyAdminsOnNoMatch(
                        claimed,
                        "Offer batch expired and auto-reassign is disabled."
                    );
                }
            } catch (err: any) {
                failed += 1;
                const retryCount = (claimed.matchingMeta?.matchingRetryCount || 0) + 1;
                const updateDoc: Record<string, unknown> = {
                    matchingLockUntil: null,
                    "matchingMeta.matchingRetryCount": retryCount,
                    "matchingMeta.lastMatchingError": err?.message || "Worker processing error",
                };
                if (retryCount >= 3) {
                    updateDoc.status = "NO_MATCH";
                    updateDoc.dispatchStatus = "NO_MATCH";
                    updateDoc["matchingMeta.noMatchReason"] =
                        `Matching failed after ${retryCount} retries: ${err?.message || "Unknown error"}`;
                }
                await ServiceOfferModel.updateOne({ _id: claimed._id }, { $set: updateDoc });
            }
        }

        await MatchingEngineHealthModel.findOneAndUpdate(
            { key: "primary" },
            {
                $set: {
                    isRunning: true,
                    status: failed > 0 ? "DEGRADED" : "HEALTHY",
                    workerId: `pid-${process.pid}`,
                    lastHeartbeatAt: now,
                    ...(failed === 0 ? { lastSuccessfulRunAt: now } : {}),
                },
                $inc: {
                    totalCycles: 1,
                    totalExpiredProcessed: processed,
                    totalEscalations: escalated,
                    failedJobsCount: failed,
                },
            },
            { upsert: true }
        );

        return { processed, escalated, failed };
    }
}

export const matchingService = new MatchingService();
