import { Types } from "mongoose";
import { describe, expect, it } from "vitest";
import { PlatformPreferencesModel } from "../admin/platformPreferences.model.js";
import { updateProfileSchema } from "../providers/provider.validation.js";
import { UserModel } from "../users/user.model.js";
import {
    OngoingEngagementModel,
    OngoingServiceEnquiryModel,
    ProviderEnquiryResponseModel,
    adminOngoingEnquiriesPreferencesSchema,
    createOngoingEnquirySchema,
    submitOngoingProposalSchema,
} from "./index.js";

describe("Ongoing Service Enquiry Batch 1 – Models, Schemas & Preferences", () => {
    it("validates OngoingServiceEnquiryModel with WEEKLY + INDEFINITE and rejects INDEFINITE as frequency", () => {
        const customerId = new Types.ObjectId();
        const validDoc = new OngoingServiceEnquiryModel({
            enquiryId: "ONQ-1001",
            customerId,
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceName: "Office Electrical Maintenance",
            description: "Weekly inspection and preventive maintenance of switchboards.",
            location: {
                address: "12 Station Road",
                locality: "Cooch Behar Sadar",
                pinCode: "736101",
            },
            frequency: "WEEKLY",
            durationType: "INDEFINITE",
            startDate: "2026-12-10",
            preferredDays: ["Monday", "Thursday"],
            preferredTimeWindow: "10:00 - 12:00",
            dispatchMode: "BROADCAST",
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        });
        expect(validDoc.validateSync()).toBeUndefined();
        expect(validDoc.status).toBe("OPEN");
        expect(validDoc.extensionCount).toBe(0);

        const invalidFreqDoc = new OngoingServiceEnquiryModel({
            enquiryId: "ONQ-1002",
            customerId,
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceName: "Office Electrical Maintenance",
            description: "Weekly inspection and preventive maintenance.",
            location: {
                address: "12 Station Road",
                locality: "Cooch Behar Sadar",
                pinCode: "736101",
            },
            frequency: "INDEFINITE" as never,
            durationType: "INDEFINITE",
            startDate: "2026-12-10",
            preferredTimeWindow: "10:00 - 12:00",
            dispatchMode: "BROADCAST",
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        });
        expect(invalidFreqDoc.validateSync()?.errors.frequency).toBeDefined();
    });

    it("validates ProviderEnquiryResponseModel states and pricing bases", () => {
        const doc = new ProviderEnquiryResponseModel({
            responseId: "PROP-1001",
            enquiryObjectId: new Types.ObjectId(),
            providerId: new Types.ObjectId(),
            status: "PROPOSAL_SUBMITTED",
            proposedRate: 2500,
            pricingBasis: "PER_MONTH",
            proposedSchedule: "Mondays & Thursdays, 10:00 AM",
            proposedStartDate: "2026-12-10",
            termsAndConditions: "Includes routine checkup; spare parts billed separately.",
        });
        expect(doc.validateSync()).toBeUndefined();
    });

    it("validates OngoingEngagementModel independent of BookingModel", () => {
        const doc = new OngoingEngagementModel({
            engagementId: "ENG-1001",
            enquiryObjectId: new Types.ObjectId(),
            selectedResponseObjectId: new Types.ObjectId(),
            customerId: new Types.ObjectId(),
            providerId: new Types.ObjectId(),
            serviceSnapshot: {
                categoryId: "cat-electrician",
                categoryName: "Electrician",
                serviceName: "Office Electrical Maintenance",
                description: "Weekly preventive maintenance.",
                location: {
                    address: "12 Station Road",
                    locality: "Cooch Behar Sadar",
                    pinCode: "736101",
                },
            },
            agreedPrice: 2500,
            pricingBasis: "PER_MONTH",
            agreedFrequency: "WEEKLY",
            recurringSchedule: {
                preferredDays: ["Monday", "Thursday"],
                preferredTimeWindow: "10:00 - 12:00",
            },
            startDate: "2026-12-10",
            durationType: "INDEFINITE",
        });
        expect(doc.validateSync()).toBeUndefined();
        expect(doc.status).toBe("ACTIVE");
    });

    it("defaults provider acceptingOngoingEnquiries to false and PlatformPreferences ongoingEnquiries to enabled=true, defaultExpiryDays=7", () => {
        const provider = new UserModel({
            fullName: "Test Provider",
            email: "provider.ongoing@example.com",
            mobile: "9876543210",
            role: "provider",
        });
        expect(provider.providerProfile?.acceptingOngoingEnquiries).toBe(false);
        expect(provider.providerProfile?.isAvailable).toBe(true);

        const prefs = new PlatformPreferencesModel({});
        expect(prefs.ongoingEnquiries?.enabled).toBe(true);
        expect(prefs.ongoingEnquiries?.defaultExpiryDays).toBe(7);
        expect(prefs.ongoingEnquiries?.maxExtensions).toBe(3);

        expect(
            updateProfileSchema.safeParse({ acceptingOngoingEnquiries: true }).success
        ).toBe(true);
        expect(
            adminOngoingEnquiriesPreferencesSchema.safeParse({
                enabled: true,
                defaultExpiryDays: 7,
                maxExtensions: 3,
            }).success
        ).toBe(true);
    });

    it("enforces Zod cross-field rules on createOngoingEnquirySchema and submitOngoingProposalSchema", () => {
        const missingEndDate = createOngoingEnquirySchema.safeParse({
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceName: "Electrical Maintenance",
            description: "Need regular electrical checkup for 3 months.",
            location: {
                address: "12 Station Road",
                locality: "Cooch Behar Sadar",
                pinCode: "736101",
            },
            frequency: "WEEKLY",
            durationType: "FIXED",
            startDate: "2026-12-10",
            preferredTimeWindow: "10:00 - 12:00",
            dispatchMode: "BROADCAST",
        });
        expect(missingEndDate.success).toBe(false);

        const missingDirectProvider = createOngoingEnquirySchema.safeParse({
            categoryId: "cat-electrician",
            categoryName: "Electrician",
            serviceName: "Electrical Maintenance",
            description: "Need regular electrical checkup indefinitely.",
            location: {
                address: "12 Station Road",
                locality: "Cooch Behar Sadar",
                pinCode: "736101",
            },
            frequency: "MONTHLY",
            durationType: "INDEFINITE",
            startDate: "2026-12-10",
            preferredTimeWindow: "10:00 - 12:00",
            dispatchMode: "DIRECT",
        });
        expect(missingDirectProvider.success).toBe(false);

        const validProposal = submitOngoingProposalSchema.safeParse({
            proposedRate: 1500,
            pricingBasis: "PER_MONTH",
            proposedSchedule: "Every Monday 10 AM",
            proposedStartDate: "2026-12-10",
            termsAndConditions: "Standard monthly preventive maintenance.",
        });
        expect(validProposal.success).toBe(true);
    });

    it("declares required unique and lookup indexes on all three schemas", () => {
        const enquiryIndexes = OngoingServiceEnquiryModel.schema.indexes();
        const responseIndexes = ProviderEnquiryResponseModel.schema.indexes();
        const engagementIndexes = OngoingEngagementModel.schema.indexes();

        expect(enquiryIndexes).toEqual(
            expect.arrayContaining([
                [{ customerId: 1, status: 1, createdAt: -1 }, expect.any(Object)],
                [{ status: 1, expiresAt: 1 }, expect.any(Object)],
                [{ invitedProviderId: 1, status: 1 }, expect.objectContaining({ partialFilterExpression: { invitedProviderId: { $type: "objectId" } } })],
            ])
        );
        expect(responseIndexes).toEqual(
            expect.arrayContaining([
                [{ enquiryObjectId: 1, providerId: 1 }, expect.objectContaining({ unique: true })],
                [{ providerId: 1, status: 1, createdAt: -1 }, expect.any(Object)],
            ])
        );
        expect(engagementIndexes).toEqual(
            expect.arrayContaining([
                [{ customerId: 1, status: 1, createdAt: -1 }, expect.any(Object)],
                [{ providerId: 1, status: 1, createdAt: -1 }, expect.any(Object)],
            ])
        );
    });
});
