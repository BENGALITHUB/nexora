import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { providerService } from "./provider.service.js";
import { UserModel } from "../users/user.model.js";
import { BookingModel, ServiceOfferModel } from "./provider.model.js";

function chainLean<T>(val: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(val),
    };
}

describe("Batch 1: Provider Dynamic Daily & Weekly Schedule", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("computes daily schedule intervals, excludes CANCELLED bookings, enforces contact privacy, and preserves completed jobs", async () => {
        const providerId = new Types.ObjectId();
        const custAcceptedId = new Types.ObjectId();
        const custAssignedId = new Types.ObjectId();

        // 2026-12-03 is Thursday
        const mockProvider = {
            _id: providerId,
            id: providerId.toString(),
            role: "provider",
            providerProfile: {
                workingStart: "09:00",
                workingEnd: "13:00",
                breakStart: "11:00",
                breakEnd: "12:00",
                serviceDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
                isAvailable: true,
                availability: "available",
                temporaryOffDate: null,
            },
        };

        const mockBookings = [
            {
                bookingId: "BK-1001",
                offerId: "OFF-1",
                providerId,
                customerId: custAcceptedId,
                customerName: "Riya Sen",
                customerPhone: "+91 98000 11111",
                serviceName: "MCB Panel Check",
                category: "Electrician",
                address: "42 Park Street, Kolkata",
                scheduledDate: "2026-12-03",
                scheduledTime: "09:00 AM",
                amount: 450,
                status: "PROVIDER_ACCEPTED",
            },
            {
                bookingId: "BK-1002",
                offerId: "OFF-2",
                providerId,
                customerId: custAssignedId,
                customerName: "Hidden Before Accept",
                customerPhone: "+91 98000 22222",
                serviceName: "Fan Regulator Fix",
                category: "Electrician",
                address: "99 Secret Lane, Kolkata",
                scheduledDate: "2026-12-03",
                scheduledTime: "10:00 AM",
                amount: 300,
                status: "PROVIDER_ASSIGNED",
            },
            {
                bookingId: "BK-1003",
                providerId,
                customerId: custAcceptedId,
                customerName: "Riya Sen",
                customerPhone: "+91 98000 11111",
                serviceName: "Cancelled Job",
                category: "Electrician",
                address: "42 Park Street, Kolkata",
                scheduledDate: "2026-12-03",
                scheduledTime: "12:00 PM",
                amount: 300,
                status: "CANCELLED",
            },
        ];

        const mockPendingOffers = [
            {
                offerId: "OFF-PEND-1",
                providerId,
                serviceName: "Inverter Wiring",
                category: "Electrician",
                requestedDate: "2026-12-03",
                preferredTime: "12:00 PM",
                urgency: "TODAY",
                city: "Kolkata",
                distanceKm: 2.4,
                budget: 600,
                status: "PENDING",
                expiresAt: new Date(Date.now() + 3600_000),
            },
        ];

        vi.spyOn(UserModel, "findById").mockResolvedValue(mockProvider as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(chainLean(mockBookings) as never);
        vi.spyOn(ServiceOfferModel, "find")
            .mockReturnValueOnce(chainLean(mockPendingOffers) as never)
            .mockReturnValueOnce(
                chainLean([
                    { offerId: "OFF-1", distanceKm: 1.8, city: "Kolkata" },
                    { offerId: "OFF-2", city: "Salt Lake" },
                ]) as never
            );
        vi.spyOn(UserModel, "find").mockReturnValue(
            chainLean([{ _id: custAcceptedId, fullName: "Riya Sen", mobile: "+91 98000 11111" }]) as never
        );

        const res = await providerService.getSchedule(providerId.toString(), {
            view: "daily",
            date: "2026-12-03",
        });

        expect(res.view).toBe("daily");
        expect(res.days).toHaveLength(1);
        // 2 non-cancelled bookings (09:00, 10:00), 1 break (11:00-12:00), 1 open slot (12:00-13:00 because CANCELLED is excluded)
        expect(res.summary.bookedJobsCount).toBe(2);
        expect(res.summary.breakPeriodsCount).toBe(1);
        expect(res.summary.availableSlotsCount).toBe(1);
        expect(res.summary.pendingOffersCount).toBe(1);

        const acceptedSlot = res.days[0].slots.find((s) => s.bookingId === "BK-1001");
        expect(acceptedSlot?.contactUnlocked).toBe(true);
        expect(acceptedSlot?.customerPhone).toBe("+91 98000 11111");
        expect(acceptedSlot?.location).toBe("42 Park Street, Kolkata");
        expect(acceptedSlot?.distanceKm).toBe(1.8);

        const assignedSlot = res.days[0].slots.find((s) => s.bookingId === "BK-1002");
        expect(assignedSlot?.contactUnlocked).toBe(false);
        expect(assignedSlot?.customerPhone).toBeNull();
        expect(assignedSlot?.location).toBe("Salt Lake");
        expect(assignedSlot?.distanceKm).toBeNull();

        expect(res.days[0].slots.some((s) => s.bookingId === "BK-1003")).toBe(false);
        expect(res.pendingOffers[0].id).toBe("OFF-PEND-1");
    });

    it("builds 7-day weekly view with day-off/vacation unavailable periods and preserved historical completed bookings", async () => {
        const providerId = new Types.ObjectId();

        // Week of 2026-11-30 (Mon) .. 2026-12-06 (Sun)
        const mockProvider = {
            _id: providerId,
            id: providerId.toString(),
            role: "provider",
            providerProfile: {
                workingStart: "09:00",
                workingEnd: "11:00",
                serviceDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                isAvailable: true,
                availability: "available",
                temporaryOffDate: "2026-12-02", // Wednesday vacation
            },
        };

        const mockCompletedBooking = [
            {
                bookingId: "BK-HIST-9",
                providerId,
                customerName: "Ananya Roy",
                customerPhone: "+91 98111 22222",
                serviceName: "AC Gas Refill",
                category: "AC Technician",
                address: "Sector V, Kolkata",
                scheduledDate: "2026-11-30",
                scheduledTime: "09:00 AM",
                amount: 1200,
                status: "PAYMENT_COMPLETED",
            },
        ];

        vi.spyOn(UserModel, "findById").mockResolvedValue(mockProvider as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(chainLean(mockCompletedBooking) as never);
        vi.spyOn(ServiceOfferModel, "find").mockReturnValue(chainLean([]) as never);
        vi.spyOn(UserModel, "find").mockReturnValue(chainLean([]) as never);

        const res = await providerService.getSchedule(providerId.toString(), {
            view: "weekly",
            date: "2026-12-03",
        });

        expect(res.view).toBe("weekly");
        expect(res.startDate).toBe("2026-11-30");
        expect(res.endDate).toBe("2026-12-06");
        expect(res.days).toHaveLength(7);

        // Monday: 1 completed booking + 1 open slot
        expect(res.days[0].bookedJobsCount).toBe(1);
        expect(res.days[0].slots.find((s) => s.bookingId === "BK-HIST-9")?.stage).toBe("COMPLETED");
        expect(res.days[0].availableSlotsCount).toBe(1);

        // Wednesday (2026-12-02): VACATION unavailable
        expect(res.days[2].dayStatus).toBe("VACATION");
        expect(res.days[2].unavailablePeriodsCount).toBe(1);

        // Saturday & Sunday: DAY_OFF unavailable
        expect(res.days[5].dayStatus).toBe("DAY_OFF");
        expect(res.days[6].dayStatus).toBe("DAY_OFF");
    });
});
