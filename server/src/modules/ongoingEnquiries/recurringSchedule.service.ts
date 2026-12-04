import type mongoose from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { BookingModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { ServiceCategoryModel } from "../categories/category.model.js";
import { OngoingEngagementModel } from "./ongoingEngagement.model.js";

export const BUSINESS_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_ONE_TIME_DURATION_MINUTES = 60;

export function parseEstimatedDurationMinutes(raw?: string | null): number | null {
    if (!raw || typeof raw !== "string") return null;
    const text = raw.trim().toLowerCase();
    if (!text) return null;

    if (text.includes("half to full day") || text.includes("full day")) {
        return 480;
    }
    if (text.includes("half day")) {
        return 240;
    }

    const hourMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:-|to)?\s*(\d+(?:\.\d+)?)?\s*(?:hour|hours|hr|hrs)\b/);
    if (hourMatch) {
        const val = Number(hourMatch[2] || hourMatch[1]);
        if (Number.isFinite(val) && val > 0) {
            return Math.min(720, Math.round(val * 60));
        }
    }

    const minMatch = text.match(/(\d+)\s*(?:-|to)?\s*(\d+)?\s*(?:min|mins|minute|minutes)\b/);
    if (minMatch) {
        const val = Number(minMatch[2] || minMatch[1]);
        if (Number.isFinite(val) && val > 0) {
            return Math.min(720, Math.round(val));
        }
    }

    return null;
}

