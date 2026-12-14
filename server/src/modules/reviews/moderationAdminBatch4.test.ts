import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { AdminAuditLogModel } from "../admin/adminAuditLog.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { UserModel } from "../users/user.model.js";
import * as emailService from "../../services/email/email.service.js";
import { moderationService } from "./moderation.service.js";
import { ModerationRuleModel } from "./moderationRule.model.js";
import { ReviewModel } from "./review.model.js";
import { reviewService } from "./review.service.js";
import { UserWarningModel } from "./userWarning.model.js";

const ADMIN = {
    id: new Types.ObjectId().toHexString(),
    fullName: "NEXORA Admin",
    email: "admin@nexora.in",
    ip: "127.0.0.1",
};

describe("Batch 4: Admin Review Moderation, Revision Workflow & User Warnings", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(AdminAuditLogModel, "create").mockResolvedValue({} as never);
    });

    it("hides and restores written comments without deleting the review or modifying rating, and logs audit entries", async () => {
        const providerId = new Types.ObjectId();
        const reviewDoc: any = {
            _id: new Types.ObjectId(),
            reviewId: "REV-H1",
            bookingId: "BK-H1",
            reviewerId: new Types.ObjectId(),
            reviewerRole: "customer",
            revieweeId: providerId,
            revieweeRole: "provider",
            rating: 4,
            comment: "Abusive text",
            originalComment: "Abusive text",
            filteredComment: "Abusive text",
            moderationStatus: "PUBLISHED",
            moderationHistory: [],
            save: vi.fn().mockResolvedValue(true),
        };

        vi.spyOn(ReviewModel, "findOne").mockResolvedValue(reviewDoc as never);
        vi.spyOn(ReviewModel, "aggregate").mockResolvedValue([] as never);

        const hidden = await moderationService.hideReviewComment(
            ADMIN,
            "REV-H1",
            "Contains abusive remarks"
        );
        expect(hidden.moderationStatus).toBe("HIDDEN");
        expect(hidden.rating).toBe(4);
        expect(reviewDoc.rating).toBe(4);
        expect(AdminAuditLogModel.create).toHaveBeenCalledWith(
            expect.objectContaining({ action: "HIDE_REVIEW_COMMENT", recordId: "REV-H1" })
        );

        const restored = await moderationService.restoreReviewComment(
            ADMIN,
            "REV-H1",
            "Verified after review"
        );
        expect(restored.moderationStatus).toBe("PUBLISHED");
        expect(restored.rating).toBe(4);
        expect(AdminAuditLogModel.create).toHaveBeenCalledWith(
            expect.objectContaining({ action: "RESTORE_REVIEW_COMMENT", recordId: "REV-H1" })
        );
    });

    it("enforces Admin-unlocked revision workflow, blocks unauthorized/unrequested edits, preserves history & rating, and re-runs moderation", async () => {
        const ownerId = new Types.ObjectId();
        const otherId = new Types.ObjectId();
        const providerId = new Types.ObjectId();

        const reviewDoc: any = {
            _id: new Types.ObjectId(),
            reviewId: "REV-R1",
            bookingId: "BK-R1",
            reviewerId: ownerId,
            reviewerRole: "customer",
            reviewerName: "Ananya",
            revieweeId: providerId,
            revieweeRole: "provider",
            revieweeName: "Subrata",
            serviceName: "Fan Fix",
            rating: 3,
            comment: "Initial total scam comment",
            originalComment: "Initial total scam comment",
            filteredComment: "Initial total scam comment",
            moderationStatus: "FLAGGED",
            revisionRequested: false,
            moderationHistory: [],
            revisionHistory: [],
            save: vi.fn().mockResolvedValue(true),
        };

        vi.spyOn(ReviewModel, "findOne").mockResolvedValue(reviewDoc as never);
        vi.spyOn(CustomerNotificationModel, "create").mockResolvedValue({} as never);

        // 1. User cannot edit independently
        await expect(
            reviewService.reviseReview(ownerId.toHexString(), "customer", "REV-R1", {
                comment: "Edited",
            })
        ).rejects.toMatchObject({ statusCode: 409, code: "REVISION_NOT_REQUESTED" });

        // 2. Admin requests revision
        const reqRes = await moderationService.requestReviewRevision(
            ADMIN,
            "REV-R1",
            "Please remove unverified scam accusation"
        );
        expect(reqRes.moderationStatus).toBe("REVISION_REQUIRED");
        expect(reqRes.revisionRequested).toBe(true);

        // 3. Another user cannot revise someone else's review
        await expect(
            reviewService.reviseReview(otherId.toHexString(), "customer", "REV-R1", {
                comment: "Hijack",
            })
        ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });

        // 4. Original reviewer revises -> re-runs moderation, preserves revisionHistory & rating
        vi.spyOn(ModerationRuleModel, "find").mockReturnValue({
            lean: vi.fn().mockResolvedValue([
                { ruleId: "MOD-1", term: "total scam", severity: "HIGH", action: "HOLD", active: true },
            ]),
        } as never);
        vi.spyOn(ReviewModel, "aggregate").mockResolvedValue([{ avgRating: 3 }] as never);
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({} as never);

        const revised = await reviewService.reviseReview(
            ownerId.toHexString(),
            "customer",
            "REV-R1",
            { comment: "Work took longer than expected, resolved later." }
        );
        expect(revised.rating).toBe(3);
        expect(revised.moderationStatus).toBe("PUBLISHED");
        expect(reviewDoc.revisionRequested).toBe(false);
        expect(reviewDoc.revisionHistory).toHaveLength(1);
        expect(reviewDoc.revisionHistory[0].previousOriginalComment).toBe(
            "Initial total scam comment"
        );
    });

    it("issues policy warning with internal notification, conditional verified email, no auto-suspension, and audit log", async () => {
        const custId = new Types.ObjectId();
        const reviewDoc: any = {
            reviewId: "REV-W1",
            bookingId: "BK-W1",
            reviewerId: custId,
            reviewerRole: "customer",
            reviewerName: "Riya",
        };
        const userDoc: any = {
            _id: custId,
            fullName: "Riya Sen",
            email: "riya@example.com",
            emailVerified: true,
            role: "customer",
            status: "active",
        };

        vi.spyOn(ReviewModel, "findOne").mockResolvedValue(reviewDoc as never);
        vi.spyOn(UserModel, "findById").mockResolvedValue(userDoc as never);
        const emailSpy = vi
            .spyOn(emailService, "sendReviewWarningEmail")
            .mockResolvedValue(true);
        const notifSpy = vi
            .spyOn(CustomerNotificationModel, "create")
            .mockResolvedValue({ _id: new Types.ObjectId(), type: "SYSTEM", title: "Warn", message: "Msg" } as never);
        vi.spyOn(UserWarningModel, "create").mockResolvedValue({
            warningId: "WARN-1001",
            userId: custId,
            userRole: "customer",
            userName: "Riya Sen",
            reviewId: "REV-W1",
            bookingId: "BK-W1",
            violationCategory: "PROFANITY",
            reason: "Used profane words",
            message: "Keep reviews respectful",
        } as never);

        const warn = await moderationService.issueUserWarning(ADMIN, "REV-W1", {
            violationCategory: "PROFANITY",
            reason: "Used profane words",
            message: "Keep reviews respectful",
        });

        expect(warn.emailSent).toBe(true);
        expect(emailSpy).toHaveBeenCalledTimes(1);
        expect(notifSpy).toHaveBeenCalledTimes(1);
        expect(userDoc.status).toBe("active"); // Never auto-suspended
        expect(AdminAuditLogModel.create).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "ISSUE_USER_WARNING",
                recordId: expect.stringMatching(/^WARN-/),
            })
        );
    });

    it("returns moderation dashboard KPIs and original + filtered comments for Admin", async () => {
        vi.spyOn(ReviewModel, "find").mockReturnValue({
            sort: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                    lean: vi.fn().mockResolvedValue([
                        {
                            _id: new Types.ObjectId(),
                            reviewId: "REV-D1",
                            bookingId: "BK-D1",
                            serviceName: "Wiring",
                            reviewerId: new Types.ObjectId(),
                            reviewerRole: "customer",
                            reviewerName: "Meera",
                            revieweeId: new Types.ObjectId(),
                            revieweeRole: "provider",
                            revieweeName: "Subrata",
                            rating: 2,
                            originalComment: "bad wiring",
                            filteredComment: "b** wiring",
                            moderationStatus: "FLAGGED",
                            matchedRules: [{ ruleId: "MOD-1", term: "bad", severity: "LOW", action: "MASK" }],
                        },
                    ]),
                }),
            }),
        } as never);
        vi.spyOn(ReviewModel, "countDocuments")
            .mockResolvedValueOnce(10)
            .mockResolvedValueOnce(2)
            .mockResolvedValueOnce(3)
            .mockResolvedValueOnce(1);
        vi.spyOn(UserWarningModel, "countDocuments").mockResolvedValueOnce(4);
        vi.spyOn(UserWarningModel, "aggregate").mockResolvedValueOnce([] as never);

        const dash = await moderationService.getModerationDashboard({});
        expect(dash.summary).toEqual({
            totalReviews: 10,
            flaggedComments: 2,
            awaitingModeration: 3,
            hiddenComments: 1,
            warningsIssued: 4,
        });
        expect(dash.items[0].originalComment).toBe("bad wiring");
        expect(dash.items[0].filteredComment).toBe("b** wiring");
    });
});
