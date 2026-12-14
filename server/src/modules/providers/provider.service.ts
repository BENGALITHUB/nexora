import mongoose from "mongoose";
import { env } from "../../config/environment.js";
import { ApiError } from "../../utils/apiError.js";
import { UserModel, resolveProviderDisplayName, type UserDocument } from "../users/user.model.js";
import { ServiceCategoryModel } from "../categories/category.model.js";
import { categoryService } from "../categories/category.service.js";
import { INITIAL_SERVICE_CATALOGUE } from "../categories/category.seed.js";
import { recordAuditLog } from "../admin/adminAuditLog.model.js";
import {
    ServiceOfferModel,
    BookingModel,
    ProviderNotificationModel,
    SupportTicketModel,
} from "./provider.model.js";
import { CustomerReviewModel } from "../customers/customer.model.js";
import { createCustomerNotification } from "../customers/notificationDispatcher.js";
import {
    emitChatEnded,
    emitProviderScheduleUpdated,
} from "../../socket/chatEmitter.js";
import { archiveBookingChatProof } from "../chat/chatProof.service.js";
import { CLOUDINARY_FOLDERS } from "../../utils/cloudinary.js";
import { validateMagicBytes, cleanupTempFile } from "../../middleware/upload.js";
import { uploadAndPersistMedia } from "../media/media.service.js";
import {
    PLATFORM_COMMISSION_PERCENT,
    type BookingStatus,
} from "./provider.constants.js";
import {
    START_JOB_OTP_MAX_ATTEMPTS,
    START_JOB_OTP_MAX_GENERATIONS,
    START_JOB_OTP_RESEND_COOLDOWN_MS,
    buildStartJobOtpRecord,
    hashStartJobOtp,
    safeCompareStartJobOtpHash,
    sanitizeBookingForNonCustomer,
} from "./startJobOtp.service.js";
import { getPlatformPreferences } from "../admin/platformPreferences.model.js";
import { matchingService } from "../matching/matching.service.js";
import { supportTicketService } from "../support/supportTicket.service.js";
import {
    sendKycStatusEmail,
    sendAccountActivation,
    type KycStatusType,
} from "../../services/email/email.service.js";
import {
    generateSecureTemporaryPassword,
    hashPassword,
} from "../../utils/passwords.js";
import { OngoingEngagementModel } from "../ongoingEnquiries/ongoingEngagement.model.js";
import { acquireProviderScheduleLock } from "../ongoingEnquiries/providerScheduleGuard.model.js";
import {
    canQueryModel,
    checkOneTimeSlotConflicts,
    doesCommitmentOccurOnDate,
    findFirstOverlappingOccurrenceDate,
    getEngagementOccurrenceForDate,
    intervalsOverlap,
    parseTimeWindow,
    resolveOneTimeServiceDurationMinutes,
} from "../ongoingEnquiries/recurringSchedule.service.js";

export interface ProviderSkillCapabilityDto {
    skill: string;
    category: string;
    categoryId?: string;
    verificationStatus: "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
    updatedAt?: string;
}

export function normalizeProviderSkillCapabilities(
    user: any
): ProviderSkillCapabilityDto[] {
    const profile = user?.providerProfile || {};
    const defaultStatus: "VERIFIED" | "PENDING_VERIFICATION" =
        user?.approvalStatus === "approved" && profile?.kycStatus === "verified"
            ? "VERIFIED"
            : "PENDING_VERIFICATION";

    if (Array.isArray(profile.skillCapabilities) && profile.skillCapabilities.length > 0) {
        const seen = new Set<string>();
        const result: ProviderSkillCapabilityDto[] = [];
        for (const item of profile.skillCapabilities) {
            const skillName = String(item?.skill || "").trim();
            if (!skillName) continue;
            const key = skillName.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            const rawStatus = String(item?.verificationStatus || "");
            const verificationStatus: ProviderSkillCapabilityDto["verificationStatus"] =
                rawStatus === "VERIFIED" ||
                rawStatus === "REJECTED" ||
                rawStatus === "PENDING_VERIFICATION"
                    ? rawStatus
                    : defaultStatus;
            result.push({
                skill: skillName,
                category: String(item?.category || profile.mainCategory || "").trim(),
                categoryId: item?.categoryId ? String(item.categoryId).trim() : undefined,
                verificationStatus,
                updatedAt: item?.updatedAt
                    ? new Date(item.updatedAt).toISOString()
                    : undefined,
            });
        }
        return result;
    }

    const legacySkills = Array.isArray(profile.skills) ? profile.skills : [];
    const seen = new Set<string>();
    const result: ProviderSkillCapabilityDto[] = [];
    for (const raw of legacySkills) {
        const skillName = String(raw || "").trim();
        if (!skillName) continue;
        const key = skillName.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({
            skill: skillName,
            category: String(profile.mainCategory || "").trim(),
            verificationStatus: defaultStatus,
        });
    }
    return result;
}

export class ProviderService {
    /**
     * Get provider's profile, availability, KYC, and live operational stats
     */
    async getProfile(userId: string) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        if (ServiceOfferModel.db.readyState === 1) {
            await this.expireStaleOffersForProvider(userId).catch(() => undefined);
        }

        const profile = (user.providerProfile || {}) as any;
        const loc = (user.location || {}) as any;

        let todayBookingsCount = profile.todayBookingsCount ?? 0;
        let completedJobsCount = profile.completedJobsCount ?? 0;
        let totalEarnings = profile.totalEarnings ?? 0;
        let pendingSettlements = profile.pendingSettlements ?? 0;
        let averageRating = profile.averageRating ?? 0;
        let reviewsCount = 0;

        if (UserModel.db.readyState === 1) {
            const todayIso = new Date().toISOString().slice(0, 10);
            const completedStatuses = new Set([
                "SERVICE_COMPLETED",
                "CUSTOMER_CONFIRMED",
                "PAYMENT_COMPLETED",
                "RATING_COMPLETED",
            ]);

            const [bookings, reviewStats] = await Promise.all([
                BookingModel.find({ providerId: user._id })
                    .select("status scheduledDate amount providerNet paymentStatus")
                    .lean()
                    .catch(() => null),
                CustomerReviewModel.aggregate<{ avgRating: number; count: number }>([
                    {
                        $match: {
                            moderationStatus: {
                                $in: ["PUBLISHED", "HIDDEN", "FLAGGED", "REVISION_REQUIRED", null],
                            },
                            $or: [
                                { revieweeId: user._id, revieweeRole: "provider" },
                                { providerId: user._id, reviewerRole: { $exists: false } },
                            ],
                        },
                    },
                    {
                        $group: {
                            _id: "$providerId",
                            avgRating: { $avg: "$rating" },
                            count: { $sum: 1 },
                        },
                    },
                ]).catch(() => null),
            ]);

            if (Array.isArray(bookings)) {
                todayBookingsCount = bookings.filter(
                    (b) => b.scheduledDate === todayIso && b.status !== "CANCELLED"
                ).length;
                const completedBookings = bookings.filter((b) =>
                    completedStatuses.has(String(b.status || ""))
                );
                completedJobsCount = completedBookings.length;
                totalEarnings = completedBookings.reduce(
                    (sum, b) => sum + Number(b.providerNet ?? b.amount ?? 0),
                    0
                );
                pendingSettlements = completedBookings
                    .filter((b) => b.paymentStatus !== "PAID")
                    .reduce((sum, b) => sum + Number(b.providerNet ?? b.amount ?? 0), 0);
            }

            if (Array.isArray(reviewStats) && reviewStats.length > 0) {
                reviewsCount = reviewStats[0].count || 0;
                averageRating = reviewsCount > 0 ? Number(reviewStats[0].avgRating.toFixed(2)) : 0;
            } else {
                averageRating = 0;
            }
        }