export async function resolveOneTimeServiceDurationMinutes(
    params: {
        durationMinutes?: number;
        serviceName?: string | null;
        category?: string | null;
    },
    session?: mongoose.ClientSession
): Promise<number> {
    if (typeof params.durationMinutes === "number" && params.durationMinutes > 0) {
        return Math.min(720, Math.round(params.durationMinutes));
    }

    const serviceName = String(params.serviceName || "").trim();
    if (serviceName && canQueryModel(ServiceCategoryModel)) {
        const query = ServiceCategoryModel.findOne({
            "subcategories.services.name": new RegExp(
                `^${serviceName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                "i"
            ),
        })
            .select("subcategories.services.name subcategories.services.estimatedDuration")
            .session(session || null);
        const catDoc: any = typeof (query as any)?.lean === "function" ? await (query as any).lean() : await query;
        if (catDoc?.subcategories) {
            const lowerTarget = serviceName.toLowerCase();
            for (const sub of catDoc.subcategories) {
                for (const svc of sub.services || []) {
                    if (String(svc.name || "").trim().toLowerCase() === lowerTarget) {
                        const parsed = parseEstimatedDurationMinutes(svc.estimatedDuration);
                        if (parsed) return parsed;
                    }
                }
            }
        }
    }

    return DEFAULT_ONE_TIME_DURATION_MINUTES;
}

export function canQueryModel(model: {
    db?: { readyState?: number };
    find?: unknown;
    findById?: unknown;
}): boolean {
    if (model.db?.readyState === 1) return true;
    if ((model.find as any)?.mock || (model.findById as any)?.mock) return true;
    return false;
}

const NON_BLOCKING_BOOKING_STATUSES = [
    "CANCELLED",
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
];

export function getKolkataTodayIso(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: BUSINESS_TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(now);
}

export function getKolkataWeekday(ymd: string): string {
    const dt = new Date(`${ymd}T12:00:00+05:30`);
    return new Intl.DateTimeFormat("en-US", {
        timeZone: BUSINESS_TIMEZONE,
        weekday: "long",
    }).format(dt);
}

export function addDaysIso(ymd: string, deltaDays: number): string {
    const dt = new Date(`${ymd}T00:00:00Z`);
    const next = new Date(dt.getTime() + deltaDays * 86_400_000);
    return next.toISOString().slice(0, 10);
}

export function daysBetweenIso(startYmd: string, endYmd: string): number {
    const a = new Date(`${startYmd}T00:00:00Z`).getTime();
    const b = new Date(`${endYmd}T00:00:00Z`).getTime();
    return Math.round((b - a) / 86_400_000);
}

export function parseTimeToMinutes(raw?: string | null): number | null {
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
        return null;
    }
    const h24Match = cleaned.match(/^(\d{1,2}):(\d{2})$/);
    if (h24Match) {
        const h = Number(h24Match[1]);
        const m = Number(h24Match[2]);
        if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
    }
    return null;
}

export function formatMinutesTo24h(mins: number): string {
    const h = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatMinutesToLabel(mins: number): string {
    const h24 = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

export function parseTimeWindow(
    windowRaw?: string | null,
    startTimeExplicit?: string | null,
    endTimeExplicit?: string | null,
    durationMinutes?: number | null
): { startMinutes: number; endMinutes: number; startTime: string; endTime: string } | null {
    const sExp = parseTimeToMinutes(startTimeExplicit);
    const eExp = parseTimeToMinutes(endTimeExplicit);
    if (sExp !== null && eExp !== null && eExp > sExp) {
        return {
            startMinutes: sExp,
            endMinutes: eExp,
            startTime: formatMinutesTo24h(sExp),
            endTime: formatMinutesTo24h(eExp),
        };
    }

    if (!windowRaw || typeof windowRaw !== "string") return null;
    const parts = windowRaw.split(/\s*[-–to]+\s*/i).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
        const s = parseTimeToMinutes(parts[0]);
        const e = parseTimeToMinutes(parts[1]);
        if (s !== null && e !== null && e > s) {
            return {
                startMinutes: s,
                endMinutes: e,
                startTime: formatMinutesTo24h(s),
                endTime: formatMinutesTo24h(e),
            };
        }
    }

    const single = parseTimeToMinutes(windowRaw);
    if (single !== null) {
        const dur = typeof durationMinutes === "number" && durationMinutes >= 15 ? durationMinutes : 60;
        const end = Math.min(24 * 60, single + dur);
        if (end > single) {
            return {
                startMinutes: single,
                endMinutes: end,
                startTime: formatMinutesTo24h(single),
                endTime: formatMinutesTo24h(end),
            };
        }
    }

    return null;
}

export interface RecurringCommitmentLike {
    engagementId?: string;
    _id?: any;
    status?: string;
    agreedFrequency: "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";
    durationType: "FIXED" | "INDEFINITE";
    startDate: string;
    endDate?: string;
    effectiveTerminationDate?: string;
    recurringSchedule?: {
        preferredDays?: string[];
        preferredTimeWindow?: string;
        startTime?: string;
        endTime?: string;
        timezone?: string;
        monthlyDayOfMonth?: number;
        customIntervalDays?: number;
        customDates?: string[];
        expectedDurationPerVisitMinutes?: number;
    };
}

function getDaysInMonth(year: number, month1To12: number): number {
    return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

export function doesCommitmentOccurOnDate(
    commitment: RecurringCommitmentLike,
    ymd: string
): boolean {
    if (commitment.status && commitment.status !== "ACTIVE") return false;
    if (!commitment.startDate || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
    if (ymd < commitment.startDate) return false;
    if (
        commitment.durationType === "FIXED" &&
        commitment.endDate &&
        ymd > commitment.endDate
    ) {
        return false;
    }
    if (
        commitment.effectiveTerminationDate &&
        ymd >= commitment.effectiveTerminationDate
    ) {
        return false;
    }

    const rs = commitment.recurringSchedule || {};
    const preferredDays = Array.isArray(rs.preferredDays) ? rs.preferredDays : [];
    const weekday = getKolkataWeekday(ymd);

    switch (commitment.agreedFrequency) {
        case "DAILY": {
            if (preferredDays.length > 0) {
                return preferredDays.includes(weekday);
            }
            return true;
        }
        case "WEEKLY": {
            const targetDays =
                preferredDays.length > 0
                    ? preferredDays
                    : [getKolkataWeekday(commitment.startDate)];
            return targetDays.includes(weekday);
        }
        case "MONTHLY": {
            const targetDom =
                rs.monthlyDayOfMonth ?? Number(commitment.startDate.slice(8, 10));
            const [yStr, mStr, dStr] = ymd.split("-");
            const maxDom = getDaysInMonth(Number(yStr), Number(mStr));
            const effectiveTarget = Math.min(targetDom, maxDom);
            return Number(dStr) === effectiveTarget;
        }
        case "CUSTOM": {
            if (Array.isArray(rs.customDates) && rs.customDates.length > 0) {
                return rs.customDates.includes(ymd);
            }
            if (typeof rs.customIntervalDays === "number" && rs.customIntervalDays >= 1) {
                const diff = daysBetweenIso(commitment.startDate, ymd);
                return diff >= 0 && diff % rs.customIntervalDays === 0;
            }
            if (preferredDays.length > 0) {
                return preferredDays.includes(weekday);
            }
            return ymd === commitment.startDate;
        }
        default:
            return false;
    }
}

export function getEngagementOccurrenceForDate(
    commitment: RecurringCommitmentLike,
    ymd: string
): { startMinutes: number; endMinutes: number; startTime: string; endTime: string } | null {
    if (!doesCommitmentOccurOnDate(commitment, ymd)) return null;
    const rs = commitment.recurringSchedule || {};
    return parseTimeWindow(
        rs.preferredTimeWindow,
        rs.startTime,
        rs.endTime,
        rs.expectedDurationPerVisitMinutes
    );
}

export function intervalsOverlap(
    s1: number,
    e1: number,
    s2: number,
    e2: number
): boolean {
    return s1 < e2 && e1 > s2;
}

export interface ConflictCheckResult {
    hasConflict: boolean;
    conflictType?: "BOOKING" | "ONGOING_ENGAGEMENT" | "AVAILABILITY";
    conflictId?: string;
    conflictDate?: string;
    reason?: string;
}

function checkAvailabilityExceptionsOnDate(
    providerProfile: any,
    ymd: string,
    startMinutes: number,
    endMinutes: number
): string | null {
    if (!providerProfile) return null;
    if (providerProfile.temporaryOffDate === ymd) {
        return `Provider marked ${ymd} as temporarily unavailable.`;
    }
    const exceptions = Array.isArray(providerProfile.temporaryUnavailablePeriods)
        ? providerProfile.temporaryUnavailablePeriods
        : [];
    for (const ex of exceptions) {
        if (ex.date !== ymd) continue;
        if (ex.fullDay !== false) {
            return `Provider has a full-day unavailability exception on ${ymd}.`;
        }
        const exStart = parseTimeToMinutes(ex.startTime);
        const exEnd = parseTimeToMinutes(ex.endTime);
        if (
            exStart !== null &&
            exEnd !== null &&
            intervalsOverlap(startMinutes, endMinutes, exStart, exEnd)
        ) {
            return `Provider is unavailable on ${ymd} during ${ex.startTime}–${ex.endTime}.`;
        }
    }

    const weeklySchedule = Array.isArray(providerProfile.weeklySchedule)
        ? providerProfile.weeklySchedule
        : [];
    if (weeklySchedule.length > 0) {
        const weekday = getKolkataWeekday(ymd);
        const dayCfg = weeklySchedule.find((d: any) => d.day === weekday);
        if (dayCfg) {
            if (!dayCfg.enabled) {
                return `${weekday} is configured as an off-day for this provider.`;
            }
            const ws = parseTimeToMinutes(dayCfg.startTime);
            const we = parseTimeToMinutes(dayCfg.endTime);
            if (ws !== null && we !== null && (startMinutes < ws || endMinutes > we)) {
                return `Requested time falls outside provider's ${weekday} working hours (${dayCfg.startTime}–${dayCfg.endTime}).`;
            }
            for (const brk of dayCfg.breaks || []) {
                const bs = parseTimeToMinutes(brk.startTime);
                const be = parseTimeToMinutes(brk.endTime);
                if (bs !== null && be !== null && intervalsOverlap(startMinutes, endMinutes, bs, be)) {
                    return `Requested time overlaps provider's break on ${weekday} (${brk.startTime}–${brk.endTime}).`;
                }
            }
        }
    }

    return null;
}

export async function checkOneTimeSlotConflicts(
    params: {
        providerId: any;
        scheduledDate: string;
        scheduledTime: string;
        durationMinutes?: number;
        serviceName?: string;
        category?: string;
        excludeBookingId?: string;
    },
    session?: mongoose.ClientSession
): Promise<ConflictCheckResult> {
    const startMins = parseTimeToMinutes(params.scheduledTime) ?? 9 * 60;
    const resolvedDuration = await resolveOneTimeServiceDurationMinutes(
        {
            durationMinutes: params.durationMinutes,
            serviceName: params.serviceName,
            category: params.category,
        },
        session
    );
    const endMins = startMins + resolvedDuration;

    const bookingQuery: Record<string, any> = {
        providerId: params.providerId,
        scheduledDate: params.scheduledDate,
        status: { $nin: NON_BLOCKING_BOOKING_STATUSES },
    };
    if (params.excludeBookingId) {
        bookingQuery.bookingId = { $ne: params.excludeBookingId };
    }

    let existingBookings: any[] = [];
    if (canQueryModel(BookingModel)) {
        const q: any = BookingModel.find(
            bookingQuery,
            null,
            session ? { session } : undefined
        );
        const resolved = typeof q?.lean === "function" ? await q.lean() : await q;
        existingBookings = Array.isArray(resolved) ? resolved : [];
    }

    for (const b of existingBookings) {
        const bs = parseTimeToMinutes((b as any).scheduledTime) ?? 9 * 60;
        const bDuration = await resolveOneTimeServiceDurationMinutes(
            {
                durationMinutes: (b as any).durationMinutes,
                serviceName: (b as any).serviceName,
                category: (b as any).category,
            },
            session
        );
        const be = bs + bDuration;
        if (intervalsOverlap(startMins, endMins, bs, be)) {
            return {
                hasConflict: true,
                conflictType: "BOOKING",
                conflictId: (b as any).bookingId,
                conflictDate: params.scheduledDate,
                reason: `Schedule conflict: Booking ${(b as any).bookingId} is already confirmed for ${params.scheduledDate} at ${(b as any).scheduledTime}.`,
            };
        }
    }

    const activeEngagements = canQueryModel(OngoingEngagementModel)
        ? await OngoingEngagementModel.find(
              {
                  providerId: params.providerId,
                  status: "ACTIVE",
              },
              null,
              session ? { session } : undefined
          ).lean()
        : [];

    for (const eng of activeEngagements) {
        const occ = getEngagementOccurrenceForDate(
            eng as unknown as RecurringCommitmentLike,
            params.scheduledDate
        );
        if (occ && intervalsOverlap(startMins, endMins, occ.startMinutes, occ.endMinutes)) {
            return {
                hasConflict: true,
                conflictType: "ONGOING_ENGAGEMENT",
                conflictId: (eng as any).engagementId,
                conflictDate: params.scheduledDate,
                reason: `Schedule conflict with active ongoing engagement ${(eng as any).engagementId} (${(eng as any).serviceSnapshot?.serviceName || "Recurring service"}) on ${params.scheduledDate} (${occ.startTime}–${occ.endTime}).`,
            };
        }
    }

    return { hasConflict: false };
}

export async function checkRecurringCommitmentConflicts(
    params: {
        providerId: any;
        commitment: RecurringCommitmentLike;
        excludeEngagementId?: string;
    },
    session?: mongoose.ClientSession
): Promise<ConflictCheckResult> {
    const customInterval = params.commitment.recurringSchedule?.customIntervalDays;
    if (customInterval !== undefined && customInterval !== null) {
        if (!Number.isInteger(customInterval) || customInterval < 1 || customInterval > 365) {
            throw new ApiError(
                400,
                "VALIDATION_ERROR",
                "customIntervalDays must be a whole number between 1 and 365 days."
            );
        }
    }

    const window = parseTimeWindow(
        params.commitment.recurringSchedule?.preferredTimeWindow,
        params.commitment.recurringSchedule?.startTime,
        params.commitment.recurringSchedule?.endTime,
        params.commitment.recurringSchedule?.expectedDurationPerVisitMinutes
    );

    if (!window) {
        return {
            hasConflict: true,
            conflictType: "AVAILABILITY",
            reason: "Recurring schedule lacks a valid start and end time window to verify conflicts.",
        };
    }

    const todayIso = getKolkataTodayIso();
    const horizonStart =
        params.commitment.startDate > todayIso ? params.commitment.startDate : todayIso;
    // Full 4-year Gregorian leap cycle (1461 days) for INDEFINITE commitments so
    // Feb 29 leap-year clamping, MONTHLY 29/30/31, WEEKLY, DAILY, and CUSTOM intervals
    // up to 365 days are evaluated across a complete cycle.
    const horizonEnd =
        params.commitment.durationType === "FIXED" && params.commitment.endDate
            ? params.commitment.endDate
            : addDaysIso(horizonStart, 1460);

    // 1. Check against ALL future confirmed one-time bookings (uncapped beyond 730 days)
    const existingBookings = canQueryModel(BookingModel)
        ? await BookingModel.find({
              providerId: params.providerId,
              scheduledDate: { $gte: horizonStart },
              status: { $nin: NON_BLOCKING_BOOKING_STATUSES },
          } as Record<string, any>)
              .session(session || null)
              .lean()
        : [];

    for (const b of existingBookings) {
        const bDate = (b as any).scheduledDate;
        if (doesCommitmentOccurOnDate({ ...params.commitment, status: "ACTIVE" }, bDate)) {
            const bs = parseTimeToMinutes((b as any).scheduledTime) ?? 9 * 60;
            const bDuration = await resolveOneTimeServiceDurationMinutes(
                {
                    durationMinutes: (b as any).durationMinutes,
                    serviceName: (b as any).serviceName,
                    category: (b as any).category,
                },
                session
            );
            const be = bs + bDuration;
            if (intervalsOverlap(window.startMinutes, window.endMinutes, bs, be)) {
                return {
                    hasConflict: true,
                    conflictType: "BOOKING",
                    conflictId: (b as any).bookingId,
                    conflictDate: bDate,
                    reason: `Proposed recurring schedule conflicts with confirmed booking ${(b as any).bookingId} on ${bDate} at ${(b as any).scheduledTime}.`,
                };
            }
        }
    }

    // 2. Check against existing ACTIVE ongoing engagements using exact mathematical intersection
    const engQuery: Record<string, any> = {
        providerId: params.providerId,
        status: "ACTIVE",
    };
    if (params.excludeEngagementId) {
        engQuery.engagementId = { $ne: params.excludeEngagementId };
    }
    const activeEngagements = canQueryModel(OngoingEngagementModel)
        ? await OngoingEngagementModel.find(
              engQuery,
              null,
              session ? { session } : undefined
          ).lean()
        : [];

    const candidateCommitment: RecurringCommitmentLike = {
        ...params.commitment,
        status: "ACTIVE",
    };

    for (const other of activeEngagements as any[]) {
        const otherWindow = parseTimeWindow(
            other.recurringSchedule?.preferredTimeWindow,
            other.recurringSchedule?.startTime,
            other.recurringSchedule?.endTime,
            other.recurringSchedule?.expectedDurationPerVisitMinutes
        );
        if (!otherWindow) continue;
        if (
            !intervalsOverlap(
                window.startMinutes,
                window.endMinutes,
                otherWindow.startMinutes,
                otherWindow.endMinutes
            )
        ) {
            continue;
        }

        const conflictDate = findFirstOverlappingOccurrenceDate(
            candidateCommitment,
            other as RecurringCommitmentLike,
            horizonStart
        );
        if (conflictDate) {
            return {
                hasConflict: true,
                conflictType: "ONGOING_ENGAGEMENT",
                conflictId: other.engagementId,
                conflictDate,
                reason: `Provider has an overlapping active ongoing engagement ${other.engagementId} on ${conflictDate} (${otherWindow.startTime}–${otherWindow.endTime}).`,
            };
        }
    }

    // 3. Check provider date-specific exceptions & weekly working hours without rolling-horizon cutoffs
    const providerDoc = canQueryModel(UserModel)
        ? await UserModel.findById(
              params.providerId,
              "providerProfile",
              session ? { session } : undefined
          ).lean()
        : null;
    const providerProfile = (providerDoc as any)?.providerProfile;

    if (providerProfile) {
        if (
            providerProfile.temporaryOffDate &&
            providerProfile.temporaryOffDate >= horizonStart &&
            doesCommitmentOccurOnDate(candidateCommitment, providerProfile.temporaryOffDate)
        ) {
            return {
                hasConflict: true,
                conflictType: "AVAILABILITY",
                conflictDate: providerProfile.temporaryOffDate,
                reason: `Provider marked ${providerProfile.temporaryOffDate} as temporarily unavailable.`,
            };
        }

        const exceptions = Array.isArray(providerProfile.temporaryUnavailablePeriods)
            ? providerProfile.temporaryUnavailablePeriods
            : [];
        for (const ex of exceptions) {
            if (!ex?.date || ex.date < horizonStart) continue;
            if (!doesCommitmentOccurOnDate(candidateCommitment, ex.date)) continue;
            if (ex.fullDay !== false) {
                return {
                    hasConflict: true,
                    conflictType: "AVAILABILITY",
                    conflictDate: ex.date,
                    reason: `Provider has a full-day unavailability exception on ${ex.date}.`,
                };
            }
            const exStart = parseTimeToMinutes(ex.startTime);
            const exEnd = parseTimeToMinutes(ex.endTime);
            if (
                exStart !== null &&
                exEnd !== null &&
                intervalsOverlap(window.startMinutes, window.endMinutes, exStart, exEnd)
            ) {
                return {
                    hasConflict: true,
                    conflictType: "AVAILABILITY",
                    conflictDate: ex.date,
                    reason: `Provider is unavailable on ${ex.date} during ${ex.startTime}–${ex.endTime}.`,
                };
            }
        }

        const weeklySchedule = Array.isArray(providerProfile.weeklySchedule)
            ? providerProfile.weeklySchedule
            : [];
        for (const dayCfg of weeklySchedule) {
            if (!dayCfg?.day) continue;
            const ws = parseTimeToMinutes(dayCfg.startTime);
            const we = parseTimeToMinutes(dayCfg.endTime);
            const outsideHours =
                ws !== null &&
                we !== null &&
                (window.startMinutes < ws || window.endMinutes > we);
            const overlappingBreak = (dayCfg.breaks || []).find((brk: any) => {
                const bs = parseTimeToMinutes(brk.startTime);
                const be = parseTimeToMinutes(brk.endTime);
                return (
                    bs !== null &&
                    be !== null &&
                    intervalsOverlap(window.startMinutes, window.endMinutes, bs, be)
                );
            });
            if (dayCfg.enabled && !outsideHours && !overlappingBreak) {
                continue;
            }

            const hitDate = findFirstOverlappingOccurrenceDate(
                candidateCommitment,
                {
                    status: "ACTIVE",
                    agreedFrequency: "WEEKLY",
                    durationType: "INDEFINITE",
                    startDate: horizonStart,
                    recurringSchedule: { preferredDays: [dayCfg.day] },
                },
                horizonStart
            );
            if (hitDate) {
                if (!dayCfg.enabled) {
                    return {
                        hasConflict: true,
                        conflictType: "AVAILABILITY",
                        conflictDate: hitDate,
                        reason: `${dayCfg.day} is configured as an off-day for this provider.`,
                    };
                }
                if (outsideHours) {
                    return {
                        hasConflict: true,
                        conflictType: "AVAILABILITY",
                        conflictDate: hitDate,
                        reason: `Requested time falls outside provider's ${dayCfg.day} working hours (${dayCfg.startTime}–${dayCfg.endTime}).`,
                    };
                }
                if (overlappingBreak) {
                    return {
                        hasConflict: true,
                        conflictType: "AVAILABILITY",
                        conflictDate: hitDate,
                        reason: `Requested time overlaps provider's break on ${dayCfg.day} (${overlappingBreak.startTime}–${overlappingBreak.endTime}).`,
                    };
                }
            }
        }
    }

    return { hasConflict: false };
}

function extendedGcd(a: number, b: number): { g: number; x: number; y: number } {
    if (b === 0) return { g: a, x: 1, y: 0 };
    const { g, x: x1, y: y1 } = extendedGcd(b, a % b);
    return { g, x: y1, y: x1 - Math.floor(a / b) * y1 };
}

function modPositive(n: number, m: number): number {
    return ((n % m) + m) % m;
}

function isLeapYear(year: number): boolean {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysToIso(daysFromEpoch: number): string {
    return new Date(daysFromEpoch * 86_400_000).toISOString().slice(0, 10);
}

function isoToDays(ymd: string): number {
    return Math.floor(new Date(`${ymd}T00:00:00Z`).getTime() / 86_400_000);
}

interface ArithmeticProg {
    anchorDays: number;
    step: number;
}

function extractArithmeticProgressions(c: RecurringCommitmentLike): ArithmeticProg[] | null {
    const rs = c.recurringSchedule || {};
    const preferredDays = Array.isArray(rs.preferredDays) ? rs.preferredDays : [];
    const anchor = isoToDays(c.startDate);

    switch (c.agreedFrequency) {
        case "DAILY": {
            if (preferredDays.length === 0) return [{ anchorDays: anchor, step: 1 }];
            return preferredDays
                .map((w) => findFirstWeekdayDays(c.startDate, w))
                .filter((d): d is number => d !== null)
                .map((d) => ({ anchorDays: d, step: 7 }));
        }
        case "WEEKLY": {
            const targetDays =
                preferredDays.length > 0 ? preferredDays : [getKolkataWeekday(c.startDate)];
            return targetDays
                .map((w) => findFirstWeekdayDays(c.startDate, w))
                .filter((d): d is number => d !== null)
                .map((d) => ({ anchorDays: d, step: 7 }));
        }
        case "CUSTOM": {
            if (Array.isArray(rs.customDates) && rs.customDates.length > 0) return null;
            if (typeof rs.customIntervalDays === "number" && rs.customIntervalDays >= 1) {
                return [{ anchorDays: anchor, step: rs.customIntervalDays }];
            }
            if (preferredDays.length > 0) {
                return preferredDays
                    .map((w) => findFirstWeekdayDays(c.startDate, w))
                    .filter((d): d is number => d !== null)
                    .map((d) => ({ anchorDays: d, step: 7 }));
            }
            return null;
        }
        default:
            return null;
    }
}

function findFirstWeekdayDays(startYmd: string, targetWeekday: string): number | null {
    for (let i = 0; i < 7; i++) {
        const ymd = addDaysIso(startYmd, i);
        if (getKolkataWeekday(ymd) === targetWeekday) {
            return isoToDays(ymd);
        }
    }
    return null;
}

function findFirstApIntersectionDays(
    a: ArithmeticProg,
    b: ArithmeticProg,
    lowDays: number,
    highDays: number | null
): number | null {
    // Solve d = a.anchorDays (mod a.step) AND d = b.anchorDays (mod b.step)
    const diff = b.anchorDays - a.anchorDays;
    const { g, x } = extendedGcd(a.step, b.step);
    if (diff % g !== 0) return null;

    const stepBDivG = b.step / g;
    const lcm = (a.step / g) * b.step;
    const t0 = modPositive((diff / g) * x, stepBDivG);
    let d = a.anchorDays + a.step * t0;

    const minBound = Math.max(lowDays, a.anchorDays, b.anchorDays);
    if (d < minBound) {
        const jumps = Math.ceil((minBound - d) / lcm);
        d += jumps * lcm;
    }
    if (highDays !== null && d > highDays) return null;
    return d;
}

function getFiniteDates(c: RecurringCommitmentLike): string[] | null {
    const rs = c.recurringSchedule || {};
    if (c.agreedFrequency === "CUSTOM") {
        if (Array.isArray(rs.customDates) && rs.customDates.length > 0) {
            return [...new Set(rs.customDates)].sort();
        }
        if (
            !(typeof rs.customIntervalDays === "number" && rs.customIntervalDays >= 1) &&
            !(Array.isArray(rs.preferredDays) && rs.preferredDays.length > 0)
        ) {
            return [c.startDate];
        }
    }
    return null;
}

export function findFirstOverlappingOccurrenceDate(
    a: RecurringCommitmentLike,
    b: RecurringCommitmentLike,
    minDateYmd: string = getKolkataTodayIso()
): string | null {
    const lowDate = [minDateYmd, a.startDate, b.startDate].sort().pop()!;
    const upperCandidates: string[] = [];
    if (a.durationType === "FIXED" && a.endDate) upperCandidates.push(a.endDate);
    if (b.durationType === "FIXED" && b.endDate) upperCandidates.push(b.endDate);
    if (a.effectiveTerminationDate) {
        upperCandidates.push(addDaysIso(a.effectiveTerminationDate, -1));
    }
    if (b.effectiveTerminationDate) {
        upperCandidates.push(addDaysIso(b.effectiveTerminationDate, -1));
    }
    const highDate = upperCandidates.length > 0 ? upperCandidates.sort()[0] : null;
    if (highDate && lowDate > highDate) return null;

    // 1. Finite date list on either side -> check directly in O(|dates|)
    const finiteA = getFiniteDates(a);
    if (finiteA) {
        for (const d of finiteA) {
            if (d < lowDate) continue;
            if (highDate && d > highDate) break;
            if (doesCommitmentOccurOnDate(a, d) && doesCommitmentOccurOnDate(b, d)) {
                return d;
            }
        }
        return null;
    }
    const finiteB = getFiniteDates(b);
    if (finiteB) {
        for (const d of finiteB) {
            if (d < lowDate) continue;
            if (highDate && d > highDate) break;
            if (doesCommitmentOccurOnDate(a, d) && doesCommitmentOccurOnDate(b, d)) {
                return d;
            }
        }
        return null;
    }

    // 2. Both are unions of arithmetic progressions (DAILY / WEEKLY / CUSTOM interval) -> exact CRT/GCD
    const apsA = extractArithmeticProgressions(a);
    const apsB = extractArithmeticProgressions(b);
    if (apsA && apsB) {
        const lowDays = isoToDays(lowDate);
        const highDays = highDate ? isoToDays(highDate) : null;
        let bestDays: number | null = null;
        for (const pa of apsA) {
            for (const pb of apsB) {
                const hit = findFirstApIntersectionDays(pa, pb, lowDays, highDays);
                if (hit !== null && (bestDays === null || hit < bestDays)) {
                    bestDays = hit;
                }
            }
        }
        return bestDays !== null ? daysToIso(bestDays) : null;
    }

    // 3. At least one is MONTHLY -> exact 400-year Gregorian cycle (146,097 days) + CRT
    const monthlySide = a.agreedFrequency === "MONTHLY" ? a : b;
    const otherSide = monthlySide === a ? b : a;
    const targetDom =
        monthlySide.recurringSchedule?.monthlyDayOfMonth ??
        Number(monthlySide.startDate.slice(8, 10));

    let year = Number(lowDate.slice(0, 4));
    let month = Number(lowDate.slice(5, 7));

    if (otherSide.agreedFrequency === "MONTHLY") {
        // Two MONTHLY schedules: at most 48 months (covers leap Feb 29 vs 28)
        for (let step = 0; step < 48; step++) {
            const maxDom = getDaysInMonth(year, month);
            const dom = Math.min(targetDom, maxDom);
            const ymd = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(dom).padStart(2, "0")}`;
            if (highDate && ymd > highDate) return null;
            if (ymd >= lowDate && doesCommitmentOccurOnDate(otherSide, ymd)) {
                return ymd;
            }
            month += 1;
            if (month > 12) {
                month = 1;
                year += 1;
            }
        }
        return null;
    }

    const otherAps = extractArithmeticProgressions(otherSide);
    if (!otherAps || otherAps.length === 0) {
        return null;
    }

    const GREGORIAN_400_YEAR_DAYS = 146_097;
    const lowDays = isoToDays(lowDate);
    const highDays = highDate ? isoToDays(highDate) : null;
    let bestDays: number | null = null;

    // Scan at most one complete 400-year Gregorian cycle (4,800 months).
    // Every (month, year % 400) repeats identically every 146,097 days, so
    // solving d0 + c * 146097 ≡ anchor (mod step) via CRT finds the exact
    // earliest collision across all eternity in <= 4,800 iterations.
    for (let mCount = 0; mCount < 4800; mCount++) {
        const maxDom = getDaysInMonth(year, month);
        const dom = Math.min(targetDom, maxDom);
        const ymd = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(dom).padStart(2, "0")}`;
        if (highDate && ymd > highDate) break;

        if (ymd >= lowDate) {
            const d0 = isoToDays(ymd);
            if (bestDays !== null && d0 >= bestDays) break;
            for (const ap of otherAps) {
                const hit = findFirstApIntersectionDays(
                    { anchorDays: d0, step: GREGORIAN_400_YEAR_DAYS },
                    ap,
                    lowDays,
                    highDays
                );
                if (hit !== null && (bestDays === null || hit < bestDays)) {
                    bestDays = hit;
                }
            }
        }

        month += 1;
        if (month > 12) {
            month = 1;
            year += 1;
        }
    }

    return bestDays !== null ? daysToIso(bestDays) : null;
}
