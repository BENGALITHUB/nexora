import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { customerService } from "./customer.service.js";
import { customerController } from "./customer.controller.js";
import { errorHandler } from "../../middleware/errorHandler.js";
import { MediaModel } from "../media/media.model.js";
import { UserModel } from "../users/user.model.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
    SupportTicketModel,
} from "../providers/provider.model.js";
import {
    CustomerMessageModel,
    CustomerNotificationModel,
    CustomerReviewModel,
    ManpowerRequirementModel,
    SavedAddressModel,
} from "./customer.model.js";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";

function mockQuery<T>(value: T) {
    const query: any = {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        populate: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
    return query;
}

describe("NEXORA Customer Portal Backend Service & Isolation", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
    });

    it("throws CUSTOMER_NOT_FOUND instead of returning dummy data when customer does not exist", async () => {
        vi.spyOn(UserModel, "findById").mockResolvedValue(null as never);

        await expect(
            customerService.getCustomerOverview(new Types.ObjectId().toHexString())
        ).rejects.toMatchObject({
            statusCode: 404,
            code: "CUSTOMER_NOT_FOUND",
        });
    });

    it("returns exact zero stats and authentic profile fields for two isolated customers", async () => {
        const custAId = new Types.ObjectId();
        const custBId = new Types.ObjectId();

        const customerA = {
            _id: custAId,
            id: custAId.toHexString(),
            fullName: "Rahul Chatterjee",
            email: "rahul@example.com",
            mobile: "+919000000001",
            role: "customer",
            status: "active",
            emailVerified: true,
            phoneVerified: true,
            location: {
                address: "Station Para, Siliguri",
                city: "Siliguri",
                district: "Darjeeling",
                state: "West Bengal",
                pinCode: "734001",
            },
            customerProfile: {
                smsUpdates: false,
                otpAlerts: true,
                promoNotifications: true,
                language: "bn",
                preferredLocation: "Siliguri (734001)",
            },
            createdAt: new Date("2026-10-01T10:00:00.000Z"),
        };

        const customerB = {
            _id: custBId,
            id: custBId.toHexString(),
            fullName: "Meera Dey",
            email: "meera@example.com",
            mobile: "+919000000002",
            role: "customer",
            status: "active",
            emailVerified: true,
            phoneVerified: false,
            location: {
                address: "College Road, Jalpaiguri",
                city: "Jalpaiguri",
                district: "Jalpaiguri",
                state: "West Bengal",
                pinCode: "735101",
            },
            createdAt: new Date("2026-11-15T10:00:00.000Z"),
        };

        vi.spyOn(UserModel, "findById").mockImplementation((id: any) => {
            if (String(id) === custAId.toHexString()) return Promise.resolve(customerA) as never;
            if (String(id) === custBId.toHexString()) return Promise.resolve(customerB) as never;
            return Promise.resolve(null) as never;
        });

        vi.spyOn(BookingModel, "find").mockImplementation((filter: any) => {
            if (String(filter?.customerId) === custBId.toHexString()) {
                return mockQuery([
                    {
                        _id: new Types.ObjectId(),
                        bookingId: "BK-2001",
                        serviceName: "Split AC Jet Cleaning",
                        category: "AC Technician",
                        providerId: {
                            _id: new Types.ObjectId(),
                            fullName: "Arjun Saha",
                            mobile: "+919111111111",
                            providerProfile: { mainCategory: "AC Technician" },
                        },
                        scheduledDate: "2026-12-03",
                        scheduledTime: "10:00 AM",
                        address: "College Road, Jalpaiguri",
                        amount: 650,
                        paymentMethod: "CASH",
                        paymentStatus: "PENDING",
                        serviceOtp: "8821",
                        status: "PROVIDER_ACCEPTED",
                        timeline: [],
                        createdAt: new Date(),
                    },
                ]);
            }
            return mockQuery([]);
        });

        vi.spyOn(ServiceOfferModel, "find").mockImplementation((filter: any) => {
            if (String(filter?.customerId) === custBId.toHexString()) {
                return mockQuery([
                    {
                        _id: new Types.ObjectId(),
                        offerId: "REQ-901",
                        serviceName: "Inverter Wiring",
                        category: "Electrician",
                        description: "Check inverter fuse",
                        address: "College Road",
                        urgency: "HIGH",
                        requestedDate: "Today",
                        preferredTime: "Morning",
                        budget: 400,
                        status: "PENDING",
                        createdAt: new Date(),
                    },
                ]);
            }
            return mockQuery([]);
        });

        vi.spyOn(ManpowerRequirementModel, "find").mockImplementation(() => mockQuery([]));
        vi.spyOn(CustomerReviewModel, "find").mockImplementation(() => mockQuery([]));

        // Account A: new account with 0 bookings/requests must show 0s, NOT fake 5/1/4/1
        const overviewA = await customerService.getCustomerOverview(custAId.toHexString());
        expect(overviewA.customer.fullName).toBe("Rahul Chatterjee");
        expect(overviewA.customer.email).toBe("rahul@example.com");
        expect(overviewA.customer.profilePhoto).toBe("");
        expect(overviewA.stats).toEqual({
            totalBookings: 0,
            activeBookings: 0,
            completedServices: 0,
            pendingRequests: 0,
        });
        expect(overviewA.customer.preferences?.language).toBe("bn");

        // Account B: sees only her own bookings & requests
        const overviewB = await customerService.getCustomerOverview(custBId.toHexString());
        expect(overviewB.customer.fullName).toBe("Meera Dey");
        expect(overviewB.stats).toEqual({
            totalBookings: 1,
            activeBookings: 1,
            completedServices: 0,
            pendingRequests: 1,
        });
        expect(overviewB.upcomingBookings[0].providerName).toBe("Arjun Saha");
    });

    it("queries only verified active providers and omits fake distances/defaults", async () => {
        const provId = new Types.ObjectId();
        const findSpy = vi.spyOn(UserModel, "find").mockReturnValue(
            mockQuery([
                {
                    _id: provId,
                    id: provId.toHexString(),
                    fullName: "Kamal Roy",
                    mobile: "+919800012345",
                    profilePhoto: { secureUrl: "https://cdn.example.com/kamal.jpg" },
                    location: { city: "Cooch Behar", district: "Cooch Behar" },
                    providerProfile: {
                        mainCategory: "Plumber",
                        additionalCategories: [],
                        skills: ["Pipe Fitting"],
                        yearsExperience: 4,
                        expectedCharges: 320,
                        serviceArea: "Cooch Behar Sadar",
                        isAvailable: true,
                        kycStatus: "verified",
                        completedJobsCount: 3,
                        averageRating: 4.5,
                    },
                },
            ]) as never
        );
        vi.spyOn(CustomerReviewModel, "aggregate").mockResolvedValue([
            { _id: provId, avgRating: 4.75, reviewCount: 2 },
        ] as never);
        vi.spyOn(BookingModel, "aggregate").mockResolvedValue([
            { _id: provId, completedCount: 2 },
        ] as never);

        const pros = await customerService.getProfessionals({ category: "Plumber", search: "Kamal" });

        expect(findSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                role: "provider",
                status: "active",
                "providerProfile.kycStatus": "verified",
            })
        );
        expect(pros).toHaveLength(1);
        expect(pros[0]).toMatchObject({
            fullName: "Kamal Roy",
            averageRating: 4.75,
            reviewCount: 2,
            completedJobsCount: 2,
            distanceKm: null,
        });
    });

    it("creates review with real provider name from database and rejects fake provider names", async () => {
        const custId = new Types.ObjectId();
        const provId = new Types.ObjectId();

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Meera Dey",
        } as never);

        const bookingDoc: any = {
            _id: new Types.ObjectId(),
            bookingId: "BK-5510",
            customerId: custId,
            providerId: { _id: provId, fullName: "Suman Barman" },
            serviceName: "MCB Panel Repair",
            status: "PAYMENT_COMPLETED",
            timeline: [],
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(BookingModel, "findOne").mockReturnValue(mockQuery(bookingDoc) as never);
        vi.spyOn(CustomerReviewModel, "exists").mockResolvedValue(null as never);
        const createRevSpy = vi.spyOn(CustomerReviewModel, "create").mockImplementation((doc: any) =>
            Promise.resolve({ ...doc, _id: new Types.ObjectId(), createdAt: new Date() }) as never
        );
        vi.spyOn(CustomerReviewModel, "aggregate").mockResolvedValue([
            { _id: provId, avgRating: 5 },
        ] as never);
        const updateRatingSpy = vi.spyOn(UserModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);

        const review = await customerService.createReview(custId.toHexString(), {
            bookingId: "BK-5510",
            rating: 5,
            comment: "Prompt arrival and clean installation.",
        });

        expect(createRevSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                customerName: "Meera Dey",
                providerName: "Suman Barman",
            })
        );
        expect(review.providerName).toBe("Suman Barman");
        expect(updateRatingSpy).toHaveBeenCalledWith(
            { _id: provId },
            { $set: { "providerProfile.averageRating": 5 } }
        );
    });

    it("updates customer profile, persists default address, notifications, and settings in DB", async () => {
        const custId = new Types.ObjectId();
        const userDoc: any = {
            _id: custId,
            id: custId.toHexString(),
            fullName: "Original Name",
            email: "orig@example.com",
            mobile: "+919000000010",
            role: "customer",
            status: "active",
            location: { address: "Old St", city: "Old City", district: "D1", state: "WB", pinCode: "700001" },
            customerProfile: { smsUpdates: true, otpAlerts: true, promoNotifications: false, language: "en" },
            save: vi.fn().mockResolvedValue(true),
        };

        vi.spyOn(UserModel, "findById").mockResolvedValue(userDoc as never);
        vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(ServiceOfferModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(ManpowerRequirementModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(CustomerReviewModel, "find").mockReturnValue(mockQuery([]) as never);

        const updatedProfile = await customerService.updateCustomerProfile(custId.toHexString(), {
            fullName: "Updated Customer",
            city: "Dinhata",
            pinCode: "736135",
        });

        expect(userDoc.save).toHaveBeenCalled();
        expect(updatedProfile.fullName).toBe("Updated Customer");
        expect(updatedProfile.location.city).toBe("Dinhata");

        const prefs = await customerService.updateCustomerSettings(custId.toHexString(), {
            smsUpdates: false,
            language: "bn",
            preferredLocation: "Dinhata (736135)",
        });
        expect(prefs.smsUpdates).toBe(false);
        expect(prefs.language).toBe("bn");
        expect(prefs.preferredLocation).toBe("Dinhata (736135)");
    });

    it("reads active locations from PlatformPreferences and maps payments cleanly", async () => {
        vi.spyOn(PlatformPreferencesModel, "findOne").mockReturnValue(
            mockQuery({
                locations: {
                    supportedDistricts: [
                        { id: "loc-1", name: "Cooch Behar", state: "WB", active: true, pincodes: ["736101"], serviceRadiusKm: 15 },
                        { id: "loc-2", name: "Inactive", state: "WB", active: false, pincodes: ["000000"], serviceRadiusKm: 5 },
                    ],
                },
            }) as never
        );
        const locs = await customerService.getAvailableLocations();
        expect(locs).toHaveLength(1);
        expect(locs[0].label).toBe("Cooch Behar (736101)");

        const custId = new Types.ObjectId();
        vi.spyOn(BookingModel, "find").mockReturnValue(
            mockQuery([
                {
                    bookingId: "BK-301",
                    serviceName: "Tap Repair",
                    providerId: { fullName: "Ratan Das" },
                    amount: 300,
                    paymentMethod: "ONLINE",
                    paymentStatus: "PAID",
                    scheduledDate: "2026-12-01",
                    updatedAt: new Date("2026-12-01T12:00:00Z"),
                },
            ]) as never
        );
        const payments = await customerService.getPayments(custId.toHexString());
        expect(payments).toHaveLength(1);
        expect(payments[0]).toMatchObject({
            bookingId: "BK-301",
            providerName: "Ratan Das",
            method: "UPI",
            status: "COMPLETED",
            transactionRef: "ONLINE-BK-301",
        });
    });

    it("guards controller routes with 401 when unauthenticated", async () => {
        const req = {} as any;
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
        const next = vi.fn();
        await customerController.getCustomerOverview(req, res, next);
        expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
    });

    it("separates active upcomingBookings from recentBookings history in getCustomerOverview", async () => {
        const custId = new Types.ObjectId();
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Subham Ghosh",
            email: "subham@example.com",
            mobile: "+919000000021",
            role: "customer",
            status: "active",
            location: { address: "MG Road", city: "Cooch Behar", district: "Cooch Behar", state: "WB", pinCode: "736101" },
        } as never);

        const activeBooking = {
            _id: new Types.ObjectId(),
            bookingId: "BK-ACTIVE-1",
            serviceName: "Split AC Repair",
            category: "AC Technician",
            providerId: { _id: new Types.ObjectId(), fullName: "Tapan Roy", mobile: "+919800000011" },
            scheduledDate: "2026-12-05",
            scheduledTime: "11:00 AM",
            address: "MG Road",
            amount: 550,
            paymentMethod: "UPI",
            paymentStatus: "PENDING",
            serviceOtp: "4312",
            status: "PROVIDER_ACCEPTED",
            timeline: [],
            createdAt: new Date("2026-12-02T09:00:00Z"),
        };

        const completedBooking = {
            _id: new Types.ObjectId(),
            bookingId: "BK-HIST-2",
            serviceName: "Switchboard Upgrade",
            category: "Electrician",
            providerId: { _id: new Types.ObjectId(), fullName: "Kamal Roy", mobile: "+919800000012" },
            scheduledDate: "2026-11-28",
            scheduledTime: "04:00 PM",
            address: "MG Road",
            amount: 400,
            paymentMethod: "CASH",
            paymentStatus: "PAID",
            status: "PAYMENT_COMPLETED",
            timeline: [],
            createdAt: new Date("2026-11-28T09:00:00Z"),
        };

        vi.spyOn(BookingModel, "find").mockReturnValue(mockQuery([activeBooking, completedBooking]) as never);
        vi.spyOn(ServiceOfferModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(ManpowerRequirementModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(CustomerReviewModel, "find").mockReturnValue(mockQuery([]) as never);

        const overview = await customerService.getCustomerOverview(custId.toHexString());
        expect(overview.stats).toEqual({
            totalBookings: 2,
            activeBookings: 1,
            completedServices: 1,
            pendingRequests: 0,
        });
        expect(overview.upcomingBookings.map((b) => b.bookingId)).toEqual(["BK-ACTIVE-1"]);
        expect(overview.recentBookings.map((b) => b.bookingId)).toEqual(["BK-ACTIVE-1", "BK-HIST-2"]);
    });

    it("rejects invalid or duplicate customer mobile numbers in updateCustomerProfile", async () => {
        const custId = new Types.ObjectId();
        const userDoc: any = {
            _id: custId,
            id: custId.toHexString(),
            fullName: "Neha Das",
            email: "neha@example.com",
            mobile: "+919000000031",
            role: "customer",
            status: "active",
            location: {},
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(UserModel, "findById").mockResolvedValue(userDoc as never);

        await expect(
            customerService.updateCustomerProfile(custId.toHexString(), { mobile: "12345" })
        ).rejects.toMatchObject({ statusCode: 400, code: "VALIDATION_ERROR" });

        vi.spyOn(UserModel, "exists").mockResolvedValue({ _id: new Types.ObjectId() } as never);
        await expect(
            customerService.updateCustomerProfile(custId.toHexString(), { mobile: "9876543210" })
        ).rejects.toMatchObject({ statusCode: 409, code: "DUPLICATE_MOBILE" });
    });

    it("validates avatar magic bytes and persists profilePhoto update in uploadCustomerAvatar", async () => {
        const custId = new Types.ObjectId();

        await expect(
            customerService.uploadCustomerAvatar(custId.toHexString(), undefined as any)
        ).rejects.toMatchObject({ statusCode: 400, code: "MISSING_FILE" });

        await expect(
            customerService.uploadCustomerAvatar(custId.toHexString(), {
                originalname: "fake.png",
                mimetype: "image/png",
                buffer: Buffer.from("plain-text-not-png"),
            } as any)
        ).rejects.toMatchObject({ statusCode: 400, code: "CORRUPT_OR_SPOOFED_FILE" });

        const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
        vi.spyOn(MediaModel, "findOne").mockResolvedValue({
            publicId: "nexora/customers/test-avatar",
            secureUrl: "https://cdn.example.com/nexora/avatar.png",
            resourceType: "image",
        } as never);
        const updateSpy = vi.spyOn(UserModel, "findByIdAndUpdate").mockResolvedValue({} as never);
        const notifSpy = vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: custId,
            id: custId.toHexString(),
            fullName: "Neha Das",
            email: "neha@example.com",
            mobile: "+919000000031",
            role: "customer",
            status: "active",
            profilePhoto: {
                publicId: "nexora/customers/test-avatar",
                secureUrl: "https://cdn.example.com/nexora/avatar.png",
            },
            location: {},
        } as never);
        vi.spyOn(BookingModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(ServiceOfferModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(ManpowerRequirementModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(CustomerReviewModel, "find").mockReturnValue(mockQuery([]) as never);

        const result = await customerService.uploadCustomerAvatar(custId.toHexString(), {
            originalname: "avatar.png",
            mimetype: "image/png",
            buffer: validPng,
        } as any);

        expect(updateSpy).toHaveBeenCalledWith(custId.toHexString(), {
            profilePhoto: {
                publicId: "nexora/customers/test-avatar",
                secureUrl: "https://cdn.example.com/nexora/avatar.png",
                resourceType: "image",
            },
        });
        expect(notifSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                customerId: custId.toHexString(),
                title: "Profile Photo Updated",
            })
        );
        expect(result.avatarUrl).toBe("https://cdn.example.com/nexora/avatar.png");
        expect(result.customer.profilePhoto).toBe("https://cdn.example.com/nexora/avatar.png");
    });

    it("maps MulterError LIMIT_FILE_SIZE to HTTP 400 in errorHandler", () => {
        const req = {} as any;
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnValue({ json }) } as any;
        const next = vi.fn();

        errorHandler(
            { name: "MulterError", code: "LIMIT_FILE_SIZE", message: "File too large" },
            req,
            res,
            next
        );

        expect(res.status).toHaveBeenCalledWith(400);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: false,
                error: expect.objectContaining({ code: "LIMIT_FILE_SIZE" }),
            })
        );
    });
});
