import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { createServiceRequestSchema } from "./customer.validation.js";
import { customerService } from "./customer.service.js";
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

function mockQuery<T>(value: T) {
    return {
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        populate: vi.fn().mockReturnThis(),
        session: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(value),
        then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
            Promise.resolve(value).then(resolve, reject),
    };
}

describe("Google Maps Phase 1 — Service Request Location Validation & Persistence", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(PlatformPreferencesModel, "findOne").mockResolvedValue({
            matching: { primaryRadiusKm: 5, secondaryRadiusKm: 10 },
            commission: { standardCommissionPercent: 10 },
        } as never);
        vi.spyOn(ServiceCategoryModel, "countDocuments").mockResolvedValue(7 as never);
        vi.spyOn(ServiceCategoryModel, "findOne").mockReturnValue(
            mockQuery(INITIAL_SERVICE_CATALOGUE[0]) as never
        );
        vi.spyOn(ServiceCategoryModel, "find").mockReturnValue(
            mockQuery(INITIAL_SERVICE_CATALOGUE) as never
        );
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);
    });

    it("validates formattedAddress, placeId, and coordinate bounds in createServiceRequestSchema", () => {
        const valid = createServiceRequestSchema.safeParse({
            category: "Electrician",
            serviceName: "Inverter Repair",
            description: "Inverter not charging battery properly.",
            address: "41 Purbalok, Kolkata",
            formattedAddress: "41 Purbalok, Mukundapur, Kolkata, West Bengal 700099, India",
            placeId: "ChIJTestPlaceId123",
            city: "Kolkata",
            pinCode: "700099",
            latitude: 22.4956,
            longitude: 88.3971,
            preferredDate: "2026-12-10",
            preferredTime: "10:30",
        });
        expect(valid.success).toBe(true);

        const outOfBounds = createServiceRequestSchema.safeParse({
            category: "Electrician",
            serviceName: "Inverter Repair",
            description: "Inverter not charging battery properly.",
            address: "41 Purbalok, Kolkata",
            city: "Kolkata",
            pinCode: "700099",
            latitude: 95,
            longitude: 88.3971,
            preferredDate: "2026-12-10",
            preferredTime: "10:30",
        });
        expect(outOfBounds.success).toBe(false);

        const zeroZero = createServiceRequestSchema.safeParse({
            category: "Electrician",
            serviceName: "Inverter Repair",
            description: "Inverter not charging battery properly.",
            address: "41 Purbalok, Kolkata",
            city: "Kolkata",
            pinCode: "700099",
            latitude: 0,
            longitude: 0,
            preferredDate: "2026-12-10",
            preferredTime: "10:30",
        });
        expect(zeroZero.success).toBe(false);

        const mismatched = createServiceRequestSchema.safeParse({
            category: "Electrician",
            serviceName: "Inverter Repair",
            description: "Inverter not charging battery properly.",
            address: "41 Purbalok, Kolkata",
            city: "Kolkata",
            pinCode: "700099",
            latitude: 22.4956,
            preferredDate: "2026-12-10",
            preferredTime: "10:30",
        });
        expect(mismatched.success).toBe(false);
    });

    it("stores formattedAddress, placeId, and GeoJSON [longitude, latitude] on ServiceOfferModel", async () => {
        const customerId = new Types.ObjectId("507f1f77bcf86cd799439099");
        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: customerId,
            id: String(customerId),
            fullName: "Chottu Sharma",
            mobile: "9876543210",
            role: "customer",
        } as never);
        vi.spyOn(UserModel, "find").mockReturnValue(mockQuery([]) as never);
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({ acknowledged: true } as never);
        vi.spyOn(BookingModel, "create").mockResolvedValue({ bookingId: "BK-123456" } as never);

        let createdOfferDoc: any = null;
        vi.spyOn(ServiceOfferModel, "create").mockImplementation((async (doc: any) => {
            createdOfferDoc = doc;
            return {
                ...doc,
                toObject: () => doc,
            };
        }) as never);

        await customerService.createServiceRequest(String(customerId), {
            category: "Electrician",
            serviceName: "Electrician Visit",
            description: "Main switchboard inspection needed urgently.",
            address: "41 Purbalok",
            formattedAddress: "41 Purbalok, Mukundapur, Kolkata 700099, India",
            placeId: "ChIJGooglePlaceXYZ",
            city: "Kolkata",
            pinCode: "700099",
            latitude: 22.4956,
            longitude: 88.3971,
            preferredDate: "2099-12-10",
            preferredTime: "11:00",
            urgency: "SCHEDULED",
        });

        expect(createdOfferDoc.formattedAddress).toBe(
            "41 Purbalok, Mukundapur, Kolkata 700099, India"
        );
        expect(createdOfferDoc.placeId).toBe("ChIJGooglePlaceXYZ");
        expect(createdOfferDoc.latitude).toBe(22.4956);
        expect(createdOfferDoc.longitude).toBe(88.3971);
        expect(createdOfferDoc.locationCoords).toEqual({
            type: "Point",
            coordinates: [88.3971, 22.4956],
        });
    });
});
