import express from "express";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessionService from "../auth/session.service.js";
import { errorHandler } from "../../middleware/errorHandler.js";
import { adminRouter } from "../../routes/admin.routes.js";
import { adminOngoingEnquiryService } from "./adminOngoingEnquiry.service.js";

function dispatch(
    app: express.Express,
    method: string,
    url: string,
    body?: Record<string, unknown>
): Promise<{ status: number; json: any }> {
    return new Promise((resolve, reject) => {
        const req = new IncomingMessage(new Socket());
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
        const write = res.write.bind(res);
        const end = res.end.bind(res);
        res.write = ((chunk: any, ...args: any[]) => {
            if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            return write(chunk, ...args);
        }) as any;
        res.end = ((chunk?: any, ...args: any[]) => {
            if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            const raw = Buffer.concat(chunks).toString("utf8");
            let json: any = raw;
            try { json = raw ? JSON.parse(raw) : null; } catch { /* preserve raw body */ }
            resolve({ status: res.statusCode, json });
            return end(chunk, ...args);
        }) as any;
        (app as any)(req, res, (error: unknown) => { if (error) reject(error); });
    });
}

describe("Admin ongoing enquiry Express routes", () => {
    let app: express.Express;
    const adminId = "507f1f77bcf86cd799439011";
    const providerId = "507f1f77bcf86cd799439012";

    function mockAuth(role: "admin" | "provider") {
        vi.spyOn(sessionService, "authenticateAccess").mockResolvedValue({
            user: { id: role === "admin" ? adminId : providerId, role, status: "active", approvalStatus: "approved" },
            session: { sessionId: "session-1", scope: "full" },
        } as never);
    }

    beforeAll(() => {
        app = express();
        app.use("/api/v1/admin", adminRouter);
        app.use(errorHandler);
    });

    beforeEach(() => vi.restoreAllMocks());

    it("serves live overview through Admin authorization and rejects providers", async () => {
        const overview = { totalEnquiries: 12, openEnquiries: 4, totalProposalsReceived: 9 };
        const statsSpy = vi.spyOn(adminOngoingEnquiryService, "getOverviewStats").mockResolvedValue(overview as never);

        mockAuth("admin");
        const adminResponse = await dispatch(app, "GET", "/api/v1/admin/ongoing-enquiries/overview");
        expect(adminResponse.status).toBe(200);
        expect(adminResponse.json).toEqual({ success: true, data: overview });
        expect(statsSpy).toHaveBeenCalledOnce();

        vi.restoreAllMocks();
        mockAuth("provider");
        const providerResponse = await dispatch(app, "GET", "/api/v1/admin/ongoing-enquiries/overview");
        expect(providerResponse.status).toBe(403);
    });

    it("validates the reason on sensitive Admin mutations before calling the action service", async () => {
        mockAuth("admin");
        const extendSpy = vi.spyOn(adminOngoingEnquiryService, "extendEnquiryDeadline");
        const response = await dispatch(
            app,
            "POST",
            "/api/v1/admin/ongoing-enquiries/ONQ-1/extend",
            { extraDays: 7 }
        );

        expect(response.status).toBe(400);
        expect(extendSpy).not.toHaveBeenCalled();
    });
});
