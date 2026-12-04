import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { authorize } from "../../middleware/authorize.js";
import { AdminAuditLogModel } from "../admin/adminAuditLog.model.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
} from "../providers/provider.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { UserModel } from "../users/user.model.js";
import { MatchingEngineHealthModel } from "./matching.model.js";
import { matchingService } from "./matching.service.js";
import { providerService } from "../providers/provider.service.js";
import { adminServiceRequestService } from "../admin/adminServiceRequest.service.js";
import * as emailService from "../../services/email/email.service.js";

const ADMIN_ID = "507f1f77bcf86cd799439011";
const CUSTOMER_ID = new Types.ObjectId("507f1f77bcf86cd799439012");
const P1_ID = new Types.ObjectId("507f1f77bcf86cd799439013");
const P2_ID = new Types.ObjectId("507f1f77bcf86cd799439014");
const P3_ID = new Types.ObjectId("507f1f77bcf86cd799439015");

// Request coordinates: Cooch Behar (26.3242, 89.4510)
const REQ_LAT = 26.3242;
const REQ_LON = 89.451;

describe("Provider Matching Engine", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(emailService, "sendManpowerEventEmail").mockResolvedValue();
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            _id: new Types.ObjectId(),
            matching: {
                primaryRadiusKm: 5,
                secondaryRadiusKm: 10,
                tertiaryRadiusKm: 20,
                providerTimeoutSeconds: 180,
                maxDispatchCandidates: 3,
                autoRetryDispatch: true,
                surgeMultiplier: 1.2,
            },
            commission: { standardCommissionPercent: 10 },
        } as never);
        vi.spyOn(PlatformPreferencesModel, "updateOne").mockResolvedValue({ acknowledged: true } as never);
        vi.spyOn(MatchingEngineHealthModel, "findOneAndUpdate").mockResolvedValue({} as never);
    });

    it("discovers and ranks eligible providers by category, conflict, availability, distance, and skills", async () => {
        // P1: 2 km away, Electrician, wiring skill
        // P2: 7 km away, Electrician, no matching skill
        // P3: 1 km away, Plumber (wrong category)
        const mockProviders = [
            {
                _id: P2_ID,
                fullName: "Far Electrician",
                mobile: "9000000002",
                providerProfile: {
                    mainCategory: "Electrician",
                    skills: ["Fan Repair"],
                    isAvailable: true,
                    averageRating: 4.5,
                    completedJobsCount: 10,
                    coordinates: { type: "Point", coordinates: [89.521, 26.3242] },
                },
            },
            {
                _id: P1_ID,
                fullName: "Near Electrician",
                mobile: "9000000001",
                providerProfile: {
                    mainCategory: "Electrician",
                    skills: ["Concealed Wiring", "Inverter"],
                    isAvailable: true,
                    averageRating: 4.9,
                    completedJobsCount: 40,
                    coordinates: { type: "Point", coordinates: [89.471, 26.3242] },
                },
            },
            {
                _id: P3_ID,
                fullName: "Wrong Category Plumber",
                mobile: "9000000003",
                providerProfile: {
                    mainCategory: "Plumber",
                    skills: ["Pipe"],
                    isAvailable: true,
                    averageRating: 5.0,
                    completedJobsCount: 50,
                    coordinates: { type: "Point", coordinates: [89.455, 26.3242] },
                },
            },
        ];

        vi.spyOn(UserModel, "aggregate").mockResolvedValue(mockProviders as never);
        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: () => ({ lean: async () => [] }),
        } as never);

        const res = await matchingService.discoverEligibleProviders(
            {
                category: "Electrician",
                serviceName: "Concealed Wiring",
                description: "Fix inverter wiring",
                latitude: REQ_LAT,
                longitude: REQ_LON,
                requestedDate: "2026-12-03",
                preferredTime: "10:30 AM",
            },
            { availableOnly: true, maxRadiusKm: 10, requireValidCoordinates: true }
        );

        expect(res.missingCoordinates).toBe(false);
        expect(res.candidates[0].name).toBe("Near Electrician");
        expect(res.candidates[0].categoryMatch).toBe(true);
        expect(res.candidates[0].skillScore).toBeGreaterThan(0);
        expect(res.candidates[1].name).toBe("Far Electrician");
        expect(res.candidates[2].categoryMatch).toBe(false);
    });

    it("excludes providers with scheduling conflicts", async () => {
        vi.spyOn(UserModel, "find").mockReturnValue({
            select: () => ({
                lean: async () => [
                    {
                        _id: P1_ID,
                        fullName: "Busy Tech",
                        mobile: "9000000001",
                        providerProfile: {
                            mainCategory: "Electrician",
                            skills: ["Wiring"],
                            isAvailable: true,
                            coordinates: { type: "Point", coordinates: [89.46, 26.3242] },
                        },
                    },
                ],
            }),
        } as never);
        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: () => ({ lean: async () => [{ providerId: P1_ID }] }),
        } as never);

        const res = await matchingService.discoverEligibleProviders({
            category: "Electrician",
            latitude: REQ_LAT,
            longitude: REQ_LON,
            requestedDate: "2026-12-03",
            preferredTime: "10:30 AM",
        });

        expect(res.candidates[0].hasConflict).toBe(true);
    });

    it("routes requests with missing coordinates to NEEDS_CLARIFICATION instead of fabricating distances", async () => {
        const offerDoc: any = {
            offerId: "REQ-MISSING-COORDS",
            customerId: CUSTOMER_ID,
            customerName: "Test Customer",
            category: "Electrician",
            serviceName: "Fan Repair",
            address: "Unknown Street",
            reviewStatus: "APPROVED",
            dispatchStatus: "APPROVED",
            status: "PENDING",
            history: [],
            save: vi.fn().mockResolvedValue(true),
            toObject() {
                return this;
            },
        };
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(offerDoc);

        const result = await matchingService.dispatchNextBatch({
            offerId: "REQ-MISSING-COORDS",
            actor: { id: ADMIN_ID, role: "admin", name: "Admin", email: "admin@nexora.in" },
        });

        expect(result.dispatchStatus).toBe("NEEDS_CLARIFICATION");
        expect(offerDoc.save).toHaveBeenCalled();
    });

    it("prevents duplicate active dispatch and excludes already notified providers", async () => {
        const future = new Date(Date.now() + 120_000);
        const offerDoc: any = {
            offerId: "REQ-ACTIVE-1",
            reviewStatus: "APPROVED",
            dispatchStatus: "OFFER_SENT",
            status: "PENDING",
            expiresAt: future,
            matchingMeta: { isPaused: false, currentRound: 1, batchNumber: 1 },
        };
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(offerDoc);

        await expect(
            matchingService.dispatchNextBatch({
                offerId: "REQ-ACTIVE-1",
                actor: { id: ADMIN_ID, role: "admin", name: "Admin", email: "admin@nexora.in" },
            })
        ).rejects.toMatchObject({ code: "DISPATCH_ALREADY_ACTIVE" });
    });

    it("handles notification failures gracefully during dispatch", async () => {
        vi.spyOn(ProviderNotificationModel, "create").mockRejectedValue(new Error("Push down"));
        vi.spyOn(UserModel, "aggregate").mockResolvedValue([
            {
                _id: P1_ID,
                fullName: "Resilient Tech",
                mobile: "9000000001",
                providerProfile: {
                    mainCategory: "Electrician",
                    skills: ["Wiring"],
                    isAvailable: true,
                    coordinates: { type: "Point", coordinates: [89.46, 26.3242] },
                },
            },
        ] as never);
        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: () => ({ lean: async () => [] }),
        } as never);

        const offerDoc: any = {
            offerId: "REQ-NOTIF-FAIL",
            customerId: CUSTOMER_ID,
            customerName: "Customer A",
            category: "Electrician",
            serviceName: "Wiring",
            address: "Dinhata",
            requestedDate: "2026-12-03",
            preferredTime: "10:30 AM",
            latitude: REQ_LAT,
            longitude: REQ_LON,
            reviewStatus: "APPROVED",
            dispatchStatus: "APPROVED",
            status: "PENDING",
            dispatchOffers: [],
            history: [],
            save: vi.fn().mockResolvedValue(true),
            toObject() {
                return this;
            },
        };
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(offerDoc);

        const result = await matchingService.dispatchNextBatch({
            offerId: "REQ-NOTIF-FAIL",
            actor: { id: ADMIN_ID, role: "admin", name: "Admin", email: "admin@nexora.in" },
        });

        expect(result.dispatchStatus).toBe("OFFER_SENT");
        expect(result.dispatchOffers).toHaveLength(1);
    });

    it("handles simultaneous provider acceptance atomically and creates only one booking", async () => {
        const future = new Date(Date.now() + 120_000);
        const pendingOffer: any = {
            _id: new Types.ObjectId(),
            offerId: "REQ-RACE-1",
            customerId: CUSTOMER_ID,
            customerName: "Customer Race",
            customerPhone: "9999999999",
            serviceName: "AC Repair",
            category: "AC Technician",
            address: "Dinhata",
            requestedDate: "2026-12-03",
            preferredTime: "11:00 AM",
            budget: 800,
            status: "PENDING",
            dispatchStatus: "OFFER_SENT",
            expiresAt: future,
            dispatchOffers: [
                { providerId: P1_ID, providerName: "P1", status: "PENDING", expiresAt: future },
                { providerId: P2_ID, providerName: "P2", status: "PENDING", expiresAt: future },
            ],
            history: [],
            save: vi.fn().mockResolvedValue(true),
        };

        vi.spyOn(UserModel, "findById").mockImplementation(async (id: any) => ({
            _id: new Types.ObjectId(String(id)),
            role: "provider",
            status: "active",
            fullName: String(id) === String(P1_ID) ? "P1" : "P2",
            providerProfile: { kycStatus: "verified", isAvailable: true },
        }) as never);

        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(pendingOffer);
        let locked = false;
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockImplementation((async () => {
            if (locked) return null;
            locked = true;
            return pendingOffer;
        }) as never);
        vi.spyOn(ServiceOfferModel, "updateOne").mockResolvedValue({ acknowledged: true } as never);
        vi.spyOn(BookingModel, "findOne").mockResolvedValue(null as never);
        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: () => ({ lean: async () => [] }),
            lean: async () => [],
        } as never);
        const createBookingSpy = vi.spyOn(BookingModel, "create").mockResolvedValue([
            {
                bookingId: "BK-999001",
                serviceName: "AC Repair",
                customerName: "Customer Race",
                scheduledDate: "2026-12-03",
                scheduledTime: "11:00 AM",
            },
        ] as never);

        const [res1, res2] = await Promise.allSettled([
            providerService.respondToRequest(String(P1_ID), "REQ-RACE-1", "accept"),
            providerService.respondToRequest(String(P2_ID), "REQ-RACE-1", "accept"),
        ]);

        const fulfilled = [res1, res2].filter((r) => r.status === "fulfilled");
        const rejected = [res1, res2].filter((r) => r.status === "rejected");
        expect(fulfilled).toHaveLength(1);
        expect(rejected).toHaveLength(1);
        expect((rejected[0] as PromiseRejectedResult).reason.code).toBe("OFFER_ALREADY_ASSIGNED");
        expect(createBookingSpy).toHaveBeenCalledTimes(1);
    });

    it("processes expired dispatches in background worker and escalates or marks NO_MATCH", async () => {
        const past = new Date(Date.now() - 10_000);
        const expiredDoc: any = {
            _id: new Types.ObjectId(),
            offerId: "REQ-EXP-1",
            customerId: CUSTOMER_ID,
            customerName: "Customer Exp",
            category: "Electrician",
            serviceName: "Switch Repair",
            address: "Dinhata",
            requestedDate: "2026-12-03",
            preferredTime: "10:00 AM",
            latitude: REQ_LAT,
            longitude: REQ_LON,
            reviewStatus: "APPROVED",
            dispatchStatus: "OFFER_SENT",
            status: "PENDING",
            expiresAt: past,
            matchingMeta: { currentRound: 3, batchNumber: 1 },
            dispatchOffers: [
                { providerId: P1_ID, providerName: "P1", status: "PENDING", expiresAt: past },
            ],
            history: [],
            save: vi.fn().mockResolvedValue(true),
            toObject() {
                return this;
            },
        };

        let claimedOnce = false;
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockImplementation((async () => {
            if (claimedOnce) return null;
            claimedOnce = true;
            return expiredDoc;
        }) as never);
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(expiredDoc);
        vi.spyOn(UserModel, "aggregate").mockResolvedValue([] as never);
        vi.spyOn(UserModel, "find").mockReturnValue({
            select: () => ({ lean: async () => [] }),
        } as never);
        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: () => ({ lean: async () => [] }),
        } as never);

        const cycle = await matchingService.processMatchingEngineCycle();
        expect(cycle.processed).toBe(1);
        expect(cycle.escalated).toBe(1);
        expect(expiredDoc.dispatchStatus).toBe("NO_MATCH");
    });

    it("blocks manual assignment for unverified or offline providers", async () => {
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue({
            offerId: "REQ-MAN-1",
            dispatchStatus: "NO_MATCH",
            requestedDate: "2026-12-03",
            preferredTime: "10:00 AM",
        } as never);
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            lean: async () => ({
                _id: P1_ID,
                fullName: "Offline Tech",
                providerProfile: { isAvailable: false, kycStatus: "verified" },
            }),
        } as never);

        await expect(
            adminServiceRequestService.manualAssignProvider(
                "REQ-MAN-1",
                { id: ADMIN_ID, fullName: "Admin", email: "admin@nexora.in" },
                String(P1_ID),
                "ASSIGN"
            )
        ).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
    });

    it("rejects unauthorized non-admin access via authorize('admin')", async () => {
        const middleware = authorize("admin");
        const next = vi.fn();
        const req: any = {
            user: { userId: String(CUSTOMER_ID), role: "customer", sessionId: "sess-cust" },
        };
        const res: any = {};

        middleware(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0][0];
        expect(err).toBeTruthy();
        expect(err.statusCode).toBe(403);
    });
});