        return {
            id: user.id as string,
            email: user.email,
            fullName: resolveProviderDisplayName(user),
            organizationName: profile.organizationName || undefined,
            authorizedContactPerson: profile.authorizedContactPerson || undefined,
            needsOrganizationProfile: !String(profile.organizationName || "").trim(),
            mobile: user.mobile,
            role: user.role,
            status: user.status,
            createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : undefined,
            emailVerified: user.emailVerified,
            phoneVerified: user.phoneVerified,
            bio: profile.bio || "",
            location: {
                address: loc.address || "",
                city: loc.city || "",
                district: loc.district || "",
                state: loc.state || "",
                pinCode: loc.pinCode || "",
            },
            profilePhoto: user.profilePhoto?.secureUrl || "",
            providerProfile: {
                organizationName: profile.organizationName || undefined,
                authorizedContactPerson: profile.authorizedContactPerson || undefined,
                serviceCategoryIds: Array.isArray(profile.serviceCategoryIds)
                    ? profile.serviceCategoryIds
                    : [],
                mainCategory: profile.mainCategory || "",
                additionalCategories: Array.isArray(profile.additionalCategories)
                    ? profile.additionalCategories
                    : [],
                skills: Array.isArray(profile.skills) ? profile.skills : [],
                skillCapabilities: normalizeProviderSkillCapabilities(user),
                capabilitiesUpdatedAt: profile.capabilitiesUpdatedAt
                    ? new Date(profile.capabilitiesUpdatedAt).toISOString()
                    : null,
                yearsExperience: profile.yearsExperience ?? 0,
                serviceArea: profile.serviceArea || loc.city || "",
                workingStart: profile.workingStart || "09:00",
                workingEnd: profile.workingEnd || "18:00",
                breakStart: profile.breakStart || null,
                breakEnd: profile.breakEnd || null,
                serviceDays: Array.isArray(profile.serviceDays)
                    ? profile.serviceDays
                    : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
                weeklySchedule: normalizeWeeklySchedule(profile),
                temporaryUnavailablePeriods: normalizeTemporaryUnavailablePeriods(profile),
                expectedCharges: profile.expectedCharges ?? 0,
                availability: profile.availability || "available",
                availabilityStatus: profile.availability || "available",
                isAvailable: profile.isAvailable !== false,
                emergencyJobsEnabled: Boolean(profile.emergencyJobsEnabled),
                acceptingOngoingEnquiries: Boolean(profile.acceptingOngoingEnquiries),
                temporaryOffDate: profile.temporaryOffDate || null,
                travelRadiusKm: profile.travelRadiusKm ?? 15,
                workingAddress: profile.workingAddress || null,
                workingPlaceId: profile.workingPlaceId || null,
                workingLocationUpdatedAt: profile.workingLocationUpdatedAt || null,
                latitude:
                    Array.isArray(profile.coordinates?.coordinates) &&
                    profile.coordinates.coordinates.length === 2
                        ? Number(profile.coordinates.coordinates[1])
                        : null,
                longitude:
                    Array.isArray(profile.coordinates?.coordinates) &&
                    profile.coordinates.coordinates.length === 2
                        ? Number(profile.coordinates.coordinates[0])
                        : null,
                kycStatus: profile.kycStatus || "not_submitted",
                kycRemarks: profile.kycRemarks || null,
                kycSubmittedAt: profile.kycSubmittedAt || user.createdAt,
                identityDocumentType: profile.identityDocumentType || "",
                bankAccountName: profile.bankAccountName || user.fullName,
                bankAccountLast4: profile.bankAccountLast4 || "",
                bankIfsc: profile.bankIfsc || "",
                bankName: profile.bankName || "",
                todayBookingsCount,
                completedJobsCount,
                averageRating,
                reviewsCount,
                totalEarnings,
                pendingSettlements,
            },
        };
    }

    /**
     * Update real-time availability & working schedule
     */
    async updateAvailability(userId: string, data: {
        isAvailable: boolean;
        availabilityStatus?: "available" | "unavailable" | "on_break";
        workingStart?: string;
        workingEnd?: string;
        breakStart?: string | null;
        breakEnd?: string | null;
        serviceDays?: string[];
        weeklySchedule?: Array<{
            day: string;
            enabled: boolean;
            startTime: string;
            endTime: string;
            breaks: Array<{ id?: string; startTime: string; endTime: string; label?: string }>;
        }>;
        temporaryUnavailablePeriods?: Array<{
            id?: string;
            date: string;
            fullDay: boolean;
            startTime?: string | null;
            endTime?: string | null;
            reason?: string;
        }>;
        emergencyJobsEnabled?: boolean;
        temporaryOffDate?: string | null;
    }) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        if (ServiceOfferModel.db.readyState === 1) {
            await this.expireStaleOffersForProvider(userId).catch(() => undefined);
        }

        const profile = (user.providerProfile = (user.providerProfile || ({} as any))) as any;

        // 1. Validate legacy single workingStart/workingEnd & breakStart/breakEnd if provided
        const effectiveStart = data.workingStart || profile.workingStart || "09:00";
        const effectiveEnd = data.workingEnd || profile.workingEnd || "18:00";
        const effStartMins = parseTimeToMinutes(effectiveStart);
        const effEndMins = parseTimeToMinutes(effectiveEnd);
        if (effStartMins === null || effEndMins === null || effEndMins <= effStartMins) {
            throw new ApiError(
                400,
                "INVALID_WORKING_HOURS",
                "Working end time must be later than start time."
            );
        }

        const effBreakStart = data.breakStart !== undefined ? data.breakStart : profile.breakStart;
        const effBreakEnd = data.breakEnd !== undefined ? data.breakEnd : profile.breakEnd;
        if (effBreakStart && effBreakEnd) {
            const bStart = parseTimeToMinutes(effBreakStart);
            const bEnd = parseTimeToMinutes(effBreakEnd);
            if (bStart === null || bEnd === null || bEnd <= bStart) {
                throw new ApiError(
                    400,
                    "INVALID_BREAK_INTERVAL",
                    "Break end time must be later than break start time."
                );
            }
            if (bStart < effStartMins || bEnd > effEndMins) {
                throw new ApiError(
                    400,
                    "BREAK_OUTSIDE_WORKING_HOURS",
                    "Break interval must fall within working hours."
                );
            }
        }

        // 2. Build & validate per-weekday schedule
        let nextWeekly = normalizeWeeklySchedule(profile);
        if (Array.isArray(data.weeklySchedule)) {
            nextWeekly = data.weeklySchedule.map((entry) => {
                const ws = parseTimeToMinutes(entry.startTime);
                const we = parseTimeToMinutes(entry.endTime);
                if (entry.enabled && (ws === null || we === null || we <= ws)) {
                    throw new ApiError(
                        400,
                        "INVALID_WORKING_HOURS",
                        `End time must be later than start time for ${entry.day}.`
                    );
                }

                const normalizedBreaks = (entry.breaks || []).map((b, idx) => {
                    const bs = parseTimeToMinutes(b.startTime);
                    const be = parseTimeToMinutes(b.endTime);
                    if (bs === null || be === null || be <= bs) {
                        throw new ApiError(
                            400,
                            "INVALID_BREAK_INTERVAL",
                            `Break end time must be later than break start time on ${entry.day}.`
                        );
                    }
                    if (entry.enabled && ws !== null && we !== null && (bs < ws || be > we)) {
                        throw new ApiError(
                            400,
                            "BREAK_OUTSIDE_WORKING_HOURS",
                            `Break ${b.startTime}–${b.endTime} on ${entry.day} must fall within working hours (${entry.startTime}–${entry.endTime}).`
                        );
                    }
                    return {
                        id: b.id || `brk-${entry.day.toLowerCase()}-${idx + 1}`,
                        startTime: b.startTime,
                        endTime: b.endTime,
                        label: b.label?.trim() || "Break",
                        _start: bs,
                        _end: be,
                    };
                });

                // Prevent overlapping breaks on the same weekday
                const sortedBreaks = [...normalizedBreaks].sort((a, b) => a._start - b._start);
                for (let i = 1; i < sortedBreaks.length; i++) {
                    if (sortedBreaks[i]._start < sortedBreaks[i - 1]._end) {
                        throw new ApiError(
                            400,
                            "OVERLAPPING_BREAKS",
                            `Break intervals on ${entry.day} cannot overlap (${sortedBreaks[i - 1].startTime}–${sortedBreaks[i - 1].endTime} and ${sortedBreaks[i].startTime}–${sortedBreaks[i].endTime}).`
                        );
                    }
                }

                return {
                    day: entry.day,
                    enabled: entry.enabled,
                    startTime: entry.startTime,
                    endTime: entry.endTime,
                    breaks: sortedBreaks.map(({ _start: _s, _end: _e, ...rest }) => rest),
                };
            });
        } else if (
            data.workingStart !== undefined ||
            data.workingEnd !== undefined ||
            data.serviceDays !== undefined ||
            data.breakStart !== undefined ||
            data.breakEnd !== undefined
        ) {
            const activeSet = new Set(
                Array.isArray(data.serviceDays)
                    ? data.serviceDays
                    : nextWeekly.filter((d) => d.enabled).map((d) => d.day)
            );
            nextWeekly = nextWeekly.map((d) => ({
                day: d.day,
                enabled: activeSet.has(d.day),
                startTime: data.workingStart || d.startTime,
                endTime: data.workingEnd || d.endTime,
                breaks:
                    data.breakStart !== undefined || data.breakEnd !== undefined
                        ? effBreakStart && effBreakEnd
                            ? [{ id: `brk-${d.day.toLowerCase()}-1`, startTime: effBreakStart, endTime: effBreakEnd, label: "Break" }]
                            : []
                        : d.breaks,
            }));
        }

        // 3. Build & validate temporary unavailable periods
        let nextExceptions = normalizeTemporaryUnavailablePeriods(profile);
        if (Array.isArray(data.temporaryUnavailablePeriods)) {
            const parsedExceptions = data.temporaryUnavailablePeriods.map((ex, idx) => {
                if (!ex.fullDay) {
                    const es = parseTimeToMinutes(ex.startTime);
                    const ee = parseTimeToMinutes(ex.endTime);
                    if (es === null || ee === null || ee <= es) {
                        throw new ApiError(
                            400,
                            "INVALID_UNAVAILABLE_INTERVAL",
                            `Temporary unavailable period on ${ex.date} must have an end time later than start time.`
                        );
                    }
                }
                return {
                    id: ex.id || `exc-${ex.date}-${idx + 1}`,
                    date: ex.date,
                    fullDay: Boolean(ex.fullDay),
                    startTime: ex.fullDay ? undefined : ex.startTime || undefined,
                    endTime: ex.fullDay ? undefined : ex.endTime || undefined,
                    reason: ex.reason?.trim() || "Temporary Unavailable",
                };
            });

            // Prevent overlapping temporary exceptions on the same date
            const byDate = new Map<string, typeof parsedExceptions>();
            for (const item of parsedExceptions) {
                const list = byDate.get(item.date) || [];
                for (const existing of list) {
                    if (item.fullDay || existing.fullDay) {
                        throw new ApiError(
                            400,
                            "OVERLAPPING_EXCEPTIONS",
                            `Overlapping unavailable periods found on ${item.date}.`
                        );
                    }
                    const s1 = parseTimeToMinutes(item.startTime)!;
                    const e1 = parseTimeToMinutes(item.endTime)!;
                    const s2 = parseTimeToMinutes(existing.startTime)!;
                    const e2 = parseTimeToMinutes(existing.endTime)!;
                    if (s1 < e2 && e1 > s2) {
                        throw new ApiError(
                            400,
                            "OVERLAPPING_EXCEPTIONS",
                            `Temporary unavailable intervals on ${item.date} cannot overlap.`
                        );
                    }
                }
                list.push(item);
                byDate.set(item.date, list);
            }
            nextExceptions = parsedExceptions;
        } else if (data.temporaryOffDate !== undefined) {
            nextExceptions = nextExceptions.filter((ex) => ex.id !== "legacy-vacation-off");
            if (data.temporaryOffDate) {
                nextExceptions.push({
                    id: "legacy-vacation-off",
                    date: data.temporaryOffDate,
                    fullDay: true,
                    reason: "Temporary Vacation / Holiday Mode",
                });
            }
        }

        // 4. Validate against existing confirmed future/active bookings
        const scheduleModified =
            Array.isArray(data.weeklySchedule) ||
            Array.isArray(data.temporaryUnavailablePeriods) ||
            data.workingStart !== undefined ||
            data.workingEnd !== undefined ||
            data.breakStart !== undefined ||
            data.breakEnd !== undefined ||
            data.serviceDays !== undefined ||
            data.temporaryOffDate !== undefined;

        const applyAvailabilityUpdate = async (session?: mongoose.ClientSession) => {
            if (scheduleModified) {
                await acquireProviderScheduleLock(user._id, session);
                const todayIso = getKolkataTodayIso();
                const bookingsBase: any = BookingModel.find({
                    providerId: user._id,
                    scheduledDate: { $gte: todayIso },
                    status: {
                        $nin: [
                            "CANCELLED",
                            "SERVICE_COMPLETED",
                            "CUSTOMER_CONFIRMED",
                            "PAYMENT_COMPLETED",
                            "RATING_COMPLETED",
                        ],
                    },
                }).select("bookingId serviceName category scheduledDate scheduledTime status");
                const bookingsQuery = session && typeof bookingsBase.session === "function"
                    ? bookingsBase.session(session)
                    : bookingsBase;
                const activeBookings =
                    typeof bookingsQuery?.lean === "function"
                        ? await bookingsQuery.lean()
                        : (await bookingsQuery) || [];

                const weeklyMap = new Map(nextWeekly.map((d) => [d.day, d]));
                for (const booking of activeBookings) {
                    const bDate = String(booking.scheduledDate || "");
                    const bWeekday = getWeekdayName(bDate);
                    const bStart = parseTimeToMinutes(booking.scheduledTime) ?? 9 * 60;
                    const bDuration = await resolveOneTimeServiceDurationMinutes(
                        {
                            serviceName: booking.serviceName,
                            category: (booking as any).category,
                        },
                        session
                    );
                    const bEnd = bStart + bDuration;

                    const dayCfg = weeklyMap.get(bWeekday);
                    if (dayCfg) {
                        if (!dayCfg.enabled) {
                            throw new ApiError(
                                409,
                                "BOOKING_CONFLICT",
                                `Cannot mark ${bWeekday} as a regular day off because booking ${booking.bookingId} (${booking.serviceName}) is confirmed for ${bDate} at ${booking.scheduledTime}.`
                            );
                        }
                        const ws = parseTimeToMinutes(dayCfg.startTime) ?? 0;
                        const we = parseTimeToMinutes(dayCfg.endTime) ?? 1440;
                        if (bStart < ws || bEnd > we) {
                            throw new ApiError(
                                409,
                                "BOOKING_CONFLICT",
                                `Working hours (${dayCfg.startTime}–${dayCfg.endTime}) on ${bWeekday} conflict with confirmed booking ${booking.bookingId} (${booking.serviceName}) on ${bDate} at ${booking.scheduledTime}.`
                            );
                        }
                        for (const brk of dayCfg.breaks) {
                            const bs = parseTimeToMinutes(brk.startTime)!;
                            const be = parseTimeToMinutes(brk.endTime)!;
                            if (bs < bEnd && be > bStart) {
                                throw new ApiError(
                                    409,
                                    "BOOKING_CONFLICT",
                                    `Break interval (${brk.startTime}–${brk.endTime}) on ${bWeekday} conflicts with confirmed booking ${booking.bookingId} on ${bDate} at ${booking.scheduledTime}.`
                                );
                            }
                        }
                    }

                    for (const ex of nextExceptions) {
                        if (ex.date !== bDate) continue;
                        if (ex.fullDay) {
                            throw new ApiError(
                                409,
                                "BOOKING_CONFLICT",
                                `Cannot mark ${bDate} as unavailable because booking ${booking.bookingId} (${booking.serviceName}) is confirmed at ${booking.scheduledTime}.`
                            );
                        }
                        const es = parseTimeToMinutes(ex.startTime);
                        const ee = parseTimeToMinutes(ex.endTime);
                        if (es !== null && ee !== null && es < bEnd && ee > bStart) {
                            throw new ApiError(
                                409,
                                "BOOKING_CONFLICT",
                                `Unavailable period (${ex.startTime}–${ex.endTime}) on ${bDate} conflicts with confirmed booking ${booking.bookingId} at ${booking.scheduledTime}.`
                            );
                        }
                    }
                }

                if (canQueryModel(OngoingEngagementModel)) {
                    const ongoingBase: any = OngoingEngagementModel.find({
                        providerId: user._id,
                        status: "ACTIVE",
                    }).select(
                        "engagementId serviceSnapshot agreedFrequency startDate endDate durationType recurringSchedule"
                    );
                    const ongoingQuery = session && typeof ongoingBase.session === "function"
                        ? ongoingBase.session(session)
                        : ongoingBase;
                    const activeOngoing =
                        typeof ongoingQuery?.lean === "function"
                            ? await ongoingQuery.lean()
                            : (await ongoingQuery) || [];

                    if (activeOngoing.length > 0) {
                        for (const eng of activeOngoing as any[]) {
                            const engWindow = parseTimeWindow(
                                eng.recurringSchedule?.preferredTimeWindow,
                                eng.recurringSchedule?.startTime,
                                eng.recurringSchedule?.endTime,
                                eng.recurringSchedule?.expectedDurationPerVisitMinutes
                            );
                            if (!engWindow) continue;
                            const engCommitment = { ...eng, status: "ACTIVE" };

                            // 1. Check recurring weekly schedule against engagement using exact intersection
                            for (const dayCfg of nextWeekly) {
                                const ws = parseTimeToMinutes(dayCfg.startTime) ?? 0;
                                const we = parseTimeToMinutes(dayCfg.endTime) ?? 1440;
                                const outsideHours =
                                    engWindow.startMinutes < ws || engWindow.endMinutes > we;
                                const overlappingBreak = dayCfg.breaks.find((brk) => {
                                    const bs = parseTimeToMinutes(brk.startTime)!;
                                    const be = parseTimeToMinutes(brk.endTime)!;
                                    return intervalsOverlap(
                                        bs,
                                        be,
                                        engWindow.startMinutes,
                                        engWindow.endMinutes
                                    );
                                });
                                if (dayCfg.enabled && !outsideHours && !overlappingBreak) {
                                    continue;
                                }

                                const hitDate = findFirstOverlappingOccurrenceDate(
                                    engCommitment,
                                    {
                                        status: "ACTIVE",
                                        agreedFrequency: "WEEKLY",
                                        durationType: "INDEFINITE",
                                        startDate: todayIso,
                                        recurringSchedule: { preferredDays: [dayCfg.day] },
                                    },
                                    todayIso
                                );
                                if (hitDate) {
                                    if (!dayCfg.enabled) {
                                        throw new ApiError(
                                            409,
                                            "BOOKING_CONFLICT",
                                            `Cannot mark ${dayCfg.day} as a regular day off because ongoing engagement ${eng.engagementId} (${eng.serviceSnapshot?.serviceName || "Recurring service"}) is active on ${hitDate}.`
                                        );
                                    }
                                    if (outsideHours) {
                                        throw new ApiError(
                                            409,
                                            "BOOKING_CONFLICT",
                                            `Working hours (${dayCfg.startTime}–${dayCfg.endTime}) on ${dayCfg.day} conflict with ongoing engagement ${eng.engagementId} on ${hitDate} (${engWindow.startTime}–${engWindow.endTime}).`
                                        );
                                    }
                                    if (overlappingBreak) {
                                        throw new ApiError(
                                            409,
                                            "BOOKING_CONFLICT",
                                            `Break interval (${overlappingBreak.startTime}–${overlappingBreak.endTime}) on ${dayCfg.day} conflicts with ongoing engagement ${eng.engagementId} on ${hitDate}.`
                                        );
                                    }
                                }
                            }

                            // 2. Check date-specific exceptions directly without rolling-horizon cutoff
                            for (const ex of nextExceptions) {
                                if (ex.date < todayIso) continue;
                                if (!doesCommitmentOccurOnDate(engCommitment, ex.date)) continue;
                                if (ex.fullDay) {
                                    throw new ApiError(
                                        409,
                                        "BOOKING_CONFLICT",
                                        `Cannot mark ${ex.date} as unavailable because ongoing engagement ${eng.engagementId} is scheduled at ${engWindow.startTime}–${engWindow.endTime}.`
                                    );
                                }
                                const es = parseTimeToMinutes(ex.startTime);
                                const ee = parseTimeToMinutes(ex.endTime);
                                if (
                                    es !== null &&
                                    ee !== null &&
                                    intervalsOverlap(
                                        es,
                                        ee,
                                        engWindow.startMinutes,
                                        engWindow.endMinutes
                                    )
                                ) {
                                    throw new ApiError(
                                        409,
                                        "BOOKING_CONFLICT",
                                        `Unavailable period (${ex.startTime}–${ex.endTime}) on ${ex.date} conflicts with ongoing engagement ${eng.engagementId} (${engWindow.startTime}–${engWindow.endTime}).`
                                    );
                                }
                            }
                        }
                    }
                }
            }

            // 5. Persist normalized availability on UserModel.providerProfile
            profile.isAvailable = data.isAvailable;
            if (data.availabilityStatus) profile.availability = data.availabilityStatus;
            profile.weeklySchedule = nextWeekly;
            profile.temporaryUnavailablePeriods = nextExceptions;

            const enabledDays = nextWeekly.filter((d) => d.enabled);
            profile.serviceDays = enabledDays.map((d) => d.day);
            profile.workingStart = enabledDays[0]?.startTime || effectiveStart;
            profile.workingEnd = enabledDays[0]?.endTime || effectiveEnd;
            if (data.breakStart !== undefined) profile.breakStart = data.breakStart || null;
            if (data.breakEnd !== undefined) profile.breakEnd = data.breakEnd || null;
            if (data.emergencyJobsEnabled !== undefined) {
                profile.emergencyJobsEnabled = data.emergencyJobsEnabled;
            }
            const firstFullDayOff = nextExceptions.find((ex) => ex.fullDay);
            profile.temporaryOffDate = firstFullDayOff ? firstFullDayOff.date : null;

            if (typeof user.markModified === "function") {
                user.markModified("providerProfile");
            }
            await user.save(session ? { session } : undefined);
        };

        if (scheduleModified && UserModel.db.readyState === 1) {
            const session = await mongoose.startSession();
            try {
                await session.withTransaction(async () => {
                    await applyAvailabilityUpdate(session);
                });
            } finally {
                await session.endSession();
            }
        } else {
            await applyAvailabilityUpdate();
        }

        emitProviderScheduleUpdated(userId, {
            reason: "AVAILABILITY_CHANGED",
            updatedAt: new Date().toISOString(),
        });

        return {
            isAvailable: profile.isAvailable,
            availability: profile.availability,
            workingStart: profile.workingStart,
            workingEnd: profile.workingEnd,
            breakStart: profile.breakStart || null,
            breakEnd: profile.breakEnd || null,
            serviceDays: profile.serviceDays,
            weeklySchedule: nextWeekly,
            temporaryUnavailablePeriods: nextExceptions,
            emergencyJobsEnabled: Boolean(profile.emergencyJobsEnabled),
            temporaryOffDate: profile.temporaryOffDate || null,
            message: data.isAvailable
                ? "Your availability and weekly schedule have been saved."
                : "Your status is set to OFFLINE. New matching offers are paused.",
        };
    }

    /**
     * Update provider personal and trade profile details
     */
    async updateProfile(userId: string, data: Record<string, any>) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        if (ServiceOfferModel.db.readyState === 1) {
            await this.expireStaleOffersForProvider(userId).catch(() => undefined);
        }

        const profile = (user.providerProfile = (user.providerProfile || ({} as any))) as any;
        if (typeof data.organizationName === "string" && data.organizationName.trim()) {
            const trimmedOrg = data.organizationName.trim();
            profile.organizationName = trimmedOrg;
            user.fullName = trimmedOrg;
        }
        if (
            typeof data.authorizedContactPerson === "string" &&
            data.authorizedContactPerson.trim()
        ) {
            profile.authorizedContactPerson = data.authorizedContactPerson.trim();
        }
        if (Array.isArray(data.serviceCategoryIds) && data.serviceCategoryIds.length > 0) {
            profile.serviceCategoryIds = Array.from(
                new Set(data.serviceCategoryIds.map((id: unknown) => String(id).trim()).filter(Boolean))
            );
        }
        if (typeof data.fullName === "string" && data.fullName.trim()) {
            user.fullName = data.fullName.trim();
        }
        if (typeof data.mobile === "string" && data.mobile.trim()) {
            user.mobile = data.mobile.trim();
        }

        const loc = (user.location = (user.location || ({} as any))) as any;
        if (data.address !== undefined) loc.address = String(data.address).trim();
        if (data.city !== undefined) loc.city = String(data.city).trim();
        if (data.district !== undefined) loc.district = String(data.district).trim();
        if (data.state !== undefined) loc.state = String(data.state).trim();
        if (data.pinCode !== undefined) loc.pinCode = String(data.pinCode).trim();

        if (data.bio !== undefined) profile.bio = String(data.bio).trim();

        const isUpdatingCategories =
            data.mainCategory !== undefined ||
            data.additionalCategories !== undefined ||
            data.serviceCategoryIds !== undefined;

        if (isUpdatingCategories) {
            const activeCatalogue =
                ServiceCategoryModel.db.readyState === 1
                    ? await categoryService.getActiveCatalogue()
                    : INITIAL_SERVICE_CATALOGUE.filter((c) => c.active !== false).map(
                          (c) => ({ id: c.categoryId, name: c.name })
                      );
            const byId = new Map(activeCatalogue.map((c) => [c.id, c]));
            const byName = new Map(
                activeCatalogue.map((c) => [c.name.trim().toLowerCase(), c])
            );

            const nextMainRaw =
                typeof data.mainCategory === "string" && data.mainCategory.trim()
                    ? data.mainCategory.trim()
                    : String(profile.mainCategory || "").trim();
            const matchedMain = byName.get(nextMainRaw.toLowerCase());
            if (!matchedMain) {
                throw new ApiError(
                    400,
                    "INVALID_SERVICE_CATEGORIES",
                    "Selected primary service category is invalid or inactive."
                );
            }

            const rawAdditional: string[] = Array.isArray(data.additionalCategories)
                ? data.additionalCategories
                : Array.isArray(profile.additionalCategories)
                  ? profile.additionalCategories
                  : [];
            const resolvedAdditional: string[] = [];
            const seenNames = new Set<string>([matchedMain.name.toLowerCase()]);
            const resolvedIds = new Set<string>([matchedMain.id]);

            for (const item of rawAdditional) {
                const nameTrimmed = String(item || "").trim();
                if (!nameTrimmed) continue;
                const matched = byName.get(nameTrimmed.toLowerCase());
                if (!matched) {
                    throw new ApiError(
                        400,
                        "INVALID_SERVICE_CATEGORIES",
                        `Service category "${nameTrimmed}" is invalid or inactive.`
                    );
                }
                const key = matched.name.toLowerCase();
                if (!seenNames.has(key)) {
                    seenNames.add(key);
                    resolvedAdditional.push(matched.name);
                    resolvedIds.add(matched.id);
                }
            }

            if (Array.isArray(data.serviceCategoryIds)) {
                for (const cid of data.serviceCategoryIds) {
                    const matched = byId.get(String(cid || "").trim());
                    if (!matched) {
                        throw new ApiError(
                            400,
                            "INVALID_SERVICE_CATEGORIES",
                            "One or more selected service category IDs are invalid or inactive."
                        );
                    }
                    resolvedIds.add(matched.id);
                    const key = matched.name.toLowerCase();
                    if (!seenNames.has(key)) {
                        seenNames.add(key);
                        resolvedAdditional.push(matched.name);
                    }
                }
            }

            profile.mainCategory = matchedMain.name;
            profile.additionalCategories = resolvedAdditional;
            profile.serviceCategoryIds = Array.from(resolvedIds);
            profile.capabilitiesUpdatedAt = new Date();
        }

        if (Array.isArray(data.skillCapabilities) || Array.isArray(data.skills)) {
            const existingCaps = normalizeProviderSkillCapabilities(user);
            const existingBySkill = new Map(
                existingCaps.map((c) => [c.skill.toLowerCase(), c])
            );

            const incomingItems: Array<{
                skill: string;
                category?: string;
                categoryId?: string;
            }> = Array.isArray(data.skillCapabilities)
                ? data.skillCapabilities
                : (data.skills as string[]).map((s) => ({
                      skill: s,
                      category: profile.mainCategory || "",
                  }));

            const seenSkills = new Set<string>();
            const nextCapabilities: Array<{
                skill: string;
                category: string;
                categoryId?: string;
                verificationStatus: "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
                updatedAt: Date;
            }> = [];

            for (const entry of incomingItems) {
                const skillName = String(entry?.skill || "").trim();
                if (!skillName || skillName.length < 2) continue;
                const key = skillName.toLowerCase();
                if (seenSkills.has(key)) continue;
                seenSkills.add(key);

                const prev = existingBySkill.get(key);
                // Providers can NEVER self-verify new skills; newly added skills start PENDING_VERIFICATION
                nextCapabilities.push({
                    skill: skillName,
                    category: String(
                        entry?.category || prev?.category || profile.mainCategory || ""
                    ).trim(),
                    categoryId: entry?.categoryId
                        ? String(entry.categoryId).trim()
                        : prev?.categoryId,
                    verificationStatus: prev ? prev.verificationStatus : "PENDING_VERIFICATION",
                    updatedAt: new Date(),
                });
            }

            profile.skillCapabilities = nextCapabilities;
            profile.skills = nextCapabilities.map((c) => c.skill);
            profile.capabilitiesUpdatedAt = new Date();
        }
        if (data.yearsExperience !== undefined) profile.yearsExperience = data.yearsExperience;
        if (data.expectedCharges !== undefined) profile.expectedCharges = data.expectedCharges;
        if (data.serviceArea !== undefined) profile.serviceArea = String(data.serviceArea).trim();
        if (data.travelRadiusKm !== undefined) profile.travelRadiusKm = data.travelRadiusKm;
        if (data.workingAddress !== undefined) {
            profile.workingAddress = String(data.workingAddress).trim();
        }
        if (data.workingPlaceId !== undefined) {
            profile.workingPlaceId = String(data.workingPlaceId).trim();
        }
        if (
            typeof data.latitude === "number" &&
            typeof data.longitude === "number" &&
            Number.isFinite(data.latitude) &&
            Number.isFinite(data.longitude) &&
            !(data.latitude === 0 && data.longitude === 0)
        ) {
            profile.coordinates = {
                type: "Point",
                coordinates: [data.longitude, data.latitude],
            };
            profile.workingLocationUpdatedAt = new Date();
        }
        if (typeof data.acceptingOngoingEnquiries === "boolean") {
            profile.acceptingOngoingEnquiries = data.acceptingOngoingEnquiries;
        }

        await user.save();
        return this.getProfile(userId);
    }

    /**
     * Upload and persist authenticated Provider profile photo
     */
    async uploadProviderAvatar(userId: string, file: Express.Multer.File) {
        if (!file) {
            throw new ApiError(400, "MISSING_FILE", "Please provide an image file.");
        }

        if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
            throw new ApiError(
                400,
                "CORRUPT_OR_SPOOFED_FILE",
                "The file format does not match a verified image signature."
            );
        }

        try {
            const media = await uploadAndPersistMedia({
                file: file.buffer ? file : file.path,
                folder: CLOUDINARY_FOLDERS.PROVIDERS,
                usage: "user_avatar",
                originalName: file.originalname,
                isPublic: true,
                deliveryType: "upload",
                relatedEntityId: userId,
                relatedEntityType: "User",
                uploadedBy: userId,
            });

            await UserModel.findByIdAndUpdate(userId, {
                profilePhoto: {
                    publicId: media.publicId,
                    secureUrl: media.secureUrl,
                    resourceType: media.resourceType,
                },
            });

            await ProviderNotificationModel.create({
                recipientId: userId,
                type: "ANNOUNCEMENT",
                title: "Profile Photo Updated",
                message: "Your provider profile picture has been uploaded and saved.",
                link: "/provider/profile",
                read: false,
            }).catch(() => undefined);

            const provider = await this.getProfile(userId);
            return {
                avatarUrl: media.secureUrl,
                publicId: media.publicId,
                provider,
            };
        } finally {
            if (file.path) {
                await cleanupTempFile(file.path);
            }
        }
    }

    /**
     * Submit or resubmit KYC verification documentation
     */
    async submitKyc(userId: string, data: {
        identityDocumentType: string;
        panNumber?: string;
        bankAccountName: string;
        bankAccountNumber: string;
        bankIfsc: string;
        bankName: string;
        remarks?: string;
    }) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        if (ServiceOfferModel.db.readyState === 1) {
            await this.expireStaleOffersForProvider(userId).catch(() => undefined);
        }

        const profile = (user.providerProfile = (user.providerProfile || ({} as any))) as any;
        profile.identityDocumentType = data.identityDocumentType;
        if (data.panNumber) profile.panLast4 = data.panNumber.slice(-4);
        profile.bankAccountName = data.bankAccountName;
        profile.bankAccountLast4 = data.bankAccountNumber.slice(-4);
        profile.bankIfsc = data.bankIfsc;
        profile.kycStatus = "pending";
        profile.kycRemarks = data.remarks || "Resubmitted documents awaiting inspection.";
        profile.kycSubmittedAt = new Date();

        await user.save();

        // Trigger Google SMTP KYC Email Notification
        await sendKycStatusEmail(user.email, {
            providerName: user.fullName,
            status: "submitted",
            remarks: data.remarks,
        });

        // Add In-App Notification
        await ProviderNotificationModel.create({
            recipientId: user._id,
            type: "KYC",
            title: "KYC Application Submitted",
            message: "Your verification dossier has been submitted to the regional operations desk in Cooch Behar.",
            link: "/provider/kyc",
            read: false,
        });

        return {
            kycStatus: "pending",
            message: "KYC documents submitted successfully. Confirmation email sent.",
        };
    }

    /**
     * Admin KYC Status Transition Handler (triggers Google SMTP Email Notification)
     */
    async adminUpdateKycStatus(providerId: string, data: {
        status: KycStatusType;
        remarks?: string;
        resubmissionInstructions?: string;
    }) {
        const user = await UserModel.findById(providerId).select("+passwordHash");
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider not found.");
        }

        const profile = (user.providerProfile = (user.providerProfile || ({} as any))) as any;
        profile.kycStatus = data.status === "approved" ? "verified" : data.status;
        profile.kycRemarks = data.remarks || "";
        profile.kycReviewedAt = new Date();

        let temporaryPassword: string | undefined;

        if (data.status === "approved") {
            if (user.approvalStatus === "approved" && user.accountStatus === "active") {
                user.status = "active";
                user.activationEmailPending = true;
            }
        } else if (data.status === "rejected") {
            user.status = "rejected";
        }

        await user.save();

        // Send Google SMTP Notification
        if (data.status === "approved" && user.approvalStatus === "approved") {
            await sendAccountActivation(user);
        }
        await sendKycStatusEmail(user.email, {
            providerName: user.fullName,
            status: data.status,
            remarks: data.remarks,
            resubmissionInstructions: data.resubmissionInstructions,
            credentials: {
                email: user.email,
                temporaryPassword,
                expiresDays: 7,
            },
        });

        // Add in-app notification
        const titles: Record<KycStatusType, string> = {
            submitted: "KYC Submitted",
            under_review: "KYC Under Active Review",
            approved: "KYC Approved — Account Active!",
            rejected: "KYC Verification Failed",
            resubmission_required: "KYC Resubmission Required",
        };

        await ProviderNotificationModel.create({
            recipientId: user._id,
            type: "KYC",
            title: titles[data.status] || "KYC Status Updated",
            message: data.remarks || `Your KYC status has changed to ${data.status}.`,
            link: "/provider/kyc",
            read: false,
        });

        return {
            providerId: user.id,
            kycStatus: profile.kycStatus,
            accountStatus: user.status,
            message: `KYC status updated to ${data.status} and email sent.`,
        };
    }

    /**
     * Get incoming service requests/offers (auto-expiring stale pending offers first)
     */
    async getIncomingRequests(userId: string) {
        if (ServiceOfferModel.db.readyState === 1) {
            await this.expireStaleOffersForProvider(userId).catch(() => undefined);
        }

        const now = new Date();
        const offers: any[] = await ServiceOfferModel.find({
            $or: [
                { providerId: userId, status: "PENDING", dispatchOffers: { $size: 0 } },
                { dispatchOffers: { $elemMatch: { providerId: userId, status: "PENDING" } } },
            ],
            status: "PENDING",
            "matchingMeta.isPaused": { $ne: true },
            expiresAt: { $gt: now },
        }).sort({ createdAt: -1 });

        return Promise.all(
            offers.map(async (offer) => {
                const myOffer = Array.isArray(offer.dispatchOffers)
                    ? offer.dispatchOffers.find(
                          (d: any) =>
                              String(d.providerId) === String(userId) && d.status === "PENDING"
                      )
                    : null;
                const distanceVal =
                    typeof myOffer?.distanceKm === "number" ? myOffer.distanceKm : offer.distanceKm;
                const effectiveExpiry = myOffer?.expiresAt || offer.expiresAt;
                const conflict = await findConflictingBooking(
                    userId,
                    offer.requestedDate,
                    offer.preferredTime,
                    offer.bookingId || undefined
                );

                return {
                    id: offer.offerId,
                    dispatchId:
                        offer.matchingMeta?.dispatchId ||
                        `DSP-${String(offer.offerId || "").replace(/^REQ-/, "")}`,
                    roundBand: myOffer?.roundBand ?? offer.matchingMeta?.currentRound ?? 1,
                    batchNumber: myOffer?.batchNumber ?? offer.matchingMeta?.batchNumber ?? 1,
                    customer: offer.customerName,
                    phone: offer.customerPhone,
                    service: offer.serviceName,
                    category: offer.category,
                    subcategory: offer.subcategory,
                    description: offer.description,
                    location: offer.address,
                    distanceKm: distanceVal ?? null,
                    distance:
                        typeof distanceVal === "number" ? `${distanceVal} km away` : "Local zone",
                    date: offer.requestedDate,
                    time: offer.preferredTime,
                    urgency: offer.urgency,
                    budget: offer.budget ? `₹${offer.budget}` : "Standard tariff",
                    expiresAt: new Date(effectiveExpiry).toISOString(),
                    status: offer.status,
                    scheduleConflict: conflict
                        ? {
                              bookingId: conflict.bookingId,
                              serviceName: conflict.serviceName,
                              scheduledDate: conflict.scheduledDate,
                              scheduledTime: conflict.scheduledTime,
                              message: `Schedule conflict: Booking ${conflict.bookingId} (${conflict.serviceName}) is already confirmed for ${conflict.scheduledDate} at ${conflict.scheduledTime}.`,
                          }
                        : undefined,
                };
            })
        );
    }

    async expireStaleOffersForProvider(userId: string): Promise<void> {
        const now = new Date();
        const expiredOffers = await ServiceOfferModel.find({
            providerId: userId,
            status: "PENDING",
            expiresAt: { $lte: now },
        });
        for (const stale of expiredOffers) {
            const claimed = await ServiceOfferModel.findOneAndUpdate(
                {
                    _id: stale._id,
                    status: "PENDING",
                    expiresAt: { $lte: now },
                },
                {
                    $set: { status: "EXPIRED" },
                    $addToSet: { rejectedProviderIds: stale.providerId },
                },
                { returnDocument: "after" }
            );
            if (claimed) {
                emitProviderScheduleUpdated(userId, {
                    reason: "OFFER_EXPIRED",
                    offerId: stale.offerId,
                    scheduledDate: stale.requestedDate,
                    updatedAt: new Date().toISOString(),
                });
                await this.reassignOfferToNextEligibleProvider(
                    claimed,
                    String(stale.providerId),
                    "Offer expired without provider response"
                );
            }
        }
    }

    async reassignOfferToNextEligibleProvider(
        offer: any,
        excludedProviderId: string,
        noteReason: string
    ): Promise<{ reassignedToProviderId?: string }> {
        // If customer explicitly requested a specific provider, do not auto-reassign to someone else
        if (offer.preferredProviderId) {
            offer.providerId = undefined;
            offer.status = "NO_MATCH";
            offer.matchingMeta = {
                ...(offer.matchingMeta || {}),
                noMatchReason: "Requested provider declined or did not respond in time.",
            };
            await offer.save();

            if (offer.bookingId) {
                await BookingModel.updateOne(
                    { bookingId: offer.bookingId, status: { $in: ["REQUESTED", "PROVIDER_ASSIGNED"] } },
                    {
                        $unset: { providerId: 1 },
                        $push: {
                            timeline: {
                                status: "NO_MATCH",
                                timestamp: new Date(),
                                note: `Requested provider declined/expired (${noteReason})`,
                            },
                        },
                    }
                );
            }
            return {};
        }

        const excludedIds = [
            excludedProviderId,
            ...((offer.rejectedProviderIds || []).map((id: any) => String(id)) as string[]),
        ].filter(Boolean);

        const safeCategory = new RegExp(
            `^${String(offer.category || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
            "i"
        );
        const candidates = await UserModel.find({
            _id: { $nin: excludedIds },
            role: "provider",
            status: "active",
            accountStatus: { $in: ["active", null] },
            approvalStatus: { $in: ["approved", null] },
            "providerProfile.kycStatus": "verified",
            "providerProfile.isAvailable": { $ne: false },
            "providerProfile.availability": { $ne: "unavailable" },
            $or: [
                { "providerProfile.mainCategory": safeCategory },
                { "providerProfile.additionalCategories": safeCategory },
            ],
        })
            .limit(20)
            .lean();

        let nextProvider: any = null;
        for (const cand of candidates) {
            if (
                !isProviderAvailableForSlot(
                    cand.providerProfile,
                    offer.requestedDate,
                    offer.preferredTime,
                    offer.urgency
                )
            ) {
                continue;
            }
            const conflict = await findConflictingBooking(
                cand._id,
                offer.requestedDate,
                offer.preferredTime,
                offer.bookingId
            );
            if (!conflict) {
                nextProvider = cand;
                break;
            }
        }

        if (nextProvider) {
            offer.providerId = nextProvider._id;
            offer.status = "PENDING";
            offer.expiresAt = new Date(Date.now() + 30 * 60 * 1000);
            offer.matchingMeta = {
                ...(offer.matchingMeta || {}),
                providerAssignedName: nextProvider.fullName,
                noMatchReason: undefined,
            };
            await offer.save();

            if (offer.bookingId) {
                await BookingModel.updateOne(
                    { bookingId: offer.bookingId, status: { $in: ["REQUESTED", "PROVIDER_ASSIGNED"] } },
                    {
                        $set: { providerId: nextProvider._id },
                        $push: {
                            timeline: {
                                status: "PROVIDER_ASSIGNED",
                                timestamp: new Date(),
                                note: `Reassigned to ${nextProvider.fullName} (${noteReason})`,
                            },
                        },
                    }
                );
            }

            await ProviderNotificationModel.create({
                recipientId: nextProvider._id,
                type: "OFFER",
                title: `New Service Offer: ${offer.serviceName}`,
                message: `Matched for ${offer.requestedDate} at ${offer.preferredTime}.`,
                link: "/provider/requests",
                read: false,
            }).catch(() => undefined);

            emitProviderScheduleUpdated(String(nextProvider._id), {
                reason: "BOOKING_ASSIGNED",
                offerId: offer.offerId,
                bookingId: offer.bookingId || undefined,
                scheduledDate: offer.requestedDate,
                updatedAt: new Date().toISOString(),
            });

            return { reassignedToProviderId: String(nextProvider._id) };
        }

        offer.providerId = undefined;
        offer.status = "NO_MATCH";
        offer.matchingMeta = {
            ...(offer.matchingMeta || {}),
            noMatchReason: "No remaining eligible providers available for this slot.",
        };
        await offer.save();

        if (offer.bookingId) {
            await BookingModel.updateOne(
                { bookingId: offer.bookingId, status: { $in: ["REQUESTED", "PROVIDER_ASSIGNED"] } },
                {
                    $unset: { providerId: 1 },
                    $set: { status: "REQUESTED" },
                    $push: {
                        timeline: {
                            status: "REQUESTED",
                            timestamp: new Date(),
                            note: `Awaiting rematch (${noteReason})`,
                        },
                    },
                }
            );
        }
        return {};
    }

    /**
     * Accept or reject incoming service offer with atomic concurrency & conflict protection
     */
    async respondToRequest(userId: string, offerId: string, action: "accept" | "reject", reason?: string) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider not found.");
        }

        if (action === "reject") {
            const rejectedOffer: any = await ServiceOfferModel.findOneAndUpdate(
                {
                    offerId,
                    status: "PENDING",
                    rejectedProviderIds: { $ne: user._id },
                    $or: [
                        { providerId: userId },
                        {
                            dispatchOffers: {
                                $elemMatch: { providerId: userId, status: "PENDING" },
                            },
                        },
                    ],
                },
                {
                    $addToSet: { rejectedProviderIds: user._id },
                },
                { returnDocument: "after" }
            );
            if (!rejectedOffer) {
                throw new ApiError(404, "OFFER_NOT_FOUND", "Offer not found or no longer pending.");
            }

            if (Array.isArray(rejectedOffer.dispatchOffers) && rejectedOffer.dispatchOffers.length > 0) {
                const now = new Date();
                rejectedOffer.dispatchOffers = rejectedOffer.dispatchOffers.map((d: any) =>
                    String(d.providerId) === userId && d.status === "PENDING"
                        ? {
                              ...d,
                              status: "DECLINED",
                              respondedAt: now,
                              declineReason: reason || "Declined by provider",
                          }
                        : d
                );
                const hasPendingDispatch = rejectedOffer.dispatchOffers.some(
                    (d: any) => d.status === "PENDING"
                );
                if (hasPendingDispatch) {
                    rejectedOffer.status = "PENDING";
                    if (typeof rejectedOffer.save === "function") {
                        await rejectedOffer.save();
                    }
                    emitProviderScheduleUpdated(userId, {
                        reason: "OFFER_REJECTED",
                        offerId,
                        scheduledDate: rejectedOffer.requestedDate,
                        updatedAt: new Date().toISOString(),
                    });
                    return {
                        offerId,
                        status: "REJECTED",
                        message: "Service offer declined.",
                    };
                }
            }

            rejectedOffer.status = "REJECTED";
            const reassignment = await this.reassignOfferToNextEligibleProvider(
                rejectedOffer,
                userId,
                reason || "Declined by provider"
            );
            emitProviderScheduleUpdated(userId, {
                reason: "OFFER_REJECTED",
                offerId,
                scheduledDate: rejectedOffer.requestedDate,
                updatedAt: new Date().toISOString(),
            });
            return {
                offerId,
                status: reassignment.reassignedToProviderId ? "REASSIGNED" : "REJECTED",
                reassignedToProviderId: reassignment.reassignedToProviderId,
                message: reassignment.reassignedToProviderId
                    ? "Service offer declined and routed to next eligible technician."
                    : "Service offer declined.",
            };
        }

        // Action is accept: verify provider eligibility
        if (
            user.status !== "active" ||
            user.approvalStatus !== "approved" ||
            user.providerProfile?.kycStatus !== "verified"
        ) {
            throw new ApiError(
                403,
                "PROVIDER_NOT_VERIFIED",
                "Your account must be active, approved, and KYC-verified before you can accept customer bookings."
            );
        }
        if (
            user.providerProfile?.isAvailable === false ||
            user.providerProfile?.availability === "unavailable"
        ) {
            throw new ApiError(
                409,
                "PROVIDER_UNAVAILABLE",
                "You are currently marked unavailable. Switch to available before accepting jobs."
            );
        }

        const existingOffer: any = await ServiceOfferModel.findOne({
            offerId,
            $or: [
                { providerId: userId },
                { "dispatchOffers.providerId": userId },
            ],
        });
        if (!existingOffer) {
            throw new ApiError(404, "OFFER_NOT_FOUND", "Offer not found or no longer available.");
        }

        const alreadyAssigned =
            existingOffer.status === "ACCEPTED" ||
            existingOffer.dispatchStatus === "PROVIDER_ACCEPTED" ||
            existingOffer.dispatchStatus === "PROVIDER_ASSIGNED" ||
            existingOffer.dispatchStatus === "ASSIGNED" ||
            (Array.isArray(existingOffer.dispatchOffers) &&
                existingOffer.dispatchOffers.some((d: any) => d.status === "ACCEPTED")) ||
            (existingOffer.providerId &&
                String(existingOffer.providerId) !== userId &&
                (!Array.isArray(existingOffer.dispatchOffers) ||
                    existingOffer.dispatchOffers.length === 0));
        if (alreadyAssigned) {
            throw new ApiError(
                409,
                "OFFER_ALREADY_ASSIGNED",
                "This offer has already been assigned to another provider."
            );
        }

        if (
            existingOffer.status !== "PENDING" ||
            existingOffer.matchingMeta?.isPaused ||
            existingOffer.expiresAt < new Date()
        ) {
            throw new ApiError(400, "OFFER_EXPIRED", "This offer has already expired, been paused, or been assigned.");
        }

        if (Array.isArray(existingOffer.dispatchOffers) && existingOffer.dispatchOffers.length > 0) {
            const myOffer = existingOffer.dispatchOffers.find(
                (d: any) => String(d.providerId) === String(userId) && d.status === "PENDING"
            );
            if (!myOffer || (myOffer.expiresAt && new Date(myOffer.expiresAt) < new Date())) {
                throw new ApiError(400, "OFFER_EXPIRED", "Your dispatch offer is no longer active.");
            }
        }

        if (
            !isProviderAvailableForSlot(
                user.providerProfile,
                existingOffer.requestedDate,
                existingOffer.preferredTime,
                existingOffer.urgency
            )
        ) {
            throw new ApiError(
                409,
                "BOOKING_CONFLICT",
                `Appointment (${existingOffer.requestedDate} at ${existingOffer.preferredTime}) falls outside your configured working hours or during a break/unavailable period.`
            );
        }

        const executeAccept = async (session?: mongoose.ClientSession) => {
            const now = new Date();
            await acquireProviderScheduleLock(user._id, session);
            if (session && canQueryModel(UserModel)) {
                const freshProvider: any = await UserModel.findById(user._id)
                    .select("providerProfile")
                    .session(session)
                    .lean();
                if (
                    freshProvider?.providerProfile &&
                    !isProviderAvailableForSlot(
                        freshProvider.providerProfile,
                        existingOffer.requestedDate,
                        existingOffer.preferredTime,
                        existingOffer.urgency
                    )
                ) {
                    throw new ApiError(
                        409,
                        "BOOKING_CONFLICT",
                        `Appointment (${existingOffer.requestedDate} at ${existingOffer.preferredTime}) falls outside your configured working hours or during a break/unavailable period.`
                    );
                }
            }

            const claimedOffer: any = await ServiceOfferModel.findOneAndUpdate(
                {
                    offerId,
                    status: "PENDING",
                    expiresAt: { $gt: now },
                    $or: [
                        { providerId: userId },
                        {
                            dispatchOffers: {
                                $elemMatch: { providerId: userId, status: "PENDING" },
                            },
                        },
                    ],
                },
                {
                    $set: {
                        status: "ACCEPTED",
                        providerId: user._id,
                        dispatchStatus: "PROVIDER_ASSIGNED",
                        acceptedAt: now,
                    },
                },
                { returnDocument: "after", ...(session ? { session } : {}) }
            );
            if (!claimedOffer) {
                const latestOffer: any =
                    ServiceOfferModel.db.readyState === 1
                        ? await ServiceOfferModel.findOne({ offerId }).lean()
                        : existingOffer;
                const lostRace =
                    latestOffer?.status === "ACCEPTED" ||
                    latestOffer?.dispatchStatus === "PROVIDER_ASSIGNED" ||
                    (latestOffer?.providerId && String(latestOffer.providerId) !== userId) ||
                    (Array.isArray(latestOffer?.dispatchOffers) &&
                        latestOffer.dispatchOffers.some((d: any) => d.status === "ACCEPTED")) ||
                    (latestOffer &&
                        latestOffer.status === "PENDING" &&
                        latestOffer.expiresAt > now);
                if (lostRace) {
                    throw new ApiError(
                        409,
                        "OFFER_ALREADY_ASSIGNED",
                        "This offer has already been assigned to another provider."
                    );
                }
                throw new ApiError(400, "OFFER_EXPIRED", "This offer has already expired or been assigned.");
            }

            const conflict = await findConflictingBooking(
                user._id,
                claimedOffer.requestedDate,
                claimedOffer.preferredTime,
                claimedOffer.bookingId || undefined,
                session
            );
            if (conflict) {
                throw new ApiError(
                    409,
                    "BOOKING_CONFLICT",
                    `Schedule conflict: Booking ${conflict.bookingId} (${conflict.serviceName}) is already confirmed for ${conflict.scheduledDate} at ${conflict.scheduledTime}.`
                );
            }

            const recurringOrSlotConflict = await checkOneTimeSlotConflicts(
                {
                    providerId: user._id,
                    scheduledDate: claimedOffer.requestedDate,
                    scheduledTime: claimedOffer.preferredTime,
                    durationMinutes: claimedOffer.durationMinutes,
                    serviceName: claimedOffer.serviceName,
                    category: claimedOffer.category,
                    excludeBookingId: claimedOffer.bookingId || undefined,
                },
                session
            );
            if (recurringOrSlotConflict.hasConflict) {
                throw new ApiError(
                    409,
                    "BOOKING_CONFLICT",
                    recurringOrSlotConflict.reason ||
                        `Schedule conflict on ${claimedOffer.requestedDate} at ${claimedOffer.preferredTime}.`
                );
            }

            const existingBooking =
                (claimedOffer.bookingId
                    ? await BookingModel.findOne(
                          { bookingId: claimedOffer.bookingId },
                          null,
                          session ? { session } : undefined
                      )
                    : null) ||
                (await BookingModel.findOne(
                    { offerId: claimedOffer.offerId },
                    null,
                    session ? { session } : undefined
                ));

            const amount = claimedOffer.budget ?? existingBooking?.amount ?? 350;
            const prefs = await getPlatformPreferences().catch(() => null);
            const commissionRate =
                prefs?.commission?.standardCommissionPercent ?? PLATFORM_COMMISSION_PERCENT;
            const commission = Math.round((amount * commissionRate) / 100);
            const providerNet = amount - commission;

            let booking;
            if (existingBooking) {
                existingBooking.providerId = user._id;
                existingBooking.amount = amount;
                existingBooking.commission = commission;
                existingBooking.providerNet = providerNet;
                if (typeof claimedOffer.durationMinutes === "number" && claimedOffer.durationMinutes > 0) {
                    (existingBooking as any).durationMinutes = claimedOffer.durationMinutes;
                }
                existingBooking.status = "PROVIDER_ACCEPTED";
                const hasAssigned = existingBooking.timeline.some(
                    (t: any) => t.status === "PROVIDER_ASSIGNED"
                );
                if (!hasAssigned) {
                    existingBooking.timeline.push({
                        status: "PROVIDER_ASSIGNED",
                        note: "Matched with certified technician",
                    });
                }
                existingBooking.timeline.push({
                    status: "PROVIDER_ACCEPTED",
                    note: `Accepted by ${user.fullName}`,
                });
                booking = await existingBooking.save(session ? { session } : undefined);
            } else {
                const created = await BookingModel.create(
                    [
                        {
                            bookingId: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
                            offerId: claimedOffer.offerId,
                            providerId: user._id,
                            customerId: claimedOffer.customerId,
                            customerName: claimedOffer.customerName,
                            customerPhone: claimedOffer.customerPhone,
                            serviceName: claimedOffer.serviceName,
                            category: claimedOffer.category,
                            address: claimedOffer.address,
                            scheduledDate: claimedOffer.requestedDate,
                            scheduledTime: claimedOffer.preferredTime,
                            amount,
                            commission,
                            providerNet,
                            paymentMethod: "CASH",
                            paymentStatus: "PENDING",
                            status: "PROVIDER_ACCEPTED",
                            timeline: [
                                { status: "REQUESTED", note: "Customer placed request" },
                                {
                                    status: "PROVIDER_ASSIGNED",
                                    note: "Matched with nearest certified technician",
                                },
                                { status: "PROVIDER_ACCEPTED", note: `Accepted by ${user.fullName}` },
                            ],
                        },
                    ],
                    session ? { session } : undefined
                );
                booking = Array.isArray(created) ? created[0] : created;
            }

            claimedOffer.status = "ACCEPTED";
            claimedOffer.providerId = user._id;
            claimedOffer.acceptedAt = claimedOffer.acceptedAt || now;
            const prevDispatchState = claimedOffer.dispatchStatus || "OFFER_SENT";
            claimedOffer.dispatchStatus = "PROVIDER_ASSIGNED";
            if (Array.isArray(claimedOffer.dispatchOffers) && claimedOffer.dispatchOffers.length > 0) {
                claimedOffer.dispatchOffers = claimedOffer.dispatchOffers.map((d: any) => {
                    const isWinner = String(d.providerId) === userId;
                    return {
                        ...d,
                        status: isWinner
                            ? "ACCEPTED"
                            : d.status === "PENDING"
                              ? "CLOSED"
                              : d.status,
                        ...(isWinner ? { respondedAt: now } : {}),
                    };
                });
                claimedOffer.matchingMeta = {
                    ...(claimedOffer.matchingMeta || {}),
                    providerAssignedName: user.fullName,
                };
                claimedOffer.history = claimedOffer.history || [];
                claimedOffer.history.push({
                    previousState: prevDispatchState,
                    nextState: "PROVIDER_ASSIGNED",
                    actorId: user._id,
                    actorRole: "provider",
                    actorName: user.fullName,
                    reason: `Accepted by ${user.fullName}`,
                    timestamp: now,
                });
                if (typeof claimedOffer.save === "function") {
                    await claimedOffer.save(session ? { session } : undefined);
                }
            }

            return { claimedOffer, booking };
        };

        let result: { claimedOffer: any; booking: any };
        if (UserModel.db.readyState === 1) {
            const session = await mongoose.startSession();
            try {
                let txResult: { claimedOffer: any; booking: any } | undefined;
                await session.withTransaction(async () => {
                    txResult = await executeAccept(session);
                });
                if (!txResult) {
                    throw new ApiError(500, "ACCEPTANCE_FAILED", "Could not complete offer acceptance.");
                }
                result = txResult;
            } catch (err: any) {
                // Fallback only if MongoDB is standalone (no replica set transaction support)
                if (
                    String(err?.message || "").includes("Transaction numbers are only allowed on a replica set")
                ) {
                    result = await executeAccept();
                } else {
                    throw err;
                }
            } finally {
                await session.endSession();
            }
        } else {
            result = await executeAccept();
        }

        const { claimedOffer, booking } = result;

        // Add notification
        await ProviderNotificationModel.create({
            recipientId: user._id,
            type: "BOOKING",
            title: `Booking Confirmed: ${booking.bookingId}`,
            message: `You accepted ${booking.serviceName} for ${booking.customerName} on ${booking.scheduledDate}.`,
            link: "/provider/bookings",
            read: false,
        }).catch(() => undefined);

        if (claimedOffer.customerId) {
            await createCustomerNotification(
                claimedOffer.customerId,
                "BOOKING",
                `Booking Confirmed: ${booking.bookingId}`,
                `${user.fullName} accepted your ${booking.serviceName} request for ${booking.scheduledDate} at ${booking.scheduledTime}.`,
                `/customer/bookings/${booking.bookingId}`,
                {
                    emailEventType: "BOOKING_ACCEPTED",
                    idempotencyKey: `booking-accept-${booking.bookingId}`,
                }
            ).catch(() => undefined);
        }

        emitProviderScheduleUpdated(userId, {
            reason: "OFFER_ACCEPTED",
            offerId,
            bookingId: booking.bookingId,
            scheduledDate: booking.scheduledDate,
            updatedAt: new Date().toISOString(),
        });

        return {
            offerId,
            bookingId: booking.bookingId,
            status: "PROVIDER_ACCEPTED",
            message: "Request successfully accepted! Booking created and schedule slot reserved.",
            booking: sanitizeBookingForNonCustomer(
                typeof (booking as any)?.toObject === "function"
                    ? (booking as any).toObject()
                    : booking
            ),
        };
    }

    /**
     * Admin manual provider assignment with schedule conflict validation & mandatory audit reason on override
     */
    async adminAssignBooking(
        adminActor: { id: string; fullName: string; email: string; ip?: string },
        bookingId: string,
        data: {
            providerId: string;
            overrideScheduleConflict?: boolean;
            reason?: string;
        }
    ) {
        const booking = await BookingModel.findOne({ bookingId });
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }
        if (
            ["CANCELLED", "SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"].includes(
                String(booking.status)
            )
        ) {
            throw new ApiError(
                400,
                "BOOKING_NOT_ASSIGNABLE",
                `Cannot reassign a booking in ${booking.status} status.`
            );
        }

        const provider = await UserModel.findById(data.providerId);
        if (!provider || provider.role !== "provider" || provider.status !== "active") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Active provider account not found.");
        }

        const workingHoursOk = isProviderAvailableForSlot(
            provider.providerProfile,
            booking.scheduledDate,
            booking.scheduledTime
        );
        const overlapping = await findConflictingBooking(
            provider._id,
            booking.scheduledDate,
            booking.scheduledTime,
            booking.bookingId
        );

        const conflictReasons: string[] = [];
        if (!workingHoursOk) {
            conflictReasons.push(
                `${booking.scheduledDate} at ${booking.scheduledTime} is outside ${provider.fullName}'s configured working hours or marked unavailable`
            );
        }
        if (overlapping) {
            conflictReasons.push(
                `overlaps with confirmed booking ${overlapping.bookingId} (${overlapping.serviceName})`
            );
        }

        if (conflictReasons.length > 0) {
            if (!data.overrideScheduleConflict) {
                throw new ApiError(
                    409,
                    "BOOKING_CONFLICT",
                    `Manual assignment conflict: ${conflictReasons.join("; ")}.`
                );
            }
            if (!data.reason || data.reason.trim().length < 5) {
                throw new ApiError(
                    400,
                    "OVERRIDE_REASON_REQUIRED",
                    "An auditable reason (at least 5 characters) is required to override a schedule conflict."
                );
            }
        }

        const previousProviderId = booking.providerId
            ? String(booking.providerId)
            : null;
        booking.providerId = provider._id;
        if (booking.status === "REQUESTED") {
            booking.status = "PROVIDER_ASSIGNED";
        }
        if (
            previousProviderId &&
            previousProviderId !== String(provider._id) &&
            (booking as any).startJobOtp?.otpId &&
            !(booking as any).startJobOtp.usedAt &&
            !(booking as any).startJobOtp.invalidatedAt
        ) {
            (booking as any).startJobOtp.invalidatedAt = new Date();
            (booking as any).startJobOtp.invalidationReason = "BOOKING_REASSIGNED";
        }
        booking.timeline.push({
            status: booking.status,
            timestamp: new Date(),
            note: data.reason?.trim()
                ? `Admin assigned ${provider.fullName}${conflictReasons.length > 0 ? " (Schedule Override)" : ""}: ${data.reason.trim()}`
                : `Admin manually assigned ${provider.fullName}`,
        });
        await booking.save();

        if (booking.offerId) {
            await ServiceOfferModel.updateOne(
                { offerId: booking.offerId },
                {
                    $set: {
                        providerId: provider._id,
                        status: "PENDING",
                        "matchingMeta.providerAssignedName": provider.fullName,
                    },
                }
            );
        }

        await ProviderNotificationModel.create({
            recipientId: provider._id,
            type: "BOOKING",
            title: `Admin Assigned Booking: ${booking.bookingId}`,
            message: `${booking.serviceName} on ${booking.scheduledDate} at ${booking.scheduledTime} has been assigned to your schedule.`,
            link: "/provider/schedule",
            read: false,
        }).catch(() => undefined);

        emitProviderScheduleUpdated(String(provider._id), {
            reason: "ADMIN_ASSIGNED",
            bookingId: booking.bookingId,
            offerId: booking.offerId || undefined,
            scheduledDate: booking.scheduledDate,
            updatedAt: new Date().toISOString(),
        });
        if (previousProviderId && previousProviderId !== String(provider._id)) {
            emitProviderScheduleUpdated(previousProviderId, {
                reason: "BOOKING_STATUS_CHANGED",
                bookingId: booking.bookingId,
                scheduledDate: booking.scheduledDate,
                updatedAt: new Date().toISOString(),
            });
        }

        await recordAuditLog({
            admin: {
                id: adminActor.id,
                fullName: adminActor.fullName,
                email: adminActor.email,
            },
            action:
                conflictReasons.length > 0
                    ? "BOOKING_MANUAL_ASSIGN_OVERRIDE"
                    : "BOOKING_MANUAL_ASSIGN",
            module: "Booking & Schedule Dispatch",
            recordId: booking.bookingId,
            reason:
                data.reason?.trim() ||
                `Manually assigned provider ${provider.fullName} to booking ${booking.bookingId}`,
            details: {
                providerId: provider.id,
                providerName: provider.fullName,
                scheduledDate: booking.scheduledDate,
                scheduledTime: booking.scheduledTime,
                overrideScheduleConflict: Boolean(data.overrideScheduleConflict),
                conflictsDetected: conflictReasons,
            },
            ip: adminActor.ip || "127.0.0.1",
        }).catch(() => undefined);

        return booking;
    }

    /**
     * Admin confirmation that booking payment has been completed/verified
     */
    async adminConfirmBookingPayment(
        adminActor: { id: string; fullName: string; email: string; ip?: string },
        bookingId: string,
        data?: { transactionRef?: string; note?: string }
    ) {
        const booking = await BookingModel.findOne({ bookingId });
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        const currentStatus = String(booking.status || "");
        if (currentStatus === "CANCELLED") {
            throw new ApiError(
                409,
                "INVALID_BOOKING_STATE",
                "Cannot confirm payment for a cancelled booking."
            );
        }
        if (currentStatus === "PAYMENT_COMPLETED" || currentStatus === "RATING_COMPLETED") {
            throw new ApiError(
                409,
                "PAYMENT_ALREADY_CONFIRMED",
                "Payment for this booking has already been completed."
            );
        }
        if (booking.adminPaymentVerified) {
            throw new ApiError(
                409,
                "PAYMENT_ALREADY_VERIFIED",
                "Payment for this booking has already been verified by Admin."
            );
        }
        if (!["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED"].includes(currentStatus)) {
            throw new ApiError(
                409,
                "INVALID_BOOKING_STATE",
                `Payment can only be verified after work is marked done (current status: ${currentStatus}).`
            );
        }

        const now = new Date();
        const trimmedRef = typeof data?.transactionRef === "string" ? data.transactionRef.trim() : "";
        const trimmedNote = typeof data?.note === "string" ? data.note.trim() : "";

        booking.adminPaymentVerified = true;
        booking.adminPaymentVerifiedAt = now;
        booking.adminPaymentVerifiedBy = adminActor.fullName;
        if (trimmedRef) {
            booking.transactionRef = trimmedRef;
        }
        booking.timeline.push({
            status: currentStatus,
            timestamp: now,
            note:
                trimmedNote ||
                `Payment verified by Admin (${adminActor.fullName})${trimmedRef ? ` [Ref: ${trimmedRef}]` : ""}. Provider can now mark work & payment complete.`,
        });

        await booking.save();

        await recordAuditLog({
            admin: {
                id: adminActor.id,
                fullName: adminActor.fullName,
                email: adminActor.email,
            },
            action: "BOOKING_PAYMENT_VERIFIED",
            module: "Bookings",
            recordId: booking.bookingId,
            reason:
                trimmedNote ||
                `Admin verified ${booking.paymentMethod || "CASH"} payment of INR ${booking.amount}.`,
            details: {
                status: currentStatus,
                adminPaymentVerified: true,
                amount: booking.amount,
                paymentMethod: booking.paymentMethod,
                transactionRef: trimmedRef || undefined,
            },
            ip: adminActor.ip,
        });

        if (booking.customerId) {
            await createCustomerNotification(
                booking.customerId,
                "PAYMENT",
                `Payment Verified: ${booking.bookingId}`,
                `Admin verified your payment of ₹${booking.amount} for ${booking.serviceName}. Awaiting provider final completion.`,
                `/customer/bookings/${booking.bookingId}`
            ).catch(() => {});
        }

        if (booking.providerId) {
            emitProviderScheduleUpdated(String(booking.providerId), {
                reason: "BOOKING_STATUS_CHANGED",
                bookingId: booking.bookingId,
                scheduledDate: booking.scheduledDate,
                updatedAt: now.toISOString(),
            });
            await ProviderNotificationModel.create({
                recipientId: booking.providerId,
                type: "PAYMENT",
                title: `Payment Verified: ${booking.bookingId}`,
                message: `Admin verified payment of ₹${booking.amount} for ${booking.serviceName}. You can now click Complete on My Bookings.`,
                link: "/provider/bookings",
                read: false,
            }).catch(() => {});
        }

        return booking.toObject();
    }

    /**
     * Get provider's dynamic daily or weekly schedule from MongoDB
     */
    async getSchedule(
        userId: string,
        options?: { view?: string; date?: string }
    ) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        if (ServiceOfferModel.db.readyState === 1) {
            await this.expireStaleOffersForProvider(userId).catch(() => undefined);
        }

        const view: "daily" | "weekly" =
            options?.view === "weekly" ? "weekly" : "daily";
        const todayIso = getKolkataTodayIso();
        const rawDate = options?.date?.trim() || todayIso;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
            throw new ApiError(
                400,
                "INVALID_DATE",
                "Date must be formatted as YYYY-MM-DD."
            );
        }

        const dates =
            view === "weekly" ? getWeekDates(rawDate) : [rawDate];
        const startDate = dates[0];
        const endDate = dates[dates.length - 1];

        const profile = (user.providerProfile || {}) as any;
        const workingStart = profile.workingStart || "09:00";
        const workingEnd = profile.workingEnd || "18:00";
        const breakStart: string | null = profile.breakStart || null;
        const breakEnd: string | null = profile.breakEnd || null;
        const serviceDays: string[] = Array.isArray(profile.serviceDays)
            ? profile.serviceDays
            : [
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
              ];
        const isAvailable = profile.isAvailable !== false;
        const availabilityStatus = (profile.availability ||
            (isAvailable ? "available" : "unavailable")) as
            | "available"
            | "unavailable"
            | "on_break";
        const temporaryOffDate: string | null =
            profile.temporaryOffDate || null;

        const [bookings, pendingOffers, activeOngoingEngagements] = await Promise.all([
            BookingModel.find({
                providerId: user._id,
                scheduledDate: { $in: dates },
            })
                .sort({ scheduledDate: 1, scheduledTime: 1, createdAt: 1 })
                .lean(),
            ServiceOfferModel.find({
                providerId: user._id,
                requestedDate: { $in: dates },
                status: "PENDING",
                expiresAt: { $gt: new Date() },
            })
                .sort({ requestedDate: 1, preferredTime: 1, createdAt: -1 })
                .lean(),
            canQueryModel(OngoingEngagementModel)
                ? OngoingEngagementModel.find({
                      providerId: user._id,
                      status: "ACTIVE",
                  })
                      .populate("customerId", "fullName mobile")
                      .lean()
                : Promise.resolve([]),
        ]);

        const offerIds = bookings
            .map((b) => b.offerId)
            .filter((id): id is string => Boolean(id));
        const linkedOffers =
            offerIds.length > 0
                ? await ServiceOfferModel.find({
                      offerId: { $in: offerIds },
                  })
                      .select("offerId distanceKm city")
                      .lean()
                : [];
        const offerByOfferId = new Map(
            linkedOffers.map((o) => [o.offerId, o])
        );

        const PERMITTED_CONTACT_STATUSES = new Set([
            "PROVIDER_ACCEPTED",
            "PROVIDER_EN_ROUTE",
            "PROVIDER_ARRIVED",
            "SERVICE_STARTED",
            "SERVICE_COMPLETED",
            "CUSTOMER_CONFIRMED",
            "PAYMENT_COMPLETED",
            "RATING_COMPLETED",
        ]);
        const ONGOING_STATUSES = new Set([
            "PROVIDER_EN_ROUTE",
            "PROVIDER_ARRIVED",
            "SERVICE_STARTED",
        ]);
        const COMPLETED_STATUSES = new Set([
            "SERVICE_COMPLETED",
            "CUSTOMER_CONFIRMED",
            "PAYMENT_COMPLETED",
            "RATING_COMPLETED",
        ]);

        const authorizedCustomerIds = bookings
            .filter(
                (b) =>
                    b.status !== "CANCELLED" &&
                    PERMITTED_CONTACT_STATUSES.has(String(b.status)) &&
                    b.customerId
            )
            .map((b) => b.customerId);
        const customerUsers =
            authorizedCustomerIds.length > 0
                ? await UserModel.find({ _id: { $in: authorizedCustomerIds } })
                      .select("fullName mobile")
                      .lean()
                : [];
        const customerMap = new Map(
            customerUsers.map((c) => [c._id.toString(), c])
        );

        const shiftStartMins = parseTimeToMinutes(workingStart) ?? 9 * 60;
        const shiftEndMins = parseTimeToMinutes(workingEnd) ?? 18 * 60;
        const breakStartMins = breakStart ? parseTimeToMinutes(breakStart) : null;
        const breakEndMins = breakEnd ? parseTimeToMinutes(breakEnd) : null;
        const hasConfiguredBreak =
            breakStartMins !== null &&
            breakEndMins !== null &&
            breakEndMins > breakStartMins;

        const weeklySchedule = normalizeWeeklySchedule(profile);
        const weeklyMap = new Map(weeklySchedule.map((d) => [d.day, d]));
        const temporaryExceptions = normalizeTemporaryUnavailablePeriods(profile);

        const days = dates.map((dayDate) => {
            const weekday = getWeekdayName(dayDate);
            const dayCfg = weeklyMap.get(weekday);
            const dayStartStr = dayCfg?.startTime || workingStart;
            const dayEndStr = dayCfg?.endTime || workingEnd;
            const dayStartMins = parseTimeToMinutes(dayStartStr) ?? shiftStartMins;
            const dayEndMins = parseTimeToMinutes(dayEndStr) ?? shiftEndMins;
            const isWorkingDay = dayCfg ? dayCfg.enabled : serviceDays.includes(weekday);

            const dayExceptions = temporaryExceptions.filter((ex) => ex.date === dayDate);
            const fullDayException = dayExceptions.find((ex) => ex.fullDay);
            const isVacationDay = Boolean(fullDayException) || temporaryOffDate === dayDate;

            let dayStatus: "ACTIVE" | "DAY_OFF" | "VACATION" | "UNAVAILABLE" =
                "ACTIVE";
            let unavailableReason: string | null = null;
            if (isVacationDay) {
                dayStatus = "VACATION";
                unavailableReason =
                    fullDayException?.reason || "Temporary Vacation / Holiday Mode";
            } else if (!isWorkingDay) {
                dayStatus = "DAY_OFF";
                unavailableReason = `Configured off-day (${weekday})`;
            }

            const dayBookings = bookings.filter(
                (b) => b.scheduledDate === dayDate && b.status !== "CANCELLED"
            );

            const slots: Array<{
                id: string;
                date: string;
                startTime: string;
                endTime: string;
                startMinutes: number;
                endMinutes: number;
                type: "BOOKED" | "ONGOING" | "AVAILABLE" | "BREAK" | "UNAVAILABLE";
                stage?: "UPCOMING" | "ONGOING" | "COMPLETED";
                bookingStatus?: string;
                bookingId?: string;
                engagementId?: string;
                agreedFrequency?: string;
                preferredDays?: string[];
                startDate?: string;
                endDate?: string;
                durationType?: string;
                pricingBasis?: string;
                serviceName?: string;
                category?: string;
                customerName?: string;
                customerPhone?: string | null;
                location?: string;
                contactUnlocked?: boolean;
                distanceKm?: number | null;
                amount?: number;
                reason?: string;
            }> = [];

            const reservedIntervals: Array<{ start: number; end: number }> = [];

            for (const b of dayBookings) {
                const startMins =
                    parseTimeToMinutes(b.scheduledTime) ?? dayStartMins;
                const endMins = startMins + 60;
                reservedIntervals.push({ start: startMins, end: endMins });

                const statusStr = String(b.status || "PROVIDER_ACCEPTED");
                const contactUnlocked =
                    PERMITTED_CONTACT_STATUSES.has(statusStr);
                const stage: "UPCOMING" | "ONGOING" | "COMPLETED" =
                    COMPLETED_STATUSES.has(statusStr)
                        ? "COMPLETED"
                        : ONGOING_STATUSES.has(statusStr)
                          ? "ONGOING"
                          : "UPCOMING";

                const linkedOffer = b.offerId
                    ? offerByOfferId.get(b.offerId)
                    : undefined;
                const cust = b.customerId
                    ? customerMap.get(b.customerId.toString())
                    : undefined;

                slots.push({
                    id: `booking-${b.bookingId}`,
                    date: dayDate,
                    startTime: formatMinutesToLabel(startMins),
                    endTime: formatMinutesToLabel(endMins),
                    startMinutes: startMins,
                    endMinutes: endMins,
                    type: "BOOKED",
                    stage,
                    bookingStatus: statusStr,
                    bookingId: b.bookingId,
                    serviceName: b.serviceName,
                    category: b.category,
                    customerName: contactUnlocked
                        ? cust?.fullName || b.customerName
                        : "Customer",
                    customerPhone: contactUnlocked
                        ? b.customerPhone || cust?.mobile || null
                        : null,
                    location: contactUnlocked
                        ? b.address
                        : linkedOffer?.city ||
                          "Full address shared after acceptance",
                    contactUnlocked,
                    distanceKm:
                        typeof linkedOffer?.distanceKm === "number" &&
                        linkedOffer.distanceKm > 0
                            ? linkedOffer.distanceKm
                            : null,
                    amount: b.amount,
                });
            }

            let ongoingCommitmentsCount = 0;
            for (const eng of activeOngoingEngagements as any[]) {
                const occ = getEngagementOccurrenceForDate(eng, dayDate);
                if (!occ) continue;
                ongoingCommitmentsCount += 1;
                reservedIntervals.push({
                    start: occ.startMinutes,
                    end: occ.endMinutes,
                });

                const custObj =
                    eng.customerId && typeof eng.customerId === "object"
                        ? eng.customerId
                        : null;
                const loc = eng.serviceSnapshot?.location;
                const addressParts = [
                    loc?.addressLine,
                    loc?.locality,
                    loc?.city,
                    loc?.pinCode,
                ].filter(Boolean);

                slots.push({
                    id: `ongoing-${eng.engagementId}-${dayDate}`,
                    date: dayDate,
                    startTime: formatMinutesToLabel(occ.startMinutes),
                    endTime: formatMinutesToLabel(occ.endMinutes),
                    startMinutes: occ.startMinutes,
                    endMinutes: occ.endMinutes,
                    type: "ONGOING",
                    stage: "ONGOING",
                    engagementId: eng.engagementId,
                    agreedFrequency: eng.agreedFrequency,
                    preferredDays: eng.recurringSchedule?.preferredDays || [],
                    startDate: eng.startDate,
                    endDate: eng.endDate,
                    durationType: eng.durationType,
                    pricingBasis: eng.pricingBasis,
                    serviceName:
                        eng.serviceSnapshot?.serviceName || "Ongoing Service",
                    category: eng.serviceSnapshot?.categoryName || "",
                    customerName: custObj?.fullName || "Customer",
                    customerPhone: custObj?.mobile || null,
                    location:
                        addressParts.join(", ") ||
                        loc?.locality ||
                        loc?.city ||
                        "Service address",
                    contactUnlocked: true,
                    amount: eng.agreedPrice,
                });
            }

            let breakPeriodsCount = 0;
            let unavailablePeriodsCount = 0;
            let availableSlotsCount = 0;

            if (dayStatus !== "ACTIVE") {
                if (dayEndMins > dayStartMins) {
                    unavailablePeriodsCount = 1;
                    slots.push({
                        id: `unavail-${dayDate}`,
                        date: dayDate,
                        startTime: formatMinutesToLabel(dayStartMins),
                        endTime: formatMinutesToLabel(dayEndMins),
                        startMinutes: dayStartMins,
                        endMinutes: dayEndMins,
                        type: "UNAVAILABLE",
                        reason: unavailableReason || "Unavailable",
                    });
                }
            } else {
                // Per-weekday configured breaks
                const dayBreaks = dayCfg?.breaks || [];
                for (let idx = 0; idx < dayBreaks.length; idx++) {
                    const brk = dayBreaks[idx];
                    const bs = parseTimeToMinutes(brk.startTime);
                    const be = parseTimeToMinutes(brk.endTime);
                    if (bs !== null && be !== null && be > bs) {
                        reservedIntervals.push({ start: bs, end: be });
                        breakPeriodsCount += 1;
                        slots.push({
                            id: `break-${dayDate}-${idx + 1}`,
                            date: dayDate,
                            startTime: formatMinutesToLabel(bs),
                            endTime: formatMinutesToLabel(be),
                            startMinutes: bs,
                            endMinutes: be,
                            type: "BREAK",
                            reason: brk.label || "Configured Break Interval",
                        });
                    }
                }

                // Partial-day temporary unavailable periods
                for (const ex of dayExceptions.filter((e) => !e.fullDay)) {
                    const es = parseTimeToMinutes(ex.startTime);
                    const ee = parseTimeToMinutes(ex.endTime);
                    if (es !== null && ee !== null && ee > es) {
                        reservedIntervals.push({ start: es, end: ee });
                        unavailablePeriodsCount += 1;
                        slots.push({
                            id: `unavail-${dayDate}-${ex.id}`,
                            date: dayDate,
                            startTime: formatMinutesToLabel(es),
                            endTime: formatMinutesToLabel(ee),
                            startMinutes: es,
                            endMinutes: ee,
                            type: "UNAVAILABLE",
                            reason: ex.reason || "Temporary Unavailable Period",
                        });
                    }
                }

                if (availabilityStatus === "on_break" && dayDate === todayIso) {
                    unavailablePeriodsCount += 1;
                    slots.push({
                        id: `onbreak-${dayDate}`,
                        date: dayDate,
                        startTime: formatMinutesToLabel(dayStartMins),
                        endTime: formatMinutesToLabel(dayEndMins),
                        startMinutes: dayStartMins,
                        endMinutes: dayEndMins,
                        type: "BREAK",
                        reason: "Provider currently marked On Break",
                    });
                } else {
                    for (
                        let cursor = dayStartMins;
                        cursor + 30 <= dayEndMins;
                        cursor += 60
                    ) {
                        const slotEnd = Math.min(cursor + 60, dayEndMins);
                        const overlaps = reservedIntervals.some(
                            (r) => cursor < r.end && slotEnd > r.start
                        );
                        if (!overlaps) {
                            availableSlotsCount += 1;
                            slots.push({
                                id: `open-${dayDate}-${cursor}`,
                                date: dayDate,
                                startTime: formatMinutesToLabel(cursor),
                                endTime: formatMinutesToLabel(slotEnd),
                                startMinutes: cursor,
                                endMinutes: slotEnd,
                                type: "AVAILABLE",
                            });
                        }
                    }
                }
            }

            slots.sort((a, b) => a.startMinutes - b.startMinutes);

            return {
                date: dayDate,
                weekday,
                dayStatus,
                unavailableReason,
                bookedJobsCount: dayBookings.length,
                ongoingCommitmentsCount,
                availableSlotsCount,
                breakPeriodsCount,
                unavailablePeriodsCount,
                slots,
            };
        });

        const formattedPendingOffers = pendingOffers.map((o) => ({
            id: o.offerId,
            serviceName: o.serviceName,
            category: o.category,
            requestedDate: o.requestedDate,
            preferredTime: o.preferredTime,
            urgency: o.urgency,
            locality: o.city || "Locality shared upon acceptance",
            distanceKm:
                typeof o.distanceKm === "number" && o.distanceKm > 0
                    ? o.distanceKm
                    : null,
            budget: typeof o.budget === "number" ? o.budget : null,
            expiresAt: o.expiresAt.toISOString(),
        }));

        const summary = days.reduce(
            (acc, d) => {
                acc.bookedJobsCount += d.bookedJobsCount;
                acc.ongoingCommitmentsCount += d.ongoingCommitmentsCount;
                acc.availableSlotsCount += d.availableSlotsCount;
                acc.breakPeriodsCount += d.breakPeriodsCount;
                acc.unavailablePeriodsCount += d.unavailablePeriodsCount;
                return acc;
            },
            {
                bookedJobsCount: 0,
                ongoingCommitmentsCount: 0,
                availableSlotsCount: 0,
                breakPeriodsCount: 0,
                unavailablePeriodsCount: 0,
                pendingOffersCount: formattedPendingOffers.length,
            }
        );

        const selectedDayCfg =
            view === "daily" ? weeklyMap.get(getWeekdayName(rawDate)) : undefined;
        const effectiveWorkingStart =
            selectedDayCfg?.startTime || workingStart;
        const effectiveWorkingEnd =
            selectedDayCfg?.endTime || workingEnd;
        const effectiveStartMins =
            parseTimeToMinutes(effectiveWorkingStart) ?? shiftStartMins;
        const effectiveEndMins =
            parseTimeToMinutes(effectiveWorkingEnd) ?? shiftEndMins;
        const effectiveBreak =
            selectedDayCfg?.breaks && selectedDayCfg.breaks.length > 0
                ? selectedDayCfg.breaks[0]
                : null;
        const selectedDayActive =
            view === "daily" ? days[0]?.dayStatus === "ACTIVE" : true;

        return {
            view,
            selectedDate: rawDate,
            startDate,
            endDate,
            workingHours: {
                workingStart: effectiveWorkingStart,
                workingEnd: effectiveWorkingEnd,
                breakStart: effectiveBreak ? effectiveBreak.startTime : breakStart,
                breakEnd: effectiveBreak ? effectiveBreak.endTime : breakEnd,
                serviceDays,
                weeklySchedule,
                isAvailable,
                availabilityStatus,
                temporaryOffDate,
                activeWindowHours: selectedDayActive
                    ? Number(
                          Math.max(
                              0,
                              (effectiveEndMins - effectiveStartMins) / 60
                          ).toFixed(1)
                      )
                    : 0,
            },
            summary,
            days,
            pendingOffers: formattedPendingOffers,
        };
    }

    /**
     * Get provider's assigned bookings
     */
    async getBookings(userId: string, filter?: string) {
        const query: Record<string, any> = { providerId: userId };
        if (filter && filter !== "ALL") {
            if (filter === "UPCOMING") {
                query.status = { $in: ["PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED"] };
            } else if (filter === "IN_PROGRESS") {
                query.status = { $in: ["PROVIDER_ARRIVED", "SERVICE_STARTED"] };
            } else if (filter === "COMPLETED") {
                query.status = { $in: ["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"] };
            } else if (filter === "CANCELLED") {
                query.status = "CANCELLED";
            }
        }

        const bookings = await BookingModel.find(query).sort({ scheduledDate: -1, createdAt: -1 });
        const offerIds = bookings
            .map((b: any) => b.offerId)
            .filter((id): id is string => Boolean(id));
        const linkedOffers =
            offerIds.length > 0 &&
            (ServiceOfferModel.db.readyState === 1 || Boolean((ServiceOfferModel.find as any)?.mock))
                ? await ServiceOfferModel.find({ offerId: { $in: offerIds } })
                      .select("offerId formattedAddress placeId latitude longitude locationCoords")
                      .lean()
                : [];
        const offerMap = new Map(linkedOffers.map((o: any) => [String(o.offerId), o]));

        let reviewedIds = new Set<string>();
        if (
            bookings.length > 0 &&
            (CustomerReviewModel.db.readyState === 1 ||
                Boolean((CustomerReviewModel.find as any)?.mock))
        ) {
            const authored = await CustomerReviewModel.find({
                reviewerId: userId,
                reviewerRole: "provider",
            })
                .select("bookingId")
                .lean();
            reviewedIds = new Set(authored.map((r: any) => String(r.bookingId)));
        }

        return bookings.map((b: any) => {
            const plain = typeof b.toObject === "function" ? b.toObject() : b;
            const linked = plain.offerId ? offerMap.get(String(plain.offerId)) : undefined;
            const coords = linked?.locationCoords?.coordinates;
            const lat =
                typeof linked?.latitude === "number"
                    ? linked.latitude
                    : Array.isArray(coords) && coords.length === 2
                      ? Number(coords[1])
                      : null;
            const lng =
                typeof linked?.longitude === "number"
                    ? linked.longitude
                    : Array.isArray(coords) && coords.length === 2
                      ? Number(coords[0])
                      : null;
            return {
                ...sanitizeBookingForNonCustomer(plain),
                formattedAddress: linked?.formattedAddress || plain.address,
                placeId: linked?.placeId || null,
                latitude: lat,
                longitude: lng,
                hasReview: reviewedIds.has(String(plain.bookingId)),
            };
        });
    }

    /**
     * Get authorized job location for an assigned provider booking
     */
    async getBookingLocation(userId: string, bookingId: string) {
        const booking: any = await BookingModel.findOne({
            bookingId,
            providerId: userId,
        }).lean();
        if (!booking) {
            throw new ApiError(
                404,
                "BOOKING_NOT_FOUND",
                "Assigned booking not found for this provider."
            );
        }

        const [linkedOffer, provider]: [any, any] = await Promise.all([
            booking.offerId
                ? ServiceOfferModel.findOne({ offerId: booking.offerId })
                      .select("formattedAddress placeId latitude longitude locationCoords address")
                      .lean()
                : Promise.resolve(null),
            UserModel.findById(userId)
                .select("providerProfile.workingAddress providerProfile.coordinates")
                .lean(),
        ]);

        const destCoords = linkedOffer?.locationCoords?.coordinates;
        const latitude =
            typeof linkedOffer?.latitude === "number"
                ? linkedOffer.latitude
                : Array.isArray(destCoords) && destCoords.length === 2
                  ? Number(destCoords[1])
                  : null;
        const longitude =
            typeof linkedOffer?.longitude === "number"
                ? linkedOffer.longitude
                : Array.isArray(destCoords) && destCoords.length === 2
                  ? Number(destCoords[0])
                  : null;
        const hasCoordinates =
            typeof latitude === "number" &&
            typeof longitude === "number" &&
            Number.isFinite(latitude) &&
            Number.isFinite(longitude) &&
            !(latitude === 0 && longitude === 0);

        const provCoords = provider?.providerProfile?.coordinates?.coordinates;
        const provLat =
            Array.isArray(provCoords) && provCoords.length === 2
                ? Number(provCoords[1])
                : null;
        const provLng =
            Array.isArray(provCoords) && provCoords.length === 2
                ? Number(provCoords[0])
                : null;

        return {
            bookingId: booking.bookingId,
            status: booking.status,
            address: booking.address,
            formattedAddress: linkedOffer?.formattedAddress || booking.address,
            placeId: linkedOffer?.placeId || null,
            latitude: hasCoordinates ? latitude : null,
            longitude: hasCoordinates ? longitude : null,
            hasCoordinates,
            providerWorkingLocation: {
                address: provider?.providerProfile?.workingAddress || null,
                latitude: provLat,
                longitude: provLng,
            },
        };
    }

    /**
     * Compute real driving route & ETA via Google Routes API (or return Google Maps URL fallback)
     */
    async getBookingDirections(
        userId: string,
        bookingId: string,
        payload: {
            originMode: "current" | "working_location";
            originLatitude?: number;
            originLongitude?: number;
        }
    ) {
        const location = await this.getBookingLocation(userId, bookingId);
        const originLat =
            payload.originMode === "current"
                ? payload.originLatitude
                : location.providerWorkingLocation.latitude;
        const originLng =
            payload.originMode === "current"
                ? payload.originLongitude
                : location.providerWorkingLocation.longitude;

        if (
            typeof originLat !== "number" ||
            typeof originLng !== "number" ||
            (originLat === 0 && originLng === 0)
        ) {
            throw new ApiError(
                400,
                "ORIGIN_LOCATION_UNAVAILABLE",
                payload.originMode === "working_location"
                    ? "Your saved working location has no GPS coordinates. Please use Current Location or update Service Area."
                    : "Valid origin coordinates are required."
            );
        }

        const destParam = location.hasCoordinates
            ? `${location.latitude},${location.longitude}`
            : encodeURIComponent(location.formattedAddress || location.address);
        const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destParam}&travelmode=driving`;

        if (!location.hasCoordinates) {
            return {
                routeAvailable: false,
                origin: { latitude: originLat, longitude: originLng },
                destination: {
                    latitude: null,
                    longitude: null,
                    formattedAddress: location.formattedAddress,
                },
                distanceKm: null,
                durationSeconds: null,
                durationText: null,
                encodedPolyline: null,
                googleMapsUrl,
                message:
                    "Destination GPS coordinates are unavailable; use Open in Google Maps to navigate by address.",
            };
        }

        const serverApiKey = env.GOOGLE_MAPS_API_KEY?.trim();
        if (!serverApiKey) {
            return {
                routeAvailable: false,
                origin: { latitude: originLat, longitude: originLng },
                destination: {
                    latitude: location.latitude,
                    longitude: location.longitude,
                    formattedAddress: location.formattedAddress,
                },
                distanceKm: null,
                durationSeconds: null,
                durationText: null,
                encodedPolyline: null,
                googleMapsUrl,
                message:
                    "Server-side Routes API key is not configured. Use Open in Google Maps or browser directions.",
            };
        }

        try {
            const response = await fetch(
                "https://routes.googleapis.com/directions/v2:computeRoutes",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Goog-Api-Key": serverApiKey,
                        "X-Goog-FieldMask":
                            "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
                    },
                    body: JSON.stringify({
                        origin: {
                            location: {
                                latLng: { latitude: originLat, longitude: originLng },
                            },
                        },
                        destination: {
                            location: {
                                latLng: {
                                    latitude: location.latitude,
                                    longitude: location.longitude,
                                },
                            },
                        },
                        travelMode: "DRIVE",
                        routingPreference: "TRAFFIC_AWARE",
                    }),
                }
            );

            if (!response.ok) {
                return {
                    routeAvailable: false,
                    origin: { latitude: originLat, longitude: originLng },
                    destination: {
                        latitude: location.latitude,
                        longitude: location.longitude,
                        formattedAddress: location.formattedAddress,
                    },
                    distanceKm: null,
                    durationSeconds: null,
                    durationText: null,
                    encodedPolyline: null,
                    googleMapsUrl,
                    message:
                        "Google Routes API did not return a route. Use Open in Google Maps to navigate.",
                };
            }

            const data: any = await response.json();
            const route = data?.routes?.[0];
            if (!route || typeof route.distanceMeters !== "number") {
                return {
                    routeAvailable: false,
                    origin: { latitude: originLat, longitude: originLng },
                    destination: {
                        latitude: location.latitude,
                        longitude: location.longitude,
                        formattedAddress: location.formattedAddress,
                    },
                    distanceKm: null,
                    durationSeconds: null,
                    durationText: null,
                    encodedPolyline: null,
                    googleMapsUrl,
                    message: "No driving route found between the selected points.",
                };
            }

            const distanceKm = Math.round((route.distanceMeters / 1000) * 10) / 10;
            const durationSec = parseInt(String(route.duration || "0s").replace("s", ""), 10) || 0;
            const mins = Math.max(1, Math.round(durationSec / 60));
            const durationText =
                mins >= 60 ? `${Math.floor(mins / 60)} hr ${mins % 60} min` : `${mins} min`;

            return {
                routeAvailable: true,
                origin: { latitude: originLat, longitude: originLng },
                destination: {
                    latitude: location.latitude,
                    longitude: location.longitude,
                    formattedAddress: location.formattedAddress,
                },
                distanceKm,
                durationSeconds: durationSec,
                durationText,
                encodedPolyline: route.polyline?.encodedPolyline || null,
                googleMapsUrl,
            };
        } catch {
            return {
                routeAvailable: false,
                origin: { latitude: originLat, longitude: originLng },
                destination: {
                    latitude: location.latitude,
                    longitude: location.longitude,
                    formattedAddress: location.formattedAddress,
                },
                distanceKm: null,
                durationSeconds: null,
                durationText: null,
                encodedPolyline: null,
                googleMapsUrl,
                message:
                    "Unable to reach Google Routes API. Use Open in Google Maps to navigate.",
            };
        }
    }

    /**
     * Update booking lifecycle stage
     */
    async updateBookingStatus(userId: string, bookingId: string, nextStatus: BookingStatus, otp?: string, note?: string) {
        const bookingQuery: any = BookingModel.findOne({ bookingId, providerId: userId });
        let booking: any =
            bookingQuery && typeof bookingQuery.select === "function"
                ? await bookingQuery.select("+startJobOtp.otpHash")
                : await bookingQuery;
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        const currentStatus = String(booking.status || "");
        const now = new Date();

        if (nextStatus === "SERVICE_COMPLETED" && currentStatus !== "SERVICE_STARTED") {
            throw new ApiError(
                409,
                "INVALID_BOOKING_TRANSITION",
                `Work can only be marked done after the service has started (current status: ${booking.status}).`
            );
        }

        if (nextStatus === "PAYMENT_COMPLETED") {
            if (!["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED"].includes(currentStatus)) {
                throw new ApiError(
                    409,
                    "INVALID_BOOKING_TRANSITION",
                    `Work must be marked done before completing payment (current status: ${booking.status}).`
                );
            }
            if (!booking.adminPaymentVerified) {
                throw new ApiError(
                    409,
                    "PAYMENT_NOT_VERIFIED_BY_ADMIN",
                    "Payment must be verified by Admin before you can mark work and payment complete."
                );
            }
        }

        // Validate arrival & generate/resend dynamic start-job OTP
        if (nextStatus === "PROVIDER_ARRIVED") {
            if (
                !["PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED", "PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED"].includes(
                    currentStatus
                )
            ) {
                throw new ApiError(
                    409,
                    "INVALID_BOOKING_TRANSITION",
                    `Cannot mark arrival when booking is in ${booking.status} state.`
                );
            }
            if (!booking.customerId) {
                throw new ApiError(
                    409,
                    "CUSTOMER_NOT_LINKED",
                    "Cannot generate start-job OTP because no customer is linked to this booking."
                );
            }

            const existingOtp = booking.startJobOtp;
            const prevGenCount = Number(existingOtp?.generationCount || 0);
            if (currentStatus === "PROVIDER_ARRIVED" && existingOtp?.lastGeneratedAt) {
                const elapsedMs = now.getTime() - new Date(existingOtp.lastGeneratedAt).getTime();
                if (elapsedMs < START_JOB_OTP_RESEND_COOLDOWN_MS) {
                    const waitSeconds = Math.ceil((START_JOB_OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
                    throw new ApiError(
                        429,
                        "OTP_RESEND_COOLDOWN",
                        `Please wait ${waitSeconds}s before requesting a new start-job OTP.`
                    );
                }
            }
            if (prevGenCount >= START_JOB_OTP_MAX_GENERATIONS) {
                throw new ApiError(
                    429,
                    "OTP_GENERATION_LIMIT_EXCEEDED",
                    "Maximum start-job OTP generation limit reached for this booking. Contact NEXORA Support."
                );
            }

            const { record } = buildStartJobOtpRecord({
                bookingId: booking.bookingId,
                customerId: String(booking.customerId),
                providerId: String(userId),
                previousGenerationCount: prevGenCount,
                now,
            });
            booking.startJobOtp = record;
            booking.serviceOtp = undefined;
        }

        // Strict backend OTP verification before transitioning to SERVICE_STARTED (IN_PROGRESS)
        if (nextStatus === "SERVICE_STARTED") {
            if (currentStatus !== "PROVIDER_ARRIVED") {
                throw new ApiError(
                    409,
                    "INVALID_BOOKING_TRANSITION",
                    `Provider must mark arrival before starting service (current status: ${currentStatus}).`
                );
            }
            const cleanedOtp = typeof otp === "string" ? otp.trim() : "";
            if (!/^\d{4}$/.test(cleanedOtp)) {
                throw new ApiError(
                    400,
                    "OTP_REQUIRED",
                    "Please enter the 4-digit start-job OTP provided by the customer."
                );
            }

            const meta = booking.startJobOtp;
            if (
                !meta ||
                !meta.otpId ||
                !meta.otpHash ||
                meta.usedAt ||
                meta.invalidatedAt ||
                String(meta.providerId) !== String(userId) ||
                String(meta.customerId) !== String(booking.customerId)
            ) {
                throw new ApiError(
                    409,
                    "OTP_INVALIDATED",
                    "No active start-job OTP is available. Please resend the arrival code."
                );
            }

            const expiresAt = new Date(meta.expiresAt);
            if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) {
                throw new ApiError(
                    400,
                    "OTP_EXPIRED",
                    "The start-job OTP has expired. Please resend a new code."
                );
            }

            const currentAttempts = Number(meta.attempts || 0);
            if (currentAttempts >= START_JOB_OTP_MAX_ATTEMPTS) {
                throw new ApiError(
                    429,
                    "OTP_MAX_ATTEMPTS",
                    "Maximum verification attempts exceeded. Please resend a new start-job OTP."
                );
            }

            const candidateHash = hashStartJobOtp({
                otpId: String(meta.otpId),
                bookingId: booking.bookingId,
                customerId: String(booking.customerId),
                providerId: String(userId),
                otp: cleanedOtp,
            });

            if (!safeCompareStartJobOtpHash(String(meta.otpHash), candidateHash)) {
                const updatedAttemptsDoc = await BookingModel.findOneAndUpdate(
                    {
                        bookingId,
                        providerId: userId,
                        "startJobOtp.otpId": meta.otpId,
                        "startJobOtp.usedAt": null,
                        "startJobOtp.invalidatedAt": null,
                    },
                    { $inc: { "startJobOtp.attempts": 1 } },
                    { returnDocument: "after" }
                );
                const nextAttempts = Number((updatedAttemptsDoc as any)?.startJobOtp?.attempts || currentAttempts + 1);
                const remaining = Math.max(0, START_JOB_OTP_MAX_ATTEMPTS - nextAttempts);
                if (remaining === 0) {
                    throw new ApiError(
                        429,
                        "OTP_MAX_ATTEMPTS",
                        "Maximum verification attempts exceeded. Please resend a new start-job OTP."
                    );
                }
                throw new ApiError(
                    400,
                    "INVALID_OTP",
                    `The customer start-job OTP entered is incorrect. ${remaining} attempt(s) remaining.`
                );
            }

            // Atomic consumption: prevents concurrent requests from reusing the same OTP
            const consumed = await BookingModel.findOneAndUpdate(
                {
                    bookingId,
                    providerId: userId,
                    status: "PROVIDER_ARRIVED",
                    "startJobOtp.otpId": meta.otpId,
                    "startJobOtp.usedAt": null,
                    "startJobOtp.invalidatedAt": null,
                    "startJobOtp.expiresAt": { $gt: now },
                    "startJobOtp.attempts": { $lt: START_JOB_OTP_MAX_ATTEMPTS },
                },
                {
                    $set: {
                        status: "SERVICE_STARTED",
                        "startJobOtp.usedAt": now,
                    },
                    $push: {
                        timeline: {
                            status: "SERVICE_STARTED",
                            timestamp: now,
                            note: note || "Customer OTP verified on-site. Job in progress.",
                        },
                    },
                },
                { returnDocument: "after" }
            );
            if (!consumed) {
                throw new ApiError(
                    409,
                    "OTP_ALREADY_USED",
                    "This start-job OTP has already been used, expired, or invalidated."
                );
            }
            booking = consumed;
        } else {
            if (
                nextStatus === "CANCELLED" &&
                booking.startJobOtp?.otpId &&
                !booking.startJobOtp.usedAt &&
                !booking.startJobOtp.invalidatedAt
            ) {
                booking.startJobOtp.invalidatedAt = now;
                booking.startJobOtp.invalidationReason = "BOOKING_CANCELLED";
            }
            booking.status = nextStatus;
            const isResendArrival =
                nextStatus === "PROVIDER_ARRIVED" && currentStatus === "PROVIDER_ARRIVED";
            booking.timeline.push({
                status: nextStatus,
                timestamp: now,
                note:
                    note ||
                    (isResendArrival
                        ? "New start-job OTP generated and sent to customer."
                        : nextStatus === "PAYMENT_COMPLETED"
                          ? "Work and payment marked complete by provider after Admin verification."
                          : `Status updated to ${nextStatus}`),
            });

            if (nextStatus === "PAYMENT_COMPLETED") {
                booking.paymentStatus = "PAID";
                booking.paidAt = booking.paidAt || now;
            }

            await booking.save();

            if (nextStatus === "PAYMENT_COMPLETED" && booking.offerId) {
                await ServiceOfferModel.updateOne(
                    { offerId: booking.offerId },
                    { $set: { dispatchStatus: "COMPLETED" } }
                ).catch(() => {});
            }
        }

        emitProviderScheduleUpdated(userId, {
            reason: nextStatus === "CANCELLED" ? "BOOKING_CANCELLED" : "BOOKING_STATUS_CHANGED",
            bookingId: booking.bookingId,
            scheduledDate: booking.scheduledDate,
            updatedAt: new Date().toISOString(),
        });

        if (nextStatus === "PROVIDER_ARRIVED") {
            emitChatEnded({
                conversationId: `CONV-${booking.bookingId}`,
                bookingId: booking.bookingId,
                reason: "Chat ended when the provider arrived at the customer's location.",
                customerId: booking.customerId ? String(booking.customerId) : undefined,
                providerId: booking.providerId ? String(booking.providerId) : undefined,
            });
            await archiveBookingChatProof(booking).catch((err: unknown) => {
                console.warn(
                    `[ChatProof] Failed to archive chat photo for ${booking.bookingId}:`,
                    err instanceof Error ? err.message : err
                );
            });
        }

        if (booking.customerId) {
            const eventMap: Record<
                string,
                | "PROVIDER_ARRIVED"
                | "SERVICE_COMPLETED"
                | "PAYMENT_COMPLETED"
                | "BOOKING_CANCELLED"
                | undefined
            > = {
                PROVIDER_ARRIVED: "PROVIDER_ARRIVED",
                SERVICE_COMPLETED: "SERVICE_COMPLETED",
                PAYMENT_COMPLETED: "PAYMENT_COMPLETED",
                CANCELLED: "BOOKING_CANCELLED",
            };
            const emailEventType = eventMap[nextStatus];
            const isArrivalNotice = nextStatus === "PROVIDER_ARRIVED";
            await createCustomerNotification(
                booking.customerId,
                "BOOKING",
                isArrivalNotice
                    ? `Provider Arrived: ${booking.bookingId}`
                    : `Booking ${booking.bookingId}: ${nextStatus.replace(/_/g, " ")}`,
                isArrivalNotice
                    ? `Your provider has arrived for ${booking.serviceName}. Open My Bookings to view your 4-digit start-job security code and share it to allow work to begin.`
                    : note ||
                          `Status for ${booking.serviceName} updated to ${nextStatus.replace(/_/g, " ")}.`,
                `/customer/bookings/${booking.bookingId}`,
                emailEventType
                    ? {
                          emailEventType,
                          idempotencyKey:
                              isArrivalNotice && booking.startJobOtp?.otpId
                                  ? `booking-${booking.bookingId}-arrived-${booking.startJobOtp.otpId}`
                                  : `booking-${booking.bookingId}-${nextStatus}`,
                      }
                    : undefined
            );
        }

        return sanitizeBookingForNonCustomer(
            typeof booking?.toObject === "function" ? booking.toObject() : booking
        );
    }

    /**
     * Get financial earnings summary & settlement ledger
     */
    async getEarnings(userId: string) {
        const user = await UserModel.findById(userId);
        const bookings = await BookingModel.find({
            providerId: userId,
            status: { $in: ["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"] },
        }).sort({ createdAt: -1 });

        const providerProfile = (user?.providerProfile || {}) as any;
        const totalGross = bookings.reduce((sum, b) => sum + (b.amount || 0), 0);
        const prefs = await getPlatformPreferences().catch(() => null);
        const commissionRate = prefs?.commission?.standardCommissionPercent ?? PLATFORM_COMMISSION_PERCENT;
        const commissionTotal = Math.round((totalGross * commissionRate) / 100);
        const netEarnings = totalGross - commissionTotal;
        const now = Date.now();
        const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
        const monthAgo = now - 30 * 24 * 60 * 60 * 1000;
        const weekNet = bookings
            .filter((b) => b.createdAt && new Date(b.createdAt).getTime() >= weekAgo)
            .reduce((sum, b) => sum + (b.providerNet ?? Math.round((b.amount || 0) * (1 - commissionRate / 100))), 0);
        const monthNet = bookings
            .filter((b) => b.createdAt && new Date(b.createdAt).getTime() >= monthAgo)
            .reduce((sum, b) => sum + (b.providerNet ?? Math.round((b.amount || 0) * (1 - commissionRate / 100))), 0);
        const pendingAmount = bookings
            .filter((b) => b.paymentStatus !== "PAID")
            .reduce((sum, b) => sum + (b.providerNet ?? 0), 0);

        return {
            totalEarnings: `₹${netEarnings.toLocaleString("en-IN")}`,
            grossVolume: `₹${totalGross.toLocaleString("en-IN")}`,
            platformCommission: `₹${commissionTotal.toLocaleString("en-IN")} (${commissionRate}%)`,
            monthEarnings: `₹${monthNet.toLocaleString("en-IN")}`,
            weekEarnings: `₹${weekNet.toLocaleString("en-IN")}`,
            pendingSettlements: `₹${pendingAmount.toLocaleString("en-IN")}`,
            completedSettlements: `₹${Math.max(0, netEarnings - pendingAmount).toLocaleString("en-IN")}`,
            settlementCycle: "Every Tuesday & Friday via Bank IMPS",
            bankDetails: {
                accountName: providerProfile.bankAccountName || user?.fullName || "",
                accountLast4: providerProfile.bankAccountLast4 || "",
                ifsc: providerProfile.bankIfsc || "",
                bankName: providerProfile.bankName || "",
            },
            recentTransactions: bookings.slice(0, 20).map((b) => ({
                id: b._id?.toString?.() || b.bookingId,
                bookingId: b.bookingId,
                date: b.scheduledDate || "",
                customerName: b.customerName,
                service: b.serviceName,
                grossAmount: b.amount || 0,
                commissionFee: b.commission || 0,
                netPayout: b.providerNet || 0,
                status: b.paymentStatus === "PAID" ? "SETTLED" : "PENDING_DISBURSEMENT",
                payoutMethod: b.paymentMethod || "CASH",
            })),
        };
    }

    /**
     * Get in-app notifications
     */
    async getNotifications(userId: string) {
        return ProviderNotificationModel.find({ recipientId: userId }).sort({ createdAt: -1 }).limit(30);
    }

    /**
     * Mark notification read
     */
    async markNotificationRead(userId: string, notificationId?: string) {
        if (notificationId) {
            await ProviderNotificationModel.updateOne(
                { _id: notificationId, recipientId: userId },
                { $set: { read: true } }
            );
        } else {
            await ProviderNotificationModel.updateMany(
                { recipientId: userId },
                { $set: { read: true } }
            );
        }
        return { success: true };
    }

    /**
     * Create help & support grievance ticket
     */
    async createSupportTicket(
        userId: string,
        data: {
            category: "PAYMENT_DISPUTE" | "CUSTOMER_ISSUE" | "KYC_INQUIRY" | "APP_ISSUE" | "SAFETY_REPORT";
            subject: string;
            description: string;
        },
        files: Express.Multer.File[] = []
    ) {
        return supportTicketService.createTicket(userId, "provider", data, files);
    }

    /**
     * Get provider support tickets
     */
    async getSupportTickets(userId: string) {
        return supportTicketService.getUserTickets(userId);
    }

    async getSupportTicketMessages(userId: string, ticketId: string) {
        return supportTicketService.getTicketMessages(ticketId, userId, "provider");
    }

    async sendSupportTicketMessage(
        userId: string,
        ticketId: string,
        senderName: string | undefined,
        text: string,
        files: Express.Multer.File[] = []
    ) {
        return supportTicketService.sendTicketMessage(
            ticketId,
            userId,
            "provider",
            senderName,
            text,
            files
        );
    }
}

export const providerService = new ProviderService();

const ALL_WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
] as const;

export interface NormalizedWeekdaySchedule {
    day: string;
    enabled: boolean;
    startTime: string;
    endTime: string;
    breaks: Array<{ id: string; startTime: string; endTime: string; label: string }>;
}

export interface NormalizedTemporaryException {
    id: string;
    date: string;
    fullDay: boolean;
    startTime?: string;
    endTime?: string;
    reason: string;
}

export function normalizeWeeklySchedule(profile: any): NormalizedWeekdaySchedule[] {
    const existing: any[] = Array.isArray(profile?.weeklySchedule) ? profile.weeklySchedule : [];
    const existingMap = new Map(existing.map((e) => [e.day, e]));
    const fallbackStart = profile?.workingStart || "09:00";
    const fallbackEnd = profile?.workingEnd || "18:00";
    const fallbackDays = new Set<string>(
        Array.isArray(profile?.serviceDays)
            ? profile.serviceDays
            : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    );
    const fallbackBreaks =
        profile?.breakStart && profile?.breakEnd
            ? [
                  {
                      id: "default-break",
                      startTime: String(profile.breakStart),
                      endTime: String(profile.breakEnd),
                      label: "Break",
                  },
              ]
            : [];

    return ALL_WEEKDAYS.map((day) => {
        const entry = existingMap.get(day);
        if (entry) {
            return {
                day,
                enabled: entry.enabled !== false,
                startTime: entry.startTime || fallbackStart,
                endTime: entry.endTime || fallbackEnd,
                breaks: Array.isArray(entry.breaks)
                    ? entry.breaks.map((b: any, i: number) => ({
                          id: b.id || `brk-${day.toLowerCase()}-${i + 1}`,
                          startTime: String(b.startTime),
                          endTime: String(b.endTime),
                          label: b.label || "Break",
                      }))
                    : [],
            };
        }
        return {
            day,
            enabled: fallbackDays.has(day),
            startTime: fallbackStart,
            endTime: fallbackEnd,
            breaks: fallbackBreaks.map((b) => ({ ...b })),
        };
    });
}

export function normalizeTemporaryUnavailablePeriods(profile: any): NormalizedTemporaryException[] {
    const list: any[] = Array.isArray(profile?.temporaryUnavailablePeriods)
        ? profile.temporaryUnavailablePeriods
        : [];
    const normalized: NormalizedTemporaryException[] = list.map((ex, i) => ({
        id: ex.id || `exc-${ex.date}-${i + 1}`,
        date: String(ex.date),
        fullDay: ex.fullDay !== false,
        startTime: ex.fullDay === false ? ex.startTime || undefined : undefined,
        endTime: ex.fullDay === false ? ex.endTime || undefined : undefined,
        reason: ex.reason || "Temporary Unavailable",
    }));

    if (
        profile?.temporaryOffDate &&
        !normalized.some((ex) => ex.date === profile.temporaryOffDate && ex.fullDay)
    ) {
        normalized.push({
            id: "legacy-vacation-off",
            date: String(profile.temporaryOffDate),
            fullDay: true,
            reason: "Temporary Vacation / Holiday Mode",
        });
    }
    return normalized;
}

export function isProviderAvailableForSlot(
    providerProfile: any,
    requestedDate?: string,
    preferredTime?: string,
    urgency?: string
): boolean {
    if (!requestedDate || !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
        return true;
    }

    const exceptions = normalizeTemporaryUnavailablePeriods(providerProfile);
    const slotStart = parseTimeToMinutes(preferredTime);
    const slotEnd = slotStart !== null ? slotStart + 60 : null;

    for (const ex of exceptions) {
        if (ex.date !== requestedDate) continue;
        if (ex.fullDay) return false;
        if (slotStart !== null && slotEnd !== null) {
            const es = parseTimeToMinutes(ex.startTime);
            const ee = parseTimeToMinutes(ex.endTime);
            if (es !== null && ee !== null && es < slotEnd && ee > slotStart) {
                return false;
            }
        }
    }

    const hasExplicitWeekly =
        Array.isArray(providerProfile?.weeklySchedule) &&
        providerProfile.weeklySchedule.length > 0;
    const hasExplicitDays =
        Array.isArray(providerProfile?.serviceDays) &&
        providerProfile.serviceDays.length > 0;

    if (!hasExplicitWeekly && !hasExplicitDays) {
        return true;
    }

    const weekly = normalizeWeeklySchedule(providerProfile);
    const weekday = getWeekdayName(requestedDate);
    const dayCfg = weekly.find((d) => d.day === weekday);
    if (!dayCfg || !dayCfg.enabled) {
        return false;
    }

    if (urgency !== "IMMEDIATE" && slotStart !== null && slotEnd !== null) {
        const ws = parseTimeToMinutes(dayCfg.startTime);
        const we = parseTimeToMinutes(dayCfg.endTime);
        if (ws !== null && we !== null && (slotStart < ws || slotEnd > we)) {
            return false;
        }
        for (const brk of dayCfg.breaks) {
            const bs = parseTimeToMinutes(brk.startTime);
            const be = parseTimeToMinutes(brk.endTime);
            if (bs !== null && be !== null && bs < slotEnd && be > slotStart) {
                return false;
            }
        }
    }

    return true;
}

async function findConflictingBooking(
    providerId: any,
    scheduledDate?: string,
    scheduledTime?: string,
    excludeBookingId?: string,
    session?: mongoose.ClientSession
) {
    if (!scheduledDate) return null;
    if (
        BookingModel.db.readyState !== 1 &&
        !(BookingModel.find as any)?.mock
    ) {
        return null;
    }
    const slotStart = parseTimeToMinutes(scheduledTime) ?? 9 * 60;
    const slotEnd = slotStart + 60;

    const query = BookingModel.find({
        providerId,
        scheduledDate,
        status: {
            $nin: [
                "CANCELLED",
                "SERVICE_COMPLETED",
                "CUSTOMER_CONFIRMED",
                "PAYMENT_COMPLETED",
                "RATING_COMPLETED",
            ],
        },
        ...(excludeBookingId ? { bookingId: { $ne: excludeBookingId } } : {}),
    })
        .select("bookingId serviceName scheduledDate scheduledTime status")
        .lean();

    if (session) {
        query.session(session);
    }

    const existing = await query;
    for (const b of existing) {
        const bs = parseTimeToMinutes(b.scheduledTime) ?? 9 * 60;
        const be = bs + 60;
        if (bs < slotEnd && be > slotStart) {
            return b;
        }
    }
    return null;
}

function getKolkataTodayIso(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

function getWeekdayName(isoDate: string): string {
    const names = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
    ];
    const d = new Date(`${isoDate}T00:00:00Z`);
    return names[d.getUTCDay()] || "Monday";
}

function getWeekDates(isoDate: string): string[] {
    const d = new Date(`${isoDate}T00:00:00Z`);
    const day = d.getUTCDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(d.getTime() + diffToMonday * 86_400_000);
    return Array.from({ length: 7 }, (_, i) =>
        new Date(monday.getTime() + i * 86_400_000).toISOString().slice(0, 10)
    );
}

function parseTimeToMinutes(raw?: string | null): number | null {
    if (!raw || typeof raw !== "string") return null;
    const cleaned = raw.trim().toUpperCase();
    const ampmMatch = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (ampmMatch) {
        let h = Number(ampmMatch[1]);
        const m = Number(ampmMatch[2]);
        const meridiem = ampmMatch[3];
        if (meridiem === "PM" && h < 12) h += 12;
        if (meridiem === "AM" && h === 12) h = 0;
        if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
    }
    const hmMatch = cleaned.match(/^(\d{1,2}):(\d{2})/);
    if (hmMatch) {
        const h = Number(hmMatch[1]);
        const m = Number(hmMatch[2]);
        if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
    }
    return null;
}

function formatMinutesToLabel(totalMinutes: number): string {
    const mins = ((totalMinutes % 1440) + 1440) % 1440;
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}
