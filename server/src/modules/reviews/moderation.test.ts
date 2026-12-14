import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { evaluateReviewContent, type ModerationRuleInput } from "./moderation.engine.js";
import { moderationService } from "./moderation.service.js";
import { ModerationRuleModel } from "./moderationRule.model.js";
import { AdminAuditLogModel } from "../admin/adminAuditLog.model.js";
import { BookingModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import { ReviewModel } from "./review.model.js";
import { reviewService } from "./review.service.js";
import { createModerationRuleSchema } from "./review.validation.js";

const SAMPLE_RULES: ModerationRuleInput[] = [
    { ruleId: "MOD-1", term: "bad", severity: "LOW", action: "MASK", active: true },
    { ruleId: "MOD-2", term: "shit", severity: "MEDIUM", action: "MASK", active: true },
    { ruleId: "MOD-3", term: "ass", severity: "LOW", action: "MASK", active: true },
    { ruleId: "MOD-4", term: "hell", severity: "LOW", action: "MASK", active: true },
    { ruleId: "MOD-5", term: "total scam", severity: "HIGH", action: "HOLD", active: true },
    { ruleId: "MOD-6", term: "fraud", severity: "CRITICAL", action: "HOLD", active: true },
    { ruleId: "MOD-7", term: "inactiveword", severity: "HIGH", action: "HOLD", active: false },
];

describe("Batch 3: Review Content Moderation Engine", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("masks common inappropriate words while preserving original comment and publishing", () => {
        const res = evaluateReviewContent("Work was bad, what a s.h.i.t! finish.", SAMPLE_RULES);
        expect(res.action).toBe("MASK");
        expect(res.moderationStatus).toBe("PUBLISHED");
        expect(res.originalComment).toBe("Work was bad, what a s.h.i.t! finish.");
        expect(res.filteredComment).toBe("Work was b**, what a s******! finish.");
        expect(res.matchedRules.map((m) => m.ruleId)).toEqual(["MOD-1", "MOD-2"]);
    });

    it("handles case-insensitivity, leetspeak, punctuation, and elongated characters", () => {
        const res = evaluateReviewContent("Total SCAM!! b@d attitude and a$$ shiiiit.", SAMPLE_RULES);
        expect(res.action).toBe("HOLD");
        expect(res.moderationStatus).toBe("FLAGGED");
        // Both HOLD and MASK matched -> HOLD wins overall, while MASK tokens are still masked
        expect(res.filteredComment).toContain("b**");
        expect(res.filteredComment).toContain("a**");
        expect(res.filteredComment).toContain("s******");
        expect(res.matchedRules.some((r) => r.ruleId === "MOD-5" && r.action === "HOLD")).toBe(true);
    });

    it("avoids false positives on ordinary words and ignores inactive rules", () => {
        const clean = evaluateReviewContent(
            "Hello! Classic assessment passed with shell polish. No inactiveword issue.",
            SAMPLE_RULES
        );
        expect(clean.action).toBe("NONE");
        expect(clean.moderationStatus).toBe("PUBLISHED");
        expect(clean.filteredComment).toBe(clean.originalComment);
        expect(clean.matchedRules).toHaveLength(0);
    });

    it("integrates into reviewService.submitReview: holds serious violations without altering star rating or exposing originalComment", async () => {
        const customerId = new Types.ObjectId();
        const providerId = new Types.ObjectId();

        vi.spyOn(UserModel, "findById").mockResolvedValue({
            _id: customerId,
            fullName: "Meera Dey",
        } as never);
        vi.spyOn(BookingModel, "findOne").mockReturnValue({
            populate: vi.fn().mockReturnValue({
                populate: vi.fn().mockResolvedValue({
                    bookingId: "BK-MOD-1",
                    customerId: { _id: customerId, fullName: "Meera Dey" },
                    providerId: { _id: providerId, fullName: "Subrata Karmakar" },
                    serviceName: "AC Repair",
                    status: "CUSTOMER_CONFIRMED",
                    confirmedAt: new Date(),
                    timeline: [],
                    save: vi.fn().mockResolvedValue(true),
                }),
            }),
        } as never);
        vi.spyOn(ReviewModel, "exists").mockResolvedValue(null as never);
        vi.spyOn(ModerationRuleModel, "find").mockReturnValue({
            lean: vi.fn().mockResolvedValue(SAMPLE_RULES),
        } as never);

        let createdPayload: any = null;
        vi.spyOn(ReviewModel, "create").mockImplementation(async (doc: any) => {
            createdPayload = doc;
            return {
                _id: new Types.ObjectId(),
                ...doc,
                createdAt: new Date(),
            };
        });
        const aggSpy = vi.spyOn(ReviewModel, "aggregate").mockResolvedValueOnce([{ avgRating: 2 }] as never);
        vi.spyOn(UserModel, "updateOne").mockResolvedValueOnce({} as never);

        const result: any = await reviewService.submitReview(customerId.toHexString(), "customer", {
            bookingId: "BK-MOD-1",
            rating: 2,
            comment: "This was a total scam and bad service.",
        });

        // Numerical rating preserved untouched
        expect(result.rating).toBe(2);
        expect(result.moderationStatus).toBe("FLAGGED");
        // Public/user DTO exposes filtered comment, never originalComment
        expect(result.originalComment).toBeUndefined();
        expect(result.comment).toContain("b**");
        // DB document preserves both originalComment and filteredComment + matchedRules
        expect(createdPayload.originalComment).toBe("This was a total scam and bad service.");
        expect(createdPayload.filteredComment).toContain("b**");
        expect(createdPayload.matchedRules).toHaveLength(2);
        expect(createdPayload.moderationHistory).toHaveLength(1);
        // Numerical star rating still contributes to Provider's averageRating even when comment is FLAGGED
        expect(aggSpy).toHaveBeenCalledTimes(1);
    });

    it("supports Admin rule creation, editing, toggling, and enforces MASK/HOLD actions only", async () => {
        expect(createModerationRuleSchema.safeParse({ term: "spam", action: "MASK" }).success).toBe(true);
        expect(createModerationRuleSchema.safeParse({ term: "threat", action: "HOLD" }).success).toBe(true);
        expect(
            createModerationRuleSchema.safeParse({ term: "other", action: "DELETE" }).success
        ).toBe(false);

        vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);
        vi.spyOn(ModerationRuleModel, "findOne").mockResolvedValueOnce(null as never);
        vi.spyOn(ModerationRuleModel, "create").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
            ruleId: "MOD-9001",
            term: "scam",
            normalizedTerm: "scam",
            isPhrase: false,
            severity: "HIGH",
            action: "HOLD",
            active: true,
            notes: "High risk",
        } as never);

        const admin = { id: new Types.ObjectId().toHexString(), fullName: "Admin", email: "a@nexora.in" };
        const created = await moderationService.createRule(admin, {
            term: "scam",
            severity: "HIGH",
            action: "HOLD",
            notes: "High risk",
        });
        expect(created.action).toBe("HOLD");
        expect(created.active).toBe(true);

        const ruleDoc: any = {
            _id: new Types.ObjectId(),
            ruleId: "MOD-9001",
            term: "scam",
            normalizedTerm: "scam",
            isPhrase: false,
            severity: "HIGH",
            action: "HOLD",
            active: true,
            notes: "",
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(ModerationRuleModel, "findOne").mockResolvedValueOnce(ruleDoc as never);

        const updated = await moderationService.updateRule(admin, "MOD-9001", {
            active: false,
            action: "MASK",
        });
        expect(updated.active).toBe(false);
        expect(updated.action).toBe("MASK");
        expect(ruleDoc.save).toHaveBeenCalledTimes(1);
    });
});
