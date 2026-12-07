import express from "express";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Types } from "mongoose";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../../middleware/errorHandler.js";
import * as sessionService from "../auth/session.service.js";
import { ongoingEngagementRouter } from "../../routes/ongoingEngagement.routes.js";
import { ongoingEnquiryRouter } from "../../routes/ongoingEnquiry.routes.js";
import { OngoingEngagementModel, ongoingEnquiryService } from "./index.js";

function dispatchToExpress(
    app: express.Express,
    method: string,
    url: string,
    body?: Record<string, unknown>
): Promise<{ status: number; json: any }> {
    return new Promise((resolve, reject) => {
        const socket = new Socket();
        const req = new IncomingMessage(socket);
        req.method = method;
        req.url = url;
        req.headers = {
            host: "localhost",
            ...(body ? { "content-type": "application/json" } : {}),
        };
        if (body !== undefined) {
            (req as any).body = body;
            (req as any)._body = true;
        }

        const res = new ServerResponse(req);
        const chunks: Buffer[] = [];
        const origWrite = res.write.bind(res);
        const origEnd = res.end.bind(res);

        res.write = ((chunk: any, ...rest: any[]) => {
            if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            return origWrite(chunk, ...rest);
        }) as any;

        res.end = ((chunk?: any, ...rest: any[]) => {
            if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            const raw = Buffer.concat(chunks).toString("utf8");
            let parsed: any = raw;
            try {
                parsed = raw ? JSON.parse(raw) : null;
            } catch {
                // keep raw string
            }
            resolve({ status: res.statusCode, json: parsed });
            return origEnd(chunk, ...rest);
        }) as any;

        (app as any)(req, res, (err: unknown) => {
            if (err) reject(err);
        });
    });
}

