import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { providerService } from "./provider.service.js";
import { UserModel } from "../users/user.model.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
} from "./provider.model.js";
import { AdminAuditLogModel } from "../admin/adminAuditLog.model.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";

function chainLean<T>(val: T) {
    return {
        limit: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        session: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(val),
    };
}

describe("Batch 3: Booking & Schedule Synchronization", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("accepts offer atomically, preserves booking timeline, and blocks overlapping simultaneous booking", async () => {
        const providerId = new Types.ObjectId();
        const customerId = new Types.ObjectId();
        const mockProvider = {
            _id: providerId,
            id: providerId.toString(),
            fullName: "Arjun Das",
            role: "provider",
            status: "active",
            providerProfile: {
                kycStatus: "verified",
                isAvailable: true,
                workingStart: "09:00",
                workingEnd: "18:00",
                serviceDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
            },
        };

        const offerDoc = {
            offerId: "OFF-SYNC-1",
            bookingId: "BK-SYNC-1",
            providerId,
            customerId: undefined,
            customerName: "Riya Sen",
            customerPhone: "9800011111",
            serviceName: "Ceiling Fan Repair",
            category: "Electrician",
            address: "Salt Lake, Kolkata",
            requestedDate: "2099-12-03",
            preferredTime: "10:00 AM",
            urgency: "SCHEDULED",
            budget: 400,
            status: "PENDING",
            expiresAt: new Date(Date.now() + 3600_000),
        };

        const existingBooking = {
            bookingId: "BK-SYNC-1",
            offerId: "OFF-SYNC-1",
            providerId,
            customerId,
            customerName: "Riya Sen",
            customerPhone: "9800011111",
            serviceName: "Ceiling Fan Repair",
            category: "Electrician",
            address: "Salt Lake, Kolkata",
            scheduledDate: "2099-12-03",
            scheduledTime: "10:00 AM",
            amount: 400,
            status: "REQUESTED",
            timeline: [{ status: "REQUESTED", note: "Customer placed request" }],
            save: vi.fn().mockImplementation(async function (this: any) {
                return this;
            }),
        };

        vi.spyOn(PlatformPreferencesModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(null),
        } as never);
        vi.spyOn(UserModel, "findById").mockResolvedValue(mockProvider as never);
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(offerDoc as never);
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue({
            ...offerDoc,
            status: "ACCEPTED",
        } as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(chainLean([]) as never);
        vi.spyOn(BookingModel, "findOne").mockResolvedValue(existingBooking as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);

        const accepted = await providerService.respondToRequest(
            providerId.toString(),
            "OFF-SYNC-1",
            "accept"
        );
        expect(accepted.status).toBe("PROVIDER_ACCEPTED");
        // Preserves existing timeline entry and appends PROVIDER_ACCEPTED
        expect(existingBooking.timeline.map((t) => t.status)).toEqual([
            "REQUESTED",
            "PROVIDER_ASSIGNED",
            "PROVIDER_ACCEPTED",
        ]);

        // Simultaneous overlapping offer -> 409 BOOKING_CONFLICT
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue({
            ...offerDoc,
            offerId: "OFF-SYNC-2",
            bookingId: "BK-SYNC-2",
        } as never);
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue({
            ...offerDoc,
            offerId: "OFF-SYNC-2",
            bookingId: "BK-SYNC-2",
            status: "ACCEPTED",
        } as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(
            chainLean([
                {
                    bookingId: "BK-SYNC-1",
                    serviceName: "Ceiling Fan Repair",
                    scheduledDate: "2099-12-03",
                    scheduledTime: "10:00 AM",
                    status: "PROVIDER_ACCEPTED",
                },
            ]) as never
        );

        await expect(
            providerService.respondToRequest(providerId.toString(), "OFF-SYNC-2", "accept")
        ).rejects.toMatchObject({ statusCode: 409, code: "BOOKING_CONFLICT" });
    });

    it("rejects offer and reassigns to next eligible provider, or transitions to NO_MATCH when none remain", async () => {
        const prov1 = new Types.ObjectId();
        const prov2 = new Types.ObjectId();

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: prov1,
            id: prov1.toString(),
            role: "provider",
        } as never);

        const offerDoc: any = {
            offerId: "OFF-REJ-1",
            bookingId: "BK-REJ-1",
            providerId: prov1,
            category: "Electrician",
            serviceName: "Wiring Check",
            requestedDate: "2099-12-03",
            preferredTime: "10:00 AM",
            urgency: "SCHEDULED",
            status: "REJECTED",
            rejectedProviderIds: [prov1],
            save: vi.fn().mockResolvedValue(undefined),
        };

        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue(offerDoc);
        vi.spyOn(UserModel, "find").mockReturnValue(
            chainLean([
                {
                    _id: prov2,
                    fullName: "Next Eligible Pro",
                    providerProfile: {
                        isAvailable: true,
                        workingStart: "09:00",
                        workingEnd: "18:00",
                        serviceDays: ["Thursday"],
                    },
                },
            ]) as never
        );
        vi.spyOn(BookingModel, "find").mockReturnValue(chainLean([]) as never);
        const bookingUpdateSpy = vi
            .spyOn(BookingModel, "updateOne")
            .mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);

        const res = await providerService.respondToRequest(
            prov1.toString(),
            "OFF-REJ-1",
            "reject",
            "Busy"
        );
        expect(res.status).toBe("REASSIGNED");
        expect(res.reassignedToProviderId).toBe(prov2.toString());
        expect(bookingUpdateSpy).toHaveBeenCalledTimes(1);
    });

    it("expires stale pending offers and continues matching workflow", async () => {
        const prov1 = new Types.ObjectId();
        const staleOffer: any = {
            _id: new Types.ObjectId(),
            offerId: "OFF-EXP-1",
            bookingId: "BK-EXP-1",
            providerId: prov1,
            category: "Plumber",
            serviceName: "Tap Replacement",
            requestedDate: "2099-12-03",
            preferredTime: "02:00 PM",
            status: "EXPIRED",
            rejectedProviderIds: [prov1],
            save: vi.fn().mockResolvedValue(undefined),
        };

        vi.spyOn(ServiceOfferModel, "find").mockResolvedValue([staleOffer] as never);
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue(staleOffer);
        vi.spyOn(UserModel, "find").mockReturnValue(chainLean([]) as never);
        vi.spyOn(BookingModel, "updateOne").mockResolvedValue({} as never);

        await providerService.expireStaleOffersForProvider(prov1.toString());
        expect(staleOffer.status).toBe("NO_MATCH");
        expect(staleOffer.save).toHaveBeenCalled();
    });

    it("enforces conflict check & mandatory auditable reason on Admin manual provider assignment", async () => {
        const provId = new Types.ObjectId();
        const booking: any = {
            bookingId: "BK-ADM-1",
            offerId: "OFF-ADM-1",
            serviceName: "AC Repair",
            scheduledDate: "2099-12-03",
            scheduledTime: "10:00 AM",
            status: "REQUESTED",
            timeline: [{ status: "REQUESTED", note: "Created" }],
            save: vi.fn().mockImplementation(async function (this: any) {
                return this;
            }),
        };
        const provider = {
            _id: provId,
            id: provId.toString(),
            fullName: "Suresh Mondal",
            role: "provider",
            status: "active",
            providerProfile: {
                isAvailable: true,
                workingStart: "09:00",
                workingEnd: "18:00",
                serviceDays: ["Thursday"],
            },
        };

        vi.spyOn(BookingModel, "findOne").mockResolvedValue(booking);
        vi.spyOn(UserModel, "findById").mockResolvedValue(provider as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(
            chainLean([
                {
                    bookingId: "BK-EXISTING",
                    serviceName: "Existing AC Job",
                    scheduledDate: "2099-12-03",
                    scheduledTime: "10:00 AM",
                    status: "PROVIDER_ACCEPTED",
                },
            ]) as never
        );

        const admin = { id: "adm-1", fullName: "Ops Admin", email: "admin@nexora.local" };

        // Conflict blocked without override
        await expect(
            providerService.adminAssignBooking(admin, "BK-ADM-1", {
                providerId: provId.toString(),
            })
        ).rejects.toMatchObject({ statusCode: 409, code: "BOOKING_CONFLICT" });

        // Override without reason rejected
        await expect(
            providerService.adminAssignBooking(admin, "BK-ADM-1", {
                providerId: provId.toString(),
                overrideScheduleConflict: true,
                reason: "ok",
            })
        ).rejects.toMatchObject({ statusCode: 400, code: "OVERRIDE_REASON_REQUIRED" });

        // Override with auditable reason succeeds & logs audit entry
        vi.spyOn(ServiceOfferModel, "updateOne").mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        const auditSpy = vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);

        const assigned = await providerService.adminAssignBooking(admin, "BK-ADM-1", {
            providerId: provId.toString(),
            overrideScheduleConflict: true,
            reason: "Urgent escalation approved by operations supervisor",
        });

        expect(assigned.status).toBe("PROVIDER_ASSIGNED");
        expect(booking.timeline).toHaveLength(2);
        expect(auditSpy).toHaveBeenCalledTimes(1);
    });
});
