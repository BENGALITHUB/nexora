import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import {
    customerService,
    validateFuturePreferredSchedule,
} from "./customer.service.js";
import { providerService } from "../providers/provider.service.js";
import { UserModel } from "../users/user.model.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
} from "../providers/provider.model.js";
import { CustomerNotificationModel } from "./customer.model.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import { ServiceCategoryModel } from "../categories/category.model.js";
import { INITIAL_SERVICE_CATALOGUE } from "../categories/category.seed.js";
import { MediaModel } from "../media/media.model.js";

function mockQuery<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Batch 4: Service Request Lifecycle, Past Schedule Validation, Booking (REQUESTED), NO_MATCH & Cancellation", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            matching: {
                primaryRadiusKm: 5,
                secondaryRadiusKm: 15,
                providerTimeoutSeconds: 180,
                maxDispatchCandidates: 5,
            },
            commission: { standardCommissionPercent: 10 },
            locations: { supportedDistricts: [] },
        } as never);
        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(7 as never);
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(INITIAL_SERVICE_CATALOGUE[0]),
        } as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
    });

    it("rejects past preferred dates and past times on the current day while allowing valid/IMMEDIATE schedules", () => {
        const fixedNow = new Date(2026, 11, 2, 14, 30, 0); // Dec 2, 2026 14:30 local

        expect(() =>
            validateFuturePreferredSchedule("2026-12-01", "16:00", "SCHEDULED", fixedNow)
        ).toThrowError(/date cannot be in the past/i);

        expect(() =>
            validateFuturePreferredSchedule("2026-12-02", "11:00", "TODAY", fixedNow)
        ).toThrowError(/time cannot be in the past/i);

        expect(() =>
            validateFuturePreferredSchedule(
                "2026-12-02",
                "Morning (09:00 - 12:00)",
                "TODAY",
                fixedNow
            )
        ).toThrowError(/Morning time slot has already passed/i);

        expect(() =>
            validateFuturePreferredSchedule("2026-12-02", "16:30", "TODAY", fixedNow)
        ).not.toThrow();

        expect(() =>
            validateFuturePreferredSchedule(
                "2026-12-02",
                "Immediate (ASAP)",
                "IMMEDIATE",
                fixedNow
            )
        ).not.toThrow();
    });

    it("saves request, creates booking in REQUESTED status, attaches valid photo/video, and triggers matching", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Arjun Sengupta",
            mobile: "+919000000111",
        } as never);

        vi.spyOn(UserModel, "find").mockReturnValue(
            mockQuery([
                {
                    _id: provId,
                    id: provId.toHexString(),
                    fullName: "Subrata Karmakar",
                    mobile: "+919800000222",
                    location: { city: "Dinhata", pinCode: "736135" },
                    providerProfile: {
                        mainCategory: "Electrician",
                        expectedCharges: 350,
                        isAvailable: true,
                        availability: "available",
                        kycStatus: "verified",
                        averageRating: 4.9,
                    },
                },
            ]) as never
        );

        vi.spyOn(MediaModel, "findOne").mockResolvedValue({
            publicId: "nexora/requests/sample-mp4",
            secureUrl: "https://cdn.example.com/fault.mp4",
            resourceType: "video",
            format: "mp4",
        } as never);

        const bookingCreateSpy = vi
            .spyOn(BookingModel, "create")
            .mockImplementation((doc: any) =>
                Promise.resolve({ ...doc, _id: new Types.ObjectId(), createdAt: new Date() }) as never
            );
        const offerCreateSpy = vi
            .spyOn(ServiceOfferModel, "create")
            .mockImplementation((doc: any) =>
                Promise.resolve({
                    ...doc,
                    _id: new Types.ObjectId(),
                    toObject: () => doc,
                    createdAt: new Date(),
                }) as never
            );

        // Valid MP4 header ('....ftypisom')
        const mp4Buffer = Buffer.from([
            0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
        ]);

        const result = await customerService.createServiceRequest(
            custId.toHexString(),
            {
                category: "Electrician",
                subcategory: "Inverter & Battery Setup",
                serviceName: "Home Inverter & Tubular Battery Installation",
                description: "Need auto changeover connected to main hall board.",
                address: "Station Para Ward 4",
                city: "Dinhata",
                pinCode: "736135",
                preferredDate: "2099-05-10",
                preferredTime: "11:00",
                urgency: "SCHEDULED",
            },
            [
                {
                    originalname: "board-video.mp4",
                    mimetype: "video/mp4",
                    buffer: mp4Buffer,
                } as any,
            ]
        );

        expect(bookingCreateSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                status: "REQUESTED",
                providerId: provId,
                amount: 350,
            })
        );
        expect(offerCreateSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                status: "PENDING",
                budget: undefined,
                urgency: "SCHEDULED",
            })
        );
        expect(result.status).toBe("PENDING");
        expect(result.bookingStatus).toBe("REQUESTED");
        expect(result.canCancel).toBe(true);
        expect(result.mediaAttachments).toHaveLength(1);
        expect(result.matchedProvider?.name).toBe("Subrata Karmakar");
    });

    it("records NO_MATCH with REQUESTED booking when no eligible provider matches within radius, and rejects spoofed attachments", async () => {
        const custId = new Types.ObjectId();
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Meera Dey",
            mobile: "+919000000222",
        } as never);

        await expect(
            customerService.createServiceRequest(
                custId.toHexString(),
                {
                    category: "Electrician",
                    serviceName: "MCB Check",
                    description: "Checking MCB tripping issue carefully.",
                    address: "Main Road",
                    city: "Dinhata",
                    pinCode: "736135",
                    preferredDate: "2099-05-10",
                    preferredTime: "10:00",
                    urgency: "SCHEDULED",
                },
                [
                    {
                        originalname: "fake.mp4",
                        mimetype: "video/mp4",
                        buffer: Buffer.from("not-valid-video-bytes"),
                    } as any,
                ]
            )
        ).rejects.toMatchObject({ statusCode: 400, code: "CORRUPT_OR_SPOOFED_FILE" });

        // Provider is in Cooch Behar (~21.3 km away > 15 km secondaryRadiusKm from Dinhata) -> NO_MATCH
        const farProvId = new Types.ObjectId();
        vi.spyOn(UserModel, "find").mockReturnValue(
            mockQuery([
                {
                    _id: farProvId,
                    id: farProvId.toHexString(),
                    fullName: "Far Technician",
                    location: { city: "Cooch Behar Sadar", pinCode: "736101" },
                    providerProfile: {
                        mainCategory: "Electrician",
                        isAvailable: true,
                        kycStatus: "verified",
                    },
                },
            ]) as never
        );
        const bookingSpy = vi
            .spyOn(BookingModel, "create")
            .mockImplementation((doc: any) =>
                Promise.resolve({ ...doc, _id: new Types.ObjectId() }) as never
            );
        vi.spyOn(ServiceOfferModel, "create").mockImplementation((doc: any) =>
            Promise.resolve({
                ...doc,
                _id: new Types.ObjectId(),
                toObject: () => doc,
            }) as never
        );

        const noMatchRes = await customerService.createServiceRequest(
            custId.toHexString(),
            {
                category: "Electrician",
                serviceName: "MCB Check",
                description: "Checking MCB tripping issue carefully.",
                address: "College Para Ward 2",
                city: "Dinhata",
                pinCode: "736135",
                preferredDate: "2099-05-10",
                preferredTime: "10:00",
                urgency: "SCHEDULED",
            }
        );

        expect(bookingSpy).toHaveBeenCalledWith(
            expect.objectContaining({ status: "REQUESTED", providerId: undefined })
        );
        expect(noMatchRes.status).toBe("NO_MATCH");
        expect(noMatchRes.bookingStatus).toBe("REQUESTED");
        expect(noMatchRes.matchingMeta?.noMatchReason).toMatch(/No verified, available Electrician/i);
        expect(noMatchRes.canCancel).toBe(true);
    });

    it("cancels eligible requests alongside their REQUESTED bookings and updates REQUESTED bookings when accepted by provider", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();

        const offerDoc: any = {
            _id: new Types.ObjectId(),
            offerId: "REQ-555",
            bookingId: "BK-555",
            customerId: custId,
            providerId: provId,
            serviceName: "Tap Leak Fix",
            category: "Plumber",
            description: "Leaking valve",
            address: "Dinhata",
            urgency: "TODAY",
            requestedDate: "2099-05-10",
            preferredTime: "14:00",
            status: "PENDING",
            save: vi.fn().mockResolvedValue(true),
        };
        const bookingDoc: any = {
            _id: new Types.ObjectId(),
            bookingId: "BK-555",
            offerId: "REQ-555",
            customerId: custId,
            status: "REQUESTED",
            timeline: [],
            save: vi.fn().mockResolvedValue(true),
        };

        vi.spyOn(ServiceOfferModel, "findOne").mockReturnValue(mockQuery(offerDoc) as never);
        vi.spyOn(BookingModel, "findOne").mockResolvedValue(bookingDoc as never);

        const cancelled = await customerService.cancelServiceRequest(
            custId.toHexString(),
            "REQ-555",
            "Rescheduling later"
        );
        expect(cancelled.status).toBe("CANCELLED");
        expect(offerDoc.status).toBe("CANCELLED");
        expect(bookingDoc.status).toBe("CANCELLED");
        expect(cancelled.canCancel).toBe(false);

        await expect(
            customerService.cancelServiceRequest(custId.toHexString(), "REQ-555")
        ).rejects.toMatchObject({ statusCode: 400, code: "CANNOT_CANCEL" });

        // Provider accept transitions existing REQUESTED booking cleanly without creating duplicate
        const pendingOffer: any = {
            _id: new Types.ObjectId(),
            offerId: "REQ-777",
            bookingId: "BK-777",
            customerId: custId,
            customerName: "Arjun",
            customerPhone: "+919000000111",
            providerId: provId,
            serviceName: "MCB Check",
            category: "Electrician",
            address: "Dinhata",
            requestedDate: "2099-05-10",
            preferredTime: "14:00",
            budget: 400,
            status: "PENDING",
            expiresAt: new Date(Date.now() + 60_000),
            save: vi.fn().mockResolvedValue(true),
        };
        const existingReqBooking: any = {
            _id: new Types.ObjectId(),
            bookingId: "BK-777",
            offerId: "REQ-777",
            amount: 400,
            status: "REQUESTED",
            timeline: [{ status: "REQUESTED", note: "Created" }],
            save: vi.fn().mockImplementation(function (this: any) {
                return Promise.resolve(this);
            }),
        };

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: provId,
            fullName: "Subrata",
            role: "provider",
            status: "active",
            providerProfile: { kycStatus: "verified" },
        } as never);
        vi.spyOn(ServiceOfferModel, "findOne").mockResolvedValue(pendingOffer as never);
        vi.spyOn(ServiceOfferModel, "findOneAndUpdate").mockResolvedValue({
            ...pendingOffer,
            status: "ACCEPTED",
        } as never);
        vi.spyOn(BookingModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
        } as never);
        vi.spyOn(BookingModel, "findOne").mockResolvedValue(existingReqBooking as never);
        const createSpy = vi.spyOn(BookingModel, "create");

        const acceptRes = await providerService.respondToRequest(
            provId.toHexString(),
            "REQ-777",
            "accept"
        );
        expect(createSpy).not.toHaveBeenCalled();
        expect(existingReqBooking.save).toHaveBeenCalled();
        expect(acceptRes.bookingId).toBe("BK-777");
        expect(acceptRes.status).toBe("PROVIDER_ACCEPTED");
    });

    it("assigns only the requested preferredProviderId and rejects instead of substituting another provider when unavailable", async () => {
        const custId = new Types.ObjectId();
        const requestedProvId = new Types.ObjectId();

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Siraj Ali",
            mobile: "+918116245321",
        } as never);

        // Preferred provider is available for the requested slot
        vi.spyOn(UserModel, "findOne").mockResolvedValue({
            _id: requestedProvId,
            id: requestedProvId.toHexString(),
            fullName: "Monidip Mukherjee",
            role: "provider",
            status: "active",
            location: { city: "Kolkata", pinCode: "700001" },
            providerProfile: {
                kycStatus: "verified",
                isAvailable: true,
                mainCategory: "Electrician",
                workingStart: "08:00",
                workingEnd: "23:59",
            },
        } as never);
        vi.spyOn(UserModel, "find").mockReturnValue(mockQuery([] as any));
        vi.spyOn(BookingModel, "findOne").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }),
        } as never);

        let createdBooking: any = null;
        vi.spyOn(BookingModel, "create").mockImplementation(async (doc: any) => {
            createdBooking = doc;
            return { ...doc, _id: new Types.ObjectId() };
        });
        vi.spyOn(ServiceOfferModel, "create").mockImplementation(async (doc: any) => ({
            ...doc,
            _id: new Types.ObjectId(),
            toObject: () => doc,
        }));

        const futureDate = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
        const res = await customerService.createServiceRequest(custId.toHexString(), {
            category: "Electrician",
            serviceName: "Electrician Visit — Monidip Mukherjee",
            description: "Please fix it properly",
            address: "Custom Street",
            city: "UnknownCity",
            pinCode: "345345",
            preferredDate: futureDate,
            preferredTime: "10:00",
            urgency: "SCHEDULED",
            preferredProviderId: requestedProvId.toHexString(),
        });

        expect(String(createdBooking.providerId)).toBe(requestedProvId.toHexString());
        expect(res.matchingMeta?.providerAssignedName).toBe("Monidip Mukherjee");

        // Now preferred provider is unavailable -> must throw 409 instead of picking another provider
        vi.spyOn(UserModel, "findOne").mockResolvedValue({
            _id: requestedProvId,
            id: requestedProvId.toHexString(),
            fullName: "Monidip Mukherjee",
            role: "provider",
            status: "active",
            providerProfile: {
                kycStatus: "verified",
                isAvailable: false,
            },
        } as never);

        await expect(
            customerService.createServiceRequest(custId.toHexString(), {
                category: "Electrician",
                serviceName: "Electrician Visit — Monidip Mukherjee",
                description: "Please fix it properly",
                address: "Custom Street",
                city: "UnknownCity",
                pinCode: "345345",
                preferredDate: futureDate,
                preferredTime: "10:00",
                urgency: "SCHEDULED",
                preferredProviderId: requestedProvId.toHexString(),
            })
        ).rejects.toMatchObject({
            statusCode: 409,
            code: "PREFERRED_PROVIDER_UNAVAILABLE",
        });

        // If preferred provider declines, reassignOfferToNextEligibleProvider must mark NO_MATCH instead of assigning another provider
        const offerWithPref: any = {
            offerId: "REQ-PREF-1",
            bookingId: "BK-PREF-1",
            preferredProviderId: requestedProvId,
            category: "Electrician",
            serviceName: "Electrician Visit",
            requestedDate: futureDate,
            preferredTime: "10:00",
            status: "PENDING",
            matchingMeta: {},
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(BookingModel, "updateOne").mockResolvedValue({} as never);

        const reassignRes = await providerService.reassignOfferToNextEligibleProvider(
            offerWithPref,
            requestedProvId.toHexString(),
            "Provider declined"
        );
        expect(reassignRes.reassignedToProviderId).toBeUndefined();
        expect(offerWithPref.status).toBe("NO_MATCH");
    });
});
