import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import {
    isProviderAvailableForSlot,
    providerService,
} from "./provider.service.js";
import { UserModel } from "../users/user.model.js";
import { BookingModel, ServiceOfferModel } from "./provider.model.js";

function makeBaseWeekly() {
    return [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ].map((day) => ({
        day,
        enabled: day !== "Sunday",
        startTime: "09:00",
        endTime: "18:00",
        breaks: [{ id: `brk-${day}`, startTime: "13:00", endTime: "14:00", label: "Lunch" }],
    }));
}

function mockBookingsSelectLean(bookings: unknown[]) {
    return {
        select: vi.fn().mockReturnValue({
            lean: vi.fn().mockResolvedValue(bookings),
        }),
    };
}

describe("Batch 2: Provider Working Hours, Breaks, Exceptions & Booking Conflicts", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("rejects endTime <= startTime, breaks outside working hours, and overlapping breaks", async () => {
        const providerId = new Types.ObjectId();
        const mockUser = {
            _id: providerId,
            id: providerId.toString(),
            role: "provider",
            providerProfile: {},
            save: vi.fn(),
        };
        vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);

        // 1. End time before start time on Monday
        const badHours = makeBaseWeekly();
        badHours[0].startTime = "18:00";
        badHours[0].endTime = "09:00";
        await expect(
            providerService.updateAvailability(providerId.toString(), {
                isAvailable: true,
                weeklySchedule: badHours,
            })
        ).rejects.toMatchObject({ statusCode: 400, code: "INVALID_WORKING_HOURS" });

        // 2. Break outside working hours
        const outsideBreak = makeBaseWeekly();
        outsideBreak[0].breaks = [{ startTime: "07:30", endTime: "08:30", label: "Early" }];
        await expect(
            providerService.updateAvailability(providerId.toString(), {
                isAvailable: true,
                weeklySchedule: outsideBreak,
            })
        ).rejects.toMatchObject({ statusCode: 400, code: "BREAK_OUTSIDE_WORKING_HOURS" });

        // 3. Overlapping breaks on Tuesday
        const overlapBreaks = makeBaseWeekly();
        overlapBreaks[1].breaks = [
            { startTime: "12:00", endTime: "13:30", label: "Break 1" },
            { startTime: "13:00", endTime: "14:00", label: "Break 2" },
        ];
        await expect(
            providerService.updateAvailability(providerId.toString(), {
                isAvailable: true,
                weeklySchedule: overlapBreaks,
            })
        ).rejects.toMatchObject({ statusCode: 400, code: "OVERLAPPING_BREAKS" });
    });

    it("rejects day-off, shortened hours, break overlap, and temporary exceptions that conflict with confirmed future bookings", async () => {
        const providerId = new Types.ObjectId();
        const mockUser = {
            _id: providerId,
            id: providerId.toString(),
            role: "provider",
            providerProfile: {},
            save: vi.fn(),
        };
        vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);

        // Future Thursday 2099-12-03 at 10:00 AM
        const futureThursday = "2099-12-03";
        vi.spyOn(BookingModel, "find").mockReturnValue(
            mockBookingsSelectLean([
                {
                    bookingId: "BK-CONF-1",
                    serviceName: "AC Servicing",
                    scheduledDate: futureThursday,
                    scheduledTime: "10:00 AM",
                    status: "PROVIDER_ACCEPTED",
                },
            ]) as never
        );

        // 1. Marking Thursday as Day Off -> 409 BOOKING_CONFLICT
        const thursdayOff = makeBaseWeekly();
        thursdayOff[3].enabled = false;
        await expect(
            providerService.updateAvailability(providerId.toString(), {
                isAvailable: true,
                weeklySchedule: thursdayOff,
            })
        ).rejects.toMatchObject({ statusCode: 409, code: "BOOKING_CONFLICT" });

        // 2. Shortening Thursday startTime to 11:00 -> conflicts with 10:00 AM booking
        const lateStart = makeBaseWeekly();
        lateStart[3].startTime = "11:00";
        await expect(
            providerService.updateAvailability(providerId.toString(), {
                isAvailable: true,
                weeklySchedule: lateStart,
            })
        ).rejects.toMatchObject({ statusCode: 409, code: "BOOKING_CONFLICT" });

        // 3. Adding break 09:30-10:30 on Thursday -> conflicts with 10:00 AM booking
        const conflictBreak = makeBaseWeekly();
        conflictBreak[3].breaks = [{ startTime: "09:30", endTime: "10:30", label: "Conflict" }];
        await expect(
            providerService.updateAvailability(providerId.toString(), {
                isAvailable: true,
                weeklySchedule: conflictBreak,
            })
        ).rejects.toMatchObject({ statusCode: 409, code: "BOOKING_CONFLICT" });

        // 4. Adding temporary unavailable exception on 2099-12-03 -> conflicts
        await expect(
            providerService.updateAvailability(providerId.toString(), {
                isAvailable: true,
                weeklySchedule: makeBaseWeekly(),
                temporaryUnavailablePeriods: [
                    { date: futureThursday, fullDay: true, reason: "Holiday" },
                ],
            })
        ).rejects.toMatchObject({ statusCode: 409, code: "BOOKING_CONFLICT" });
    });

    it("saves valid weekday schedule + temporary exceptions when no conflict exists and enforces them in matching", async () => {
        const providerId = new Types.ObjectId();
        const mockUser = {
            _id: providerId,
            id: providerId.toString(),
            role: "provider",
            providerProfile: {},
            save: vi.fn().mockResolvedValue(undefined),
        };
        vi.spyOn(UserModel, "findById").mockResolvedValue(mockUser as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(mockBookingsSelectLean([]) as never);

        const weekly = makeBaseWeekly();
        weekly[0].startTime = "08:30";
        weekly[0].endTime = "17:30";

        const saved = await providerService.updateAvailability(providerId.toString(), {
            isAvailable: true,
            availabilityStatus: "available",
            weeklySchedule: weekly,
            temporaryUnavailablePeriods: [
                {
                    date: "2099-12-10",
                    fullDay: false,
                    startTime: "15:00",
                    endTime: "17:00",
                    reason: "Personal Errand",
                },
            ],
        });

        expect(mockUser.save).toHaveBeenCalledTimes(1);
        expect(saved.weeklySchedule[0].startTime).toBe("08:30");
        expect(saved.temporaryUnavailablePeriods).toHaveLength(1);

        // Matching helper respects Sunday day off, Monday break (13:00-14:00), and 2099-12-10 partial exception
        expect(isProviderAvailableForSlot(mockUser.providerProfile, "2099-12-06", "10:00 AM", "SCHEDULED")).toBe(false); // Sunday
        expect(isProviderAvailableForSlot(mockUser.providerProfile, "2099-12-07", "01:00 PM", "SCHEDULED")).toBe(false); // Monday break
        expect(isProviderAvailableForSlot(mockUser.providerProfile, "2099-12-07", "10:00 AM", "SCHEDULED")).toBe(true);
        expect(isProviderAvailableForSlot(mockUser.providerProfile, "2099-12-10", "03:30 PM", "SCHEDULED")).toBe(false); // Exception
        expect(isProviderAvailableForSlot(mockUser.providerProfile, "2099-12-10", "10:00 AM", "SCHEDULED")).toBe(true);
    });

    it("applies recurring weekday schedule to all future dates, isolates date-specific holidays, keeps Online status separate, and isolates providers", async () => {
        const provAId = new Types.ObjectId();
        const provBId = new Types.ObjectId();

        const userA: any = {
            _id: provAId,
            id: provAId.toString(),
            email: "a@nexora.local",
            fullName: "Provider A",
            mobile: "9000000001",
            role: "provider",
            status: "active",
            providerProfile: {},
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(undefined),
        };
        const userB: any = {
            _id: provBId,
            id: provBId.toString(),
            email: "b@nexora.local",
            fullName: "Provider B",
            mobile: "9000000002",
            role: "provider",
            status: "active",
            providerProfile: {
                weeklySchedule: makeBaseWeekly().map((d) =>
                    d.day === "Monday" ? { ...d, enabled: false } : d
                ),
                serviceDays: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
            },
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(undefined),
        };

        vi.spyOn(UserModel, "findById").mockImplementation(((id: string) => {
            if (id === provAId.toString()) return Promise.resolve(userA);
            if (id === provBId.toString()) return Promise.resolve(userB);
            return Promise.resolve(null);
        }) as never);
        vi.spyOn(BookingModel, "find").mockImplementation((() => ({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
            sort: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([
                    {
                        bookingId: "BK-MON-1",
                        serviceName: "AC Tune-up",
                        category: "AC Technician",
                        scheduledDate: "2099-12-07",
                        scheduledTime: "10:00 AM",
                        status: "PROVIDER_ACCEPTED",
                        amount: 500,
                    },
                ]),
            }),
        })) as never);
        vi.spyOn(ServiceOfferModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
        } as never);
        vi.spyOn(ServiceOfferModel, "countDocuments" as any).mockResolvedValue(0);

        // 1. Mark Monday Working (09:00-18:00) & Tuesday Day Off, even while Online for Jobs is false
        const weeklyA = makeBaseWeekly();
        weeklyA[0] = {
            day: "Monday",
            enabled: true,
            startTime: "09:00",
            endTime: "18:00",
            breaks: [{ id: "b1", startTime: "13:00", endTime: "14:00", label: "Lunch" }],
        };
        weeklyA[1] = {
            day: "Tuesday",
            enabled: false,
            startTime: "09:00",
            endTime: "18:00",
            breaks: [],
        };

        await providerService.updateAvailability(provAId.toString(), {
            isAvailable: false,
            availabilityStatus: "unavailable",
            weeklySchedule: weeklyA,
            temporaryUnavailablePeriods: [
                { date: "2099-12-14", fullDay: true, reason: "Family Holiday" },
            ],
        });

        expect(userA.markModified).toHaveBeenCalledWith("providerProfile");

        // 2. Verify recurring Mondays (2099-12-07, 2099-12-21) are ACTIVE and unaffected by isAvailable=false or 2099-12-14 holiday
        const mon1 = await providerService.getSchedule(provAId.toString(), {
            view: "daily",
            date: "2099-12-07",
        });
        expect(mon1.days[0].dayStatus).toBe("ACTIVE");
        expect(mon1.workingHours.isAvailable).toBe(false);
        expect(mon1.days[0].bookedJobsCount).toBe(1);
        expect(
            mon1.days[0].slots.some((s) => s.type === "AVAILABLE" && s.startTime === "10:00 AM")
        ).toBe(false); // booked 10:00 AM not open
        expect(
            mon1.days[0].slots.some((s) => s.type === "AVAILABLE" && s.startTime === "01:00 PM")
        ).toBe(false); // break 13:00-14:00 not open

        const monHoliday = await providerService.getSchedule(provAId.toString(), {
            view: "daily",
            date: "2099-12-14",
        });
        expect(monHoliday.days[0].dayStatus).toBe("VACATION");

        const mon3 = await providerService.getSchedule(provAId.toString(), {
            view: "daily",
            date: "2099-12-21",
        });
        expect(mon3.days[0].dayStatus).toBe("ACTIVE");

        // 3. Remove holiday -> 2099-12-14 returns to Monday's recurring ACTIVE schedule
        await providerService.updateAvailability(provAId.toString(), {
            isAvailable: true,
            availabilityStatus: "available",
            temporaryUnavailablePeriods: [],
        });
        const monRestored = await providerService.getSchedule(provAId.toString(), {
            view: "daily",
            date: "2099-12-14",
        });
        expect(monRestored.days[0].dayStatus).toBe("ACTIVE");

        // 4. Tuesday recurring Day Off applies across future weeks, while Provider B remains independent (Monday Day Off)
        const tueFuture = await providerService.getSchedule(provAId.toString(), {
            view: "daily",
            date: "2099-12-15",
        });
        expect(tueFuture.days[0].dayStatus).toBe("DAY_OFF");
        expect(isProviderAvailableForSlot(userB.providerProfile, "2099-12-07", "10:00 AM", "SCHEDULED")).toBe(false);
        expect(isProviderAvailableForSlot(userA.providerProfile, "2099-12-21", "10:00 AM", "SCHEDULED")).toBe(true);
    });
});
