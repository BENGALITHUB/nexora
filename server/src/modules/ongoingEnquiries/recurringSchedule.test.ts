import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import {
    checkOneTimeSlotConflicts,
    checkRecurringCommitmentConflicts,
    doesCommitmentOccurOnDate,
    findFirstOverlappingOccurrenceDate,
    getEngagementOccurrenceForDate,
    getKolkataWeekday,
    intervalsOverlap,
    parseEstimatedDurationMinutes,
    parseTimeToMinutes,
    parseTimeWindow,
} from "./recurringSchedule.service.js";
import { BookingModel } from "../providers/provider.model.js";
import { OngoingEngagementModel } from "./ongoingEngagement.model.js";
import { UserModel } from "../users/user.model.js";

function mockLeanQuery(data: any) {
    return {
        select: vi.fn().mockReturnThis(),
        session: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(data),
    } as any;
}

describe("Batch 7: Recurring Schedule & Conflict Engine", () => {
    const providerId = new Types.ObjectId();

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(UserModel, "findById").mockReturnValue(
            mockLeanQuery({
                _id: providerId,
                providerProfile: {
                    workingStart: "08:00",
                    workingEnd: "20:00",
                    serviceDays: [
                        "Monday",
                        "Tuesday",
                        "Wednesday",
                        "Thursday",
                        "Friday",
                        "Saturday",
                        "Sunday",
                    ],
                },
            })
        );
    });

    describe("Time Window Parsing & Interval Overlap", () => {
        it("parses 24h and 12h time windows accurately", () => {
            expect(parseTimeWindow("09:00 - 11:00")).toEqual({
                startMinutes: 540,
                endMinutes: 660,
                startTime: "09:00",
                endTime: "11:00",
            });
            expect(parseTimeWindow("02:30 PM - 04:00 PM")).toEqual({
                startMinutes: 870,
                endMinutes: 960,
                startTime: "14:30",
                endTime: "16:00",
            });
            expect(parseTimeWindow("10:00", undefined, undefined, 90)).toEqual({
                startMinutes: 600,
                endMinutes: 690,
                startTime: "10:00",
                endTime: "11:30",
            });
            expect(parseTimeToMinutes("09:30 AM")).toBe(570);
            expect(parseTimeWindow("Morning flexible")).toBeNull();

            expect(parseEstimatedDurationMinutes("45 mins")).toBe(45);
            expect(parseEstimatedDurationMinutes("90-120 mins")).toBe(120);
            expect(parseEstimatedDurationMinutes("3-4 hours")).toBe(240);
            expect(parseEstimatedDurationMinutes("Half day")).toBe(240);
            expect(parseEstimatedDurationMinutes("Half to full day")).toBe(480);
            expect(parseEstimatedDurationMinutes("Custom")).toBeNull();
        });

        it("treats back-to-back intervals as non-overlapping and overlapping ones as conflicting", () => {
            expect(intervalsOverlap(540, 600, 600, 660)).toBe(false);
            expect(intervalsOverlap(540, 630, 600, 660)).toBe(true);
            expect(intervalsOverlap(600, 660, 580, 610)).toBe(true);
        });
    });

    describe("Recurrence Occurrence Calculation (Asia/Kolkata)", () => {
        it("handles DAILY, WEEKLY, MONTHLY (including short-month clamping), and CUSTOM", () => {
            // 2026-12-07 is Monday in Asia/Kolkata
            expect(getKolkataWeekday("2026-12-07")).toBe("Monday");

            const daily = {
                status: "ACTIVE",
                agreedFrequency: "DAILY",
                startDate: "2026-12-01",
                durationType: "FIXED",
                endDate: "2026-12-10",
                recurringSchedule: { preferredDays: [] },
            };
            expect(doesCommitmentOccurOnDate(daily, "2026-12-01")).toBe(true);
            expect(doesCommitmentOccurOnDate(daily, "2026-12-10")).toBe(true);
            expect(doesCommitmentOccurOnDate(daily, "2026-12-11")).toBe(false);

            const weekly = {
                status: "ACTIVE",
                agreedFrequency: "WEEKLY",
                startDate: "2026-12-01",
                durationType: "INDEFINITE",
                recurringSchedule: { preferredDays: ["Monday", "Wednesday"] },
            };
            expect(doesCommitmentOccurOnDate(weekly, "2026-12-07")).toBe(true); // Monday
            expect(doesCommitmentOccurOnDate(weekly, "2026-12-08")).toBe(false); // Tuesday
            expect(doesCommitmentOccurOnDate(weekly, "2026-12-09")).toBe(true); // Wednesday

            const monthly31 = {
                status: "ACTIVE",
                agreedFrequency: "MONTHLY",
                startDate: "2026-01-31",
                durationType: "INDEFINITE",
                recurringSchedule: { monthlyDayOfMonth: 31 },
            };
            expect(doesCommitmentOccurOnDate(monthly31, "2026-02-28")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly31, "2026-03-31")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly31, "2026-03-30")).toBe(false);

            const monthly29 = {
                status: "ACTIVE",
                agreedFrequency: "MONTHLY",
                startDate: "2026-01-29",
                durationType: "INDEFINITE",
                recurringSchedule: { monthlyDayOfMonth: 29 },
            };
            expect(doesCommitmentOccurOnDate(monthly29, "2026-02-28")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly29, "2028-02-29")).toBe(true);

            const monthly30 = {
                status: "ACTIVE",
                agreedFrequency: "MONTHLY",
                startDate: "2026-01-30",
                durationType: "INDEFINITE",
                recurringSchedule: { monthlyDayOfMonth: 30 },
            };
            expect(doesCommitmentOccurOnDate(monthly30, "2026-02-28")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly30, "2026-04-30")).toBe(true);

            const customDates = {
                status: "ACTIVE",
                agreedFrequency: "CUSTOM",
                startDate: "2026-12-01",
                durationType: "INDEFINITE",
                recurringSchedule: { customDates: ["2026-12-10", "2026-12-20"] },
            };
            expect(doesCommitmentOccurOnDate(customDates, "2026-12-10")).toBe(true);
            expect(doesCommitmentOccurOnDate(customDates, "2026-12-15")).toBe(false);
            expect(doesCommitmentOccurOnDate(customDates, "2026-12-20")).toBe(true);

            const paused = {
                status: "PAUSED",
                agreedFrequency: "DAILY",
                startDate: "2026-12-01",
                durationType: "INDEFINITE",
            };
            expect(doesCommitmentOccurOnDate(paused, "2026-12-05")).toBe(false);
            expect(doesCommitmentOccurOnDate({ ...paused, status: "ACTIVE" }, "2026-12-05")).toBe(true);

            const customInterval = {
                status: "ACTIVE",
                agreedFrequency: "CUSTOM",
                startDate: "2026-12-01",
                durationType: "INDEFINITE",
                recurringSchedule: { customIntervalDays: 3 },
            };
            expect(doesCommitmentOccurOnDate(customInterval, "2026-12-01")).toBe(true);
            expect(doesCommitmentOccurOnDate(customInterval, "2026-12-04")).toBe(true);
            expect(doesCommitmentOccurOnDate(customInterval, "2026-12-05")).toBe(false);
        });

        it("stops occurrences for non-ACTIVE or terminated engagements", () => {
            const terminated = {
                status: "TERMINATED",
                agreedFrequency: "DAILY",
                startDate: "2026-12-01",
                durationType: "INDEFINITE",
                effectiveTerminationDate: "2026-12-05",
            };
            expect(doesCommitmentOccurOnDate(terminated, "2026-12-04")).toBe(false);

            const activeWithCutoff = {
                status: "ACTIVE",
                agreedFrequency: "DAILY",
                startDate: "2026-12-01",
                durationType: "INDEFINITE",
                effectiveTerminationDate: "2026-12-05",
                recurringSchedule: { startTime: "09:00", endTime: "10:00" },
            };
            expect(getEngagementOccurrenceForDate(activeWithCutoff, "2026-12-04")).not.toBeNull();
            expect(getEngagementOccurrenceForDate(activeWithCutoff, "2026-12-05")).toBeNull();
        });
    });

    describe("Conflict Detection (One-Time vs Ongoing & Ongoing vs Ongoing)", () => {
        it("rejects one-time booking overlapping an ACTIVE ongoing engagement", async () => {
            vi.spyOn(BookingModel, "find").mockReturnValue(mockLeanQuery([]));
            vi.spyOn(OngoingEngagementModel, "find").mockReturnValue(
                mockLeanQuery([
                    {
                        engagementId: "ENG-1001",
                        status: "ACTIVE",
                        agreedFrequency: "WEEKLY",
                        startDate: "2026-12-01",
                        durationType: "INDEFINITE",
                        serviceSnapshot: { serviceName: "Daily Home Cleaning" },
                        recurringSchedule: {
                            preferredDays: ["Monday"],
                            preferredTimeWindow: "09:00 - 11:00",
                            startTime: "09:00",
                            endTime: "11:00",
                        },
                    },
                ])
            );

            // Monday 10:00 AM (overlaps 09:00 - 11:00) -> CONFLICT
            const conflict = await checkOneTimeSlotConflicts({
                providerId,
                scheduledDate: "2026-12-07",
                scheduledTime: "10:00 AM",
            });
            expect(conflict.hasConflict).toBe(true);
            expect(conflict.conflictType).toBe("ONGOING_ENGAGEMENT");
            expect(conflict.conflictId).toBe("ENG-1001");

            // Monday 11:00 AM (back-to-back after 09:00 - 11:00) -> ALLOWED
            const ok = await checkOneTimeSlotConflicts({
                providerId,
                scheduledDate: "2026-12-07",
                scheduledTime: "11:00 AM",
            });
            expect(ok.hasConflict).toBe(false);

            // Tuesday 10:00 AM (different weekday) -> ALLOWED
            const diffDay = await checkOneTimeSlotConflicts({
                providerId,
                scheduledDate: "2026-12-08",
                scheduledTime: "10:00 AM",
            });
            expect(diffDay.hasConflict).toBe(false);
        });

        it("blocks recurring commitment if it overlaps an existing future one-time booking", async () => {
            vi.spyOn(BookingModel, "find").mockReturnValue(
                mockLeanQuery([
                    {
                        bookingId: "BK-5001",
                        serviceName: "AC Repair",
                        scheduledDate: "2026-12-14", // Monday
                        scheduledTime: "10:00 AM",
                        status: "PROVIDER_ACCEPTED",
                    },
                ])
            );
            vi.spyOn(OngoingEngagementModel, "find").mockReturnValue(mockLeanQuery([]));

            const res = await checkRecurringCommitmentConflicts({
                providerId,
                commitment: {
                    agreedFrequency: "WEEKLY",
                    startDate: "2026-12-07",
                    durationType: "FIXED",
                    endDate: "2026-12-31",
                    recurringSchedule: {
                        preferredDays: ["Monday"],
                        preferredTimeWindow: "09:30 - 11:30",
                        startTime: "09:30",
                        endTime: "11:30",
                    },
                },
            });

            expect(res.hasConflict).toBe(true);
            expect(res.conflictType).toBe("BOOKING");
            expect(res.conflictId).toBe("BK-5001");
        });

        it("detects far-future (>365 days) booking conflicts for INDEFINITE engagements", async () => {
            vi.spyOn(BookingModel, "find").mockReturnValue(
                mockLeanQuery([
                    {
                        bookingId: "BK-FAR-1",
                        serviceName: "AC Repair",
                        scheduledDate: "2028-12-04", // Monday > 730 days ahead
                        scheduledTime: "10:00 AM",
                        status: "PROVIDER_ACCEPTED",
                    },
                ])
            );
            vi.spyOn(OngoingEngagementModel, "find").mockReturnValue(mockLeanQuery([]));

            const res = await checkRecurringCommitmentConflicts({
                providerId,
                commitment: {
                    agreedFrequency: "WEEKLY",
                    startDate: "2026-12-07",
                    durationType: "INDEFINITE",
                    recurringSchedule: {
                        preferredDays: ["Monday"],
                        startTime: "09:30",
                        endTime: "11:30",
                    },
                },
            });

            expect(res.hasConflict).toBe(true);
            expect(res.conflictType).toBe("BOOKING");
            expect(res.conflictId).toBe("BK-FAR-1");
            expect(res.conflictDate).toBe("2028-12-04");
        });

        it("uses exact CRT / GCD intersection for large coprime CUSTOM intervals beyond 1,461 days", async () => {
            // 101*51 = 5151, 103*50 = 5150 -> first collision at offset 5151 days (>14 years, beyond 1461-day cap)
            const hit = findFirstOverlappingOccurrenceDate(
                {
                    status: "ACTIVE",
                    agreedFrequency: "CUSTOM",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-01",
                    recurringSchedule: { customIntervalDays: 101 },
                },
                {
                    status: "ACTIVE",
                    agreedFrequency: "CUSTOM",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-02",
                    recurringSchedule: { customIntervalDays: 103 },
                },
                "2026-12-01"
            );
            expect(hit).toBe("2041-01-07");

            // Non-intersecting even intervals (step 4 starting Dec 1 vs step 6 starting Dec 2 -> gcd=2, diff=1)
            const never = findFirstOverlappingOccurrenceDate(
                {
                    status: "ACTIVE",
                    agreedFrequency: "CUSTOM",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-01",
                    recurringSchedule: { customIntervalDays: 4 },
                },
                {
                    status: "ACTIVE",
                    agreedFrequency: "CUSTOM",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-02",
                    recurringSchedule: { customIntervalDays: 6 },
                },
                "2026-12-01"
            );
            expect(never).toBeNull();

            // CUSTOM(14) starting Tuesday 2026-12-08 vs WEEKLY(Monday) -> gcd(14,7)=7, never collides
            const customVsWeeklyNever = findFirstOverlappingOccurrenceDate(
                {
                    status: "ACTIVE",
                    agreedFrequency: "CUSTOM",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-08",
                    recurringSchedule: { customIntervalDays: 14 },
                },
                {
                    status: "ACTIVE",
                    agreedFrequency: "WEEKLY",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-07",
                    recurringSchedule: { preferredDays: ["Monday"] },
                },
                "2026-12-07"
            );
            expect(customVsWeeklyNever).toBeNull();

            // CUSTOM(37) vs MONTHLY(15) finds exact intersection
            const customVsMonthly = findFirstOverlappingOccurrenceDate(
                {
                    status: "ACTIVE",
                    agreedFrequency: "CUSTOM",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-01",
                    recurringSchedule: { customIntervalDays: 37 },
                },
                {
                    status: "ACTIVE",
                    agreedFrequency: "MONTHLY",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-15",
                    recurringSchedule: { monthlyDayOfMonth: 15 },
                },
                "2026-12-01"
            );
            expect(customVsMonthly).not.toBeNull();

            // Rejects unsupported customIntervalDays > 365
            vi.spyOn(BookingModel, "find").mockReturnValue(mockLeanQuery([]));
            vi.spyOn(OngoingEngagementModel, "find").mockReturnValue(mockLeanQuery([]));
            await expect(
                checkRecurringCommitmentConflicts({
                    providerId,
                    commitment: {
                        agreedFrequency: "CUSTOM",
                        durationType: "INDEFINITE",
                        startDate: "2026-12-01",
                        recurringSchedule: {
                            customIntervalDays: 400,
                            startTime: "09:00",
                            endTime: "10:00",
                        },
                    },
                })
            ).rejects.toMatchObject({ statusCode: 400, code: "VALIDATION_ERROR" });
        });

        it("handles Gregorian 400-year century leap-year rules (2096, 2100, 2104, 2200, 2300, 2400)", () => {
            const monthly29 = {
                status: "ACTIVE",
                agreedFrequency: "MONTHLY" as const,
                durationType: "INDEFINITE" as const,
                startDate: "2096-01-29",
                recurringSchedule: { monthlyDayOfMonth: 29 },
            };
            expect(doesCommitmentOccurOnDate(monthly29, "2096-02-29")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly29, "2100-02-28")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly29, "2100-03-29")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly29, "2104-02-29")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly29, "2200-02-28")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly29, "2300-02-28")).toBe(true);
            expect(doesCommitmentOccurOnDate(monthly29, "2400-02-29")).toBe(true);

            // Prove 400-year state (month, year%400, phase) finds 2100-02-28 century-only collision
            // without exiting early on 4-year leap cycles:
            // CUSTOM(1461) starting 2096-02-28 hits 2100-02-28 (1461 days later, since 2100 is non-leap!)
            const centuryHit = findFirstOverlappingOccurrenceDate(
                {
                    status: "ACTIVE",
                    agreedFrequency: "MONTHLY",
                    durationType: "INDEFINITE",
                    startDate: "2096-02-29",
                    recurringSchedule: { monthlyDayOfMonth: 29 },
                },
                {
                    status: "ACTIVE",
                    agreedFrequency: "CUSTOM",
                    durationType: "INDEFINITE",
                    startDate: "2096-02-28",
                    recurringSchedule: { customDates: ["2100-02-28"] },
                },
                "2096-02-28"
            );
            expect(centuryHit).toBe("2100-02-28");
        });

        it("evaluates date-specific exceptions beyond 1,461 days directly without rolling horizon", async () => {
            vi.spyOn(BookingModel, "find").mockReturnValue(mockLeanQuery([]));
            vi.spyOn(OngoingEngagementModel, "find").mockReturnValue(mockLeanQuery([]));
            vi.spyOn(UserModel, "findById").mockReturnValue(
                mockLeanQuery({
                    _id: providerId,
                    providerProfile: {
                        workingStart: "08:00",
                        workingEnd: "20:00",
                        temporaryUnavailablePeriods: [
                            {
                                id: "far-exc",
                                date: "2035-06-18", // Monday, > 8 years ahead (> 1461 days)
                                fullDay: false,
                                startTime: "09:30",
                                endTime: "10:30",
                                reason: "Far future leave",
                            },
                        ],
                    },
                })
            );

            const conflict = await checkRecurringCommitmentConflicts({
                providerId,
                commitment: {
                    agreedFrequency: "WEEKLY",
                    durationType: "INDEFINITE",
                    startDate: "2026-12-07",
                    recurringSchedule: {
                        preferredDays: ["Monday"],
                        startTime: "09:00",
                        endTime: "11:00",
                    },
                },
            });

            expect(conflict.hasConflict).toBe(true);
            expect(conflict.conflictType).toBe("AVAILABILITY");
            expect(conflict.conflictDate).toBe("2035-06-18");
        });

        it("allows two weekly ongoing engagements on non-overlapping weekdays or non-overlapping times", async () => {
            vi.spyOn(BookingModel, "find").mockReturnValue(mockLeanQuery([]));
            vi.spyOn(OngoingEngagementModel, "find").mockReturnValue(
                mockLeanQuery([
                    {
                        engagementId: "ENG-2001",
                        status: "ACTIVE",
                        agreedFrequency: "WEEKLY",
                        startDate: "2026-12-01",
                        durationType: "INDEFINITE",
                        serviceSnapshot: { serviceName: "Morning Care" },
                        recurringSchedule: {
                            preferredDays: ["Monday"],
                            startTime: "09:00",
                            endTime: "11:00",
                        },
                    },
                ])
            );

            // Overlapping time on Monday -> CONFLICT
            const conflict = await checkRecurringCommitmentConflicts({
                providerId,
                commitment: {
                    agreedFrequency: "WEEKLY",
                    startDate: "2026-12-07",
                    durationType: "INDEFINITE",
                    recurringSchedule: {
                        preferredDays: ["Monday"],
                        startTime: "10:00",
                        endTime: "12:00",
                    },
                },
            });
            expect(conflict.hasConflict).toBe(true);
            expect(conflict.conflictType).toBe("ONGOING_ENGAGEMENT");

            // Same time on Tuesday -> ALLOWED
            const ok = await checkRecurringCommitmentConflicts({
                providerId,
                commitment: {
                    agreedFrequency: "WEEKLY",
                    startDate: "2026-12-08",
                    durationType: "INDEFINITE",
                    recurringSchedule: {
                        preferredDays: ["Tuesday"],
                        startTime: "10:00",
                        endTime: "12:00",
                    },
                },
            });
            expect(ok.hasConflict).toBe(false);
        });

        it("blocks partial-day temporaryUnavailablePeriods only on matching hours, not whole day", async () => {
            vi.spyOn(UserModel, "findById").mockReturnValue(
                mockLeanQuery({
                    _id: providerId,
                    providerProfile: {
                        workingStart: "09:00",
                        workingEnd: "18:00",
                        serviceDays: ["Monday"],
                        temporaryUnavailablePeriods: [
                            {
                                id: "exc-1",
                                date: "2026-12-07",
                                fullDay: false,
                                startTime: "14:00",
                                endTime: "16:00",
                                reason: "Doctor appointment",
                            },
                        ],
                    },
                })
            );
            vi.spyOn(BookingModel, "find").mockReturnValue(mockLeanQuery([]));
            vi.spyOn(OngoingEngagementModel, "find").mockReturnValue(mockLeanQuery([]));

            const blocked = await checkRecurringCommitmentConflicts({
                providerId,
                commitment: {
                    agreedFrequency: "CUSTOM",
                    startDate: "2026-12-07",
                    durationType: "FIXED",
                    endDate: "2026-12-07",
                    recurringSchedule: {
                        customDates: ["2026-12-07"],
                        startTime: "14:30",
                        endTime: "15:30",
                    },
                },
            });
            expect(blocked.hasConflict).toBe(true);
            expect(blocked.conflictType).toBe("AVAILABILITY");

            const allowedMorning = await checkRecurringCommitmentConflicts({
                providerId,
                commitment: {
                    agreedFrequency: "CUSTOM",
                    startDate: "2026-12-07",
                    durationType: "FIXED",
                    endDate: "2026-12-07",
                    recurringSchedule: {
                        customDates: ["2026-12-07"],
                        startTime: "10:00",
                        endTime: "11:00",
                    },
                },
            });
            expect(allowedMorning.hasConflict).toBe(false);
        });
    });
});