describe("Ongoing Enquiry & Engagement Routes + Engagement Authorization", () => {
    let app: express.Express;
    const customerId = new Types.ObjectId();
    const providerId = new Types.ObjectId();
    const adminId = new Types.ObjectId();

    const mockAuth = (role: "customer" | "provider" | "admin", userId: Types.ObjectId) => {
        vi.spyOn(sessionService, "authenticateAccess").mockResolvedValue({
            user: {
                id: String(userId),
                _id: userId,
                role,
                status: "active",
                approvalStatus: "approved",
                mustChangePassword: false,
            },
            session: { sessionId: "sess-1", scope: "full" },
        } as never);
    };

    beforeAll(() => {
        app = express();
        app.use((req, _res, next) => next());
        app.use("/api/v1/ongoing-enquiries", ongoingEnquiryRouter);
        app.use("/api/v1/ongoing-engagements", ongoingEngagementRouter);
        app.use(errorHandler);
    });

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("resolves /provider and /provider/history before /:enquiryId and enforces role auth", async () => {
        mockAuth("provider", providerId);
        const listProviderSpy = vi
            .spyOn(ongoingEnquiryService, "listProviderEnquiries")
            .mockResolvedValue([
                { response: { responseId: "RESP-1" }, enquiry: { enquiryId: "ONQ-1" } },
            ] as never);
        const historySpy = vi
            .spyOn(ongoingEnquiryService, "listProviderProposalHistory")
            .mockResolvedValue([] as never);
        const detailSpy = vi.spyOn(ongoingEnquiryService, "getCustomerEnquiryDetail");

        const res1 = await dispatchToExpress(app, "GET", "/api/v1/ongoing-enquiries/provider");
        expect(res1.status).toBe(200);
        expect(listProviderSpy).toHaveBeenCalledWith(String(providerId));
        expect(detailSpy).not.toHaveBeenCalled();

        const res2 = await dispatchToExpress(
            app,
            "GET",
            "/api/v1/ongoing-enquiries/provider/history"
        );
        expect(res2.status).toBe(200);
        expect(historySpy).toHaveBeenCalledWith(String(providerId));
        expect(detailSpy).not.toHaveBeenCalled();

        // Provider cannot hit customer-only /customer or /:enquiryId
        const res3 = await dispatchToExpress(app, "GET", "/api/v1/ongoing-enquiries/customer");
        expect(res3.status).toBe(403);
        const res4 = await dispatchToExpress(app, "GET", "/api/v1/ongoing-enquiries/ONQ-123");
        expect(res4.status).toBe(403);
    });

    it("resolves customer /customer and /:enquiryId routes", async () => {
        mockAuth("customer", customerId);
        const listCustSpy = vi
            .spyOn(ongoingEnquiryService, "listCustomerEnquiries")
            .mockResolvedValue([] as never);
        const detailSpy = vi
            .spyOn(ongoingEnquiryService, "getCustomerEnquiryDetail")
            .mockResolvedValue({ enquiry: { enquiryId: "ONQ-123" }, responses: [] } as never);

        const res1 = await dispatchToExpress(app, "GET", "/api/v1/ongoing-enquiries/customer");
        expect(res1.status).toBe(200);
        expect(listCustSpy).toHaveBeenCalledWith(String(customerId));

        const res2 = await dispatchToExpress(app, "GET", "/api/v1/ongoing-enquiries/ONQ-123");
        expect(res2.status).toBe(200);
        expect(detailSpy).toHaveBeenCalledWith(String(customerId), "ONQ-123");
    });

    it("keeps Admin actions out of customer endpoints that bypass the audited Admin API", async () => {
        mockAuth("admin", adminId);
        const extendSpy = vi.spyOn(ongoingEnquiryService, "extendEnquiryDeadline");
        const cancelSpy = vi.spyOn(ongoingEnquiryService, "cancelEnquiry");
        const repostSpy = vi.spyOn(ongoingEnquiryService, "repostEnquiry");
        const selectSpy = vi.spyOn(ongoingEnquiryService, "selectProposal");

        const extend = await dispatchToExpress(app, "PATCH", "/api/v1/ongoing-enquiries/ONQ-123/extend", {
            extraDays: 7,
        });
        const cancel = await dispatchToExpress(app, "PATCH", "/api/v1/ongoing-enquiries/ONQ-123/cancel", {
            reason: "Admin action must use audited route",
        });
        const repost = await dispatchToExpress(app, "POST", "/api/v1/ongoing-enquiries/ONQ-123/repost", {
            reason: "Admin action must use audited route",
        });
        const select = await dispatchToExpress(app, "POST", "/api/v1/ongoing-enquiries/ONQ-123/select-proposal", {
            responseId: "RESP-1",
        });

        expect([extend.status, cancel.status, repost.status, select.status]).toEqual([403, 403, 403, 403]);
        expect(extendSpy).not.toHaveBeenCalled();
        expect(cancelSpy).not.toHaveBeenCalled();
        expect(repostSpy).not.toHaveBeenCalled();
        expect(selectSpy).not.toHaveBeenCalled();
    });

    it("enforces role-based engagement status transitions, reason requirement, and audit history", async () => {
        const makeEngagement = (status: "ACTIVE" | "PAUSED" | "COMPLETED" = "ACTIVE") => ({
            _id: new Types.ObjectId(),
            engagementId: "ENG-9001",
            customerId,
            providerId,
            status,
            statusHistory: [] as any[],
            save: vi.fn().mockResolvedValue(undefined),
            toObject() {
                return { ...this, save: undefined, toObject: undefined };
            },
        });

        // 1. Provider cannot mark engagement COMPLETED
        mockAuth("provider", providerId);
        vi.spyOn(OngoingEngagementModel, "findOne").mockResolvedValue(makeEngagement("ACTIVE") as never);
        const resForbidden = await dispatchToExpress(
            app,
            "PATCH",
            "/api/v1/ongoing-engagements/ENG-9001/status",
            { status: "COMPLETED" }
        );
        expect(resForbidden.status).toBe(403);

        // 2. Customer cannot terminate without a reason
        mockAuth("customer", customerId);
        vi.spyOn(OngoingEngagementModel, "findOne").mockResolvedValue(makeEngagement("ACTIVE") as never);
        const resNoReason = await dispatchToExpress(
            app,
            "PATCH",
            "/api/v1/ongoing-engagements/ENG-9001/status",
            { status: "TERMINATED" }
        );
        expect(resNoReason.status).toBe(400);

        // 3. No-op ACTIVE -> ACTIVE rejected
        vi.spyOn(OngoingEngagementModel, "findOne").mockResolvedValue(makeEngagement("ACTIVE") as never);
        const resNoop = await dispatchToExpress(
            app,
            "PATCH",
            "/api/v1/ongoing-engagements/ENG-9001/status",
            { status: "ACTIVE" }
        );
        expect(resNoop.status).toBe(409);

        // 4. Admin must use the dedicated audited admin endpoint
        mockAuth("admin", adminId);
        const eng = makeEngagement("ACTIVE");
        vi.spyOn(OngoingEngagementModel, "findOne").mockResolvedValue(eng as never);
        const resAdmin = await dispatchToExpress(
            app,
            "PATCH",
            "/api/v1/ongoing-engagements/ENG-9001/status",
            { status: "TERMINATED", reason: "Policy compliance intervention" }
        );
        expect(resAdmin.status).toBe(403);
        expect(eng.status).toBe("ACTIVE");
        expect(eng.statusHistory).toHaveLength(0);
    });
});
