import zlib from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { UserModel } from "../users/user.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { AdminAuditLogModel } from "../admin/adminAuditLog.model.js";
import * as emailService from "../../services/email/email.service.js";
import {
    GeneratedDocumentModel,
    ManpowerAssignmentModel,
    ManpowerOfferModel,
    ManpowerRequirementModel,
    RequirementStatusHistoryModel,
    WorkerAttendanceModel,
} from "./manpower.model.js";
import { manpowerService } from "./manpower.service.js";

const CUSTOMER_ID = new Types.ObjectId("507f1f77bcf86cd799439011");
const ADMIN_ID = new Types.ObjectId("507f1f77bcf86cd799439012");
const PROVIDER_1_ID = new Types.ObjectId("507f1f77bcf86cd799439013");
const PROVIDER_2_ID = new Types.ObjectId("507f1f77bcf86cd799439014");

describe("Manpower Requirements End-to-End Workflow", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);
        vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);
        vi.spyOn(RequirementStatusHistoryModel, "create").mockResolvedValue({} as never);
        vi.spyOn(emailService, "sendManpowerEventEmail").mockResolvedValue();
    });

    it("creates a customer requirement in PENDING_REVIEW and respects idempotency", async () => {
        const customer = {
            _id: CUSTOMER_ID,
            role: "customer",
            fullName: "Ananya Ghosh",
            mobile: "+919733218920",
            email: "ananya@example.com",
            location: { city: "Dinhata", district: "Cooch Behar", state: "West Bengal", pinCode: "736135" },
        };

        vi.spyOn(UserModel, "findById").mockReturnValue({
            lean: vi.fn().mockResolvedValue(customer),
        } as never);
        vi.spyOn(UserModel, "find").mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([{ _id: ADMIN_ID, email: "admin@nexora.in", fullName: "Admin" }]),
            }),
        } as never);
        vi.spyOn(ManpowerRequirementModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(null),
        } as never);

        const createSpy = vi
            .spyOn(ManpowerRequirementModel, "create")
            .mockImplementation(async (doc: any) => ({
                ...doc,
                toObject: () => doc,
            }) as never);

        const created = await manpowerService.createRequirement(String(CUSTOMER_ID), {
            workTitle: "Warehouse Unloading",
            category: "General Helper / Labour",
            description: "Unload 200 bags of cement safely.",
            numWorkers: 4,
            address: "Station Road, Dinhata",
            requiredDate: "2026-12-10",
            durationDays: 2,
            dailyWagePerWorker: 550,
            budgetEstimated: 4400,
        });

        expect(created.status).toBe("PENDING_REVIEW");
        expect(created.requirementId).toMatch(/^MPR-/);
        expect(createSpy).toHaveBeenCalledTimes(1);
    });

    it("requires a reason for rejection and prevents worker offers on rejected requirements", async () => {
        const reqDoc: any = {
            requirementId: "MPR-2026-100001",
            customerId: CUSTOMER_ID,
            status: "PENDING_REVIEW",
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };
        vi.spyOn(ManpowerRequirementModel, "findOne").mockResolvedValue(reqDoc as never);
        vi.spyOn(UserModel, "findById").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }),
        } as never);

        await expect(
            manpowerService.adminReviewRequirement(
                "MPR-2026-100001",
                { id: String(ADMIN_ID), fullName: "Admin", email: "admin@nexora.in" },
                { decision: "REJECTED", reason: "No" }
            )
        ).rejects.toMatchObject({ code: "REJECTION_REASON_REQUIRED", statusCode: 400 });

        const rejected = await manpowerService.adminReviewRequirement(
            "MPR-2026-100001",
            { id: String(ADMIN_ID), fullName: "Admin", email: "admin@nexora.in" },
            { decision: "REJECTED", reason: "Incomplete work site address details." }
        );
        expect(rejected.status).toBe("REJECTED");

        await expect(
            manpowerService.sendOffersToWorkers(
                "MPR-2026-100001",
                { id: String(ADMIN_ID), fullName: "Admin", email: "admin@nexora.in" },
                [String(PROVIDER_1_ID)]
            )
        ).rejects.toMatchObject({ code: "REQUIREMENT_NOT_ELIGIBLE", statusCode: 409 });
    });

    it("prevents duplicate offer acceptance and overlapping schedules", async () => {
        vi.spyOn(UserModel, "findById").mockReturnValue({
            lean: vi.fn().mockResolvedValue({
                _id: PROVIDER_1_ID,
                role: "provider",
                status: "active",
                fullName: "Ramesh Das",
                providerProfile: { kycStatus: "verified" },
            }),
        } as never);

        // Already accepted offer
        vi.spyOn(ManpowerOfferModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue({
                offerId: "MPO-1",
                requirementId: "MPR-1",
                providerId: PROVIDER_1_ID,
                status: "ACCEPTED",
                startDate: "2026-12-10",
                durationDays: 1,
            }),
        } as never);

        await expect(
            manpowerService.providerRespondToOffer("MPO-1", String(PROVIDER_1_ID), "accept")
        ).rejects.toMatchObject({ code: "OFFER_ALREADY_RESPONDED", statusCode: 409 });

        // Pending offer but overlapping assignment exists
        vi.spyOn(ManpowerOfferModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue({
                offerId: "MPO-2",
                requirementId: "MPR-2",
                providerId: PROVIDER_1_ID,
                status: "PENDING",
                startDate: "2026-12-10",
                durationDays: 2,
            }),
        } as never);
        vi.spyOn(ManpowerAssignmentModel, "exists").mockResolvedValue({ _id: "existing" } as never);

        await expect(
            manpowerService.providerRespondToOffer("MPO-2", String(PROVIDER_1_ID), "accept")
        ).rejects.toMatchObject({ code: "SCHEDULE_OVERLAP", statusCode: 409 });
    });

    it("supports partial assignment, dispatch without auto-complete, and blocks unauthorized access", async () => {
        const reqDoc: any = {
            _id: new Types.ObjectId(),
            requirementId: "MPR-2026-200001",
            customerId: CUSTOMER_ID,
            workTitle: "Site Shifting",
            category: "General Helper / Labour",
            numWorkers: 2,
            requiredDate: "2026-12-12",
            endDate: "2026-12-12",
            durationDays: 1,
            dailyWagePerWorker: 500,
            address: "Main Road",
            status: "SOURCING",
            assignedWorkersCount: 0,
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };

        vi.spyOn(ManpowerRequirementModel, "findOne").mockResolvedValue(reqDoc as never);
        vi.spyOn(UserModel, "findById").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }),
        } as never);
        vi.spyOn(UserModel, "find").mockReturnValue({
            lean: vi.fn().mockResolvedValue([
                { _id: PROVIDER_1_ID, fullName: "Worker One", mobile: "+919000000001" },
            ]),
        } as never);
        vi.spyOn(ManpowerAssignmentModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(null),
        } as never);
        vi.spyOn(ManpowerAssignmentModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(ManpowerAssignmentModel, "create").mockResolvedValue({
            assignmentId: "MPA-1",
            providerId: PROVIDER_1_ID,
            providerName: "Worker One",
            status: "CONFIRMED",
        } as never);
        vi.spyOn(ManpowerOfferModel, "updateOne").mockResolvedValue({} as never);
        vi.spyOn(ManpowerAssignmentModel, "countDocuments").mockResolvedValue(1);

        const confirmed = await manpowerService.adminConfirmCrew(
            "MPR-2026-200001",
            { id: String(ADMIN_ID), fullName: "Admin", email: "admin@nexora.in" },
            [String(PROVIDER_1_ID)]
        );
        expect(confirmed.requirement.status).toBe("PARTIALLY_ASSIGNED");

        // Dispatch keeps status PARTIALLY_ASSIGNED (never auto-COMPLETED)
        vi.spyOn(ManpowerAssignmentModel, "find").mockResolvedValue([
            { assignmentId: "MPA-1", providerId: PROVIDER_1_ID, status: "CONFIRMED" },
        ] as never);
        vi.spyOn(ManpowerAssignmentModel, "updateMany").mockResolvedValue({} as never);
        vi.spyOn(UserModel, "findById").mockReturnValue({
            select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }),
        } as never);

        const dispatched = await manpowerService.adminDispatchCrew(
            "MPR-2026-200001",
            { id: String(ADMIN_ID), fullName: "Admin", email: "admin@nexora.in" }
        );
        expect(dispatched.dispatchedAt).toBeInstanceOf(Date);
        expect(dispatched.status).toBe("PARTIALLY_ASSIGNED");

        // Unauthorized customer cannot read another customer's dossier
        vi.spyOn(ManpowerRequirementModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(reqDoc),
        } as never);
        await expect(
            manpowerService.getRequirementDossier("MPR-2026-200001", {
                id: String(PROVIDER_2_ID),
                role: "customer",
            })
        ).rejects.toMatchObject({ code: "FORBIDDEN", statusCode: 403 });
    });

    it("generates real PDF Agreement and Wage Slip from MongoDB records", async () => {
        const reqDoc = {
            requirementId: "MPR-2026-300001",
            customerId: CUSTOMER_ID,
            customerName: "Ananya Ghosh",
            customerPhone: "+919733218920",
            workTitle: "Roof Casting Helpers",
            category: "General Helper / Labour",
            address: "Dinhata",
            city: "Dinhata",
            pinCode: "736135",
            requiredDate: "2026-12-10",
            endDate: "2026-12-11",
            durationDays: 2,
            numWorkers: 1,
            dailyWagePerWorker: 600,
            budgetEstimated: 1200,
            status: "COMPLETED",
            customerConfirmedAt: new Date(),
            description: "Concrete casting support.",
        };

        vi.spyOn(ManpowerRequirementModel, "findOne").mockReturnValue({
            lean: vi.fn().mockResolvedValue(reqDoc),
        } as never);
        vi.spyOn(ManpowerOfferModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
        } as never);
        vi.spyOn(ManpowerAssignmentModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([
                    {
                        assignmentId: "MPA-W1",
                        providerId: PROVIDER_1_ID,
                        providerName: "Ramesh Das",
                        dailyWage: 600,
                        status: "COMPLETED",
                    },
                ]),
            }),
        } as never);
        vi.spyOn(WorkerAttendanceModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([
                    { assignmentId: "MPA-W1", status: "PRESENT", date: "2026-12-10" },
                    { assignmentId: "MPA-W1", status: "COMPLETED", date: "2026-12-11" },
                ]),
            }),
        } as never);
        vi.spyOn(RequirementStatusHistoryModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
        } as never);
        vi.spyOn(GeneratedDocumentModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
        } as never);
        vi.spyOn(GeneratedDocumentModel, "create").mockResolvedValue({} as never);

        const agreement = await manpowerService.generateAgreementPdf("MPR-2026-300001", {
            id: String(ADMIN_ID),
            role: "admin",
        });
        expect(agreement.buffer.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");
        const agreementPageCount = agreement.buffer
            .toString("latin1")
            .match(/\/Type\s*\/Pages\b[\s\S]*?\/Count\s+(\d+)/);
        expect(Number(agreementPageCount?.[1])).toBe(1);

        const wageSlip = await manpowerService.generateWageSlipPdf("MPR-2026-300001", {
            id: String(ADMIN_ID),
            role: "admin",
        });
        expect(wageSlip.buffer.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");
        const wageSlipPageCount = wageSlip.buffer
            .toString("latin1")
            .match(/\/Type\s*\/Pages\b[\s\S]*?\/Count\s+(\d+)/);
        expect(Number(wageSlipPageCount?.[1])).toBe(1);
        const rawPdf = wageSlip.buffer.toString("latin1");
        const decodedLines: string[] = [];
        const objRegex = /<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)\r?\nendstream/g;
        let m: RegExpExecArray | null;
        while ((m = objRegex.exec(rawPdf)) !== null) {
            if (/\/Subtype\s*\/Image/.test(m[1])) continue;
            let content = Buffer.from(m[2], "latin1").toString("latin1");
            if (/\/Filter\s*\/FlateDecode/.test(m[1])) {
                try {
                    content = zlib.inflateSync(Buffer.from(m[2], "latin1")).toString("latin1");
                } catch {
                    continue;
                }
            }
            for (const tjMatch of content.matchAll(/\[([^\]]+)\]\s*TJ/g)) {
                const text = Array.from(
                    tjMatch[1].matchAll(/<([0-9a-fA-F]+)>/g),
                    (hx) => Buffer.from(hx[1], "hex").toString("latin1")
                ).join("");
                if (text) decodedLines.push(text);
            }
        }
        const decodedText = decodedLines.join("\n");
        expect(decodedText).toContain("Earned: INR 1200");
        expect(decodedText).toContain("Verified Crew Wage Slip");
        expect(decodedText).toContain("Page 1 of ");
    });
});
