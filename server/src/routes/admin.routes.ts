import express from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import { providerService } from "../modules/providers/provider.service.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import { memoryUpload, memoryDocumentUpload } from "../middleware/upload.js";
import { adminOngoingEnquiryController } from "../modules/ongoingEnquiries/adminOngoingEnquiry.controller.js";
import {
    adminCancelOngoingEnquirySchema,
    adminExtendOngoingEnquirySchema,
    adminInviteProviderSchema,
    adminRepostOngoingEnquirySchema,
    adminUpdateEngagementStatusSchema,
} from "../modules/ongoingEnquiries/ongoingEnquiry.validation.js";
import { reviewController } from "../modules/reviews/review.controller.js";
import {
    createModerationRuleSchema,
    issueWarningSchema,
    moderationActionReasonSchema,
    optionalModerationReasonSchema,
    updateModerationRuleSchema,
} from "../modules/reviews/review.validation.js";
import {
    adminLogin,
    adminVerifyOtp,
    adminResendOtp,
    adminRefresh,
    getAdminMe,
    adminLogout,
} from "../modules/admin/adminAuth.controller.js";
import {
    adminLoginSchema,
    adminVerifyOtpSchema,
    adminResendOtpSchema,
} from "../modules/admin/adminAuth.validation.js";
import {
    getAdminProfile,
    updateAdminProfile,
    uploadAdminAvatar,
    getAdminPlatformPreferences,
    updateAdminPlatformPreferences,
    getAdminAuditLogs,
    getAdminServiceCategories,
    createAdminServiceCategory,
    updateAdminServiceCategory,
    addAdminSubcategory,
    updateAdminSubcategory,
    addAdminServiceItem,
    updateAdminServiceItem,
    updateAdminCategoryQuestions,
    getAdminServiceRequests,
    getAdminServiceRequestDetails,
    reviewAdminServiceRequest,
    matchAdminServiceRequest,
    getAdminEligibleProvidersForRequest,
    assignAdminServiceRequestProvider,
    cancelAdminServiceRequest,
    actionAdminServiceRequest,
    getAdminSidebarCounts,
    getAdminSupportTickets,
    updateAdminSupportTicket,
    getAdminSupportTicketMessages,
    sendAdminSupportTicketMessage,
    getAdminChatProofs,
} from "../modules/admin/adminManagement.controller.js";

export const adminRouter = express.Router();
export const adminAuthRouter = adminRouter; // Alias for backward compatibility

/* -------------------------------------------------------------------------- */
/*                       1. AUTHENTICATION ENDPOINTS                          */
/* -------------------------------------------------------------------------- */

adminRouter.post(
    "/login",
    requireTrustedOrigin,
    validateBody(adminLoginSchema),
    asyncHandler(adminLogin)
);

adminRouter.post(
    "/verify-otp",
    requireTrustedOrigin,
    validateBody(adminVerifyOtpSchema),
    asyncHandler(adminVerifyOtp)
);

adminRouter.post(
    "/resend-otp",
    requireTrustedOrigin,
    validateBody(adminResendOtpSchema),
    asyncHandler(adminResendOtp)
);

adminRouter.post(
    "/refresh",
    requireTrustedOrigin,
    asyncHandler(adminRefresh)
);

adminRouter.get(
    "/me",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminMe)
);

adminRouter.post(
    "/logout",
    requireTrustedOrigin,
    asyncHandler(adminLogout)
);

/* -------------------------------------------------------------------------- */
/*                       2. PROFILE & IDENTITY ENDPOINTS                      */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/profile",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminProfile)
);

adminRouter.patch(
    "/profile",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminProfile)
);

adminRouter.put(
    "/profile",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminProfile)
);

adminRouter.post(
    "/profile/avatar",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    memoryUpload.single("avatar"),
    asyncHandler(uploadAdminAvatar)
);

/* -------------------------------------------------------------------------- */
/*                       3b. PROVIDER SCHEDULE MONITORING                     */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/providers/:providerId/schedule",
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        const providerId = String(req.params?.providerId || "");
        const view = typeof req.query?.view === "string" ? req.query.view : undefined;
        const date = typeof req.query?.date === "string" ? req.query.date : undefined;
        const data = await providerService.getSchedule(providerId, { view, date });
        res.status(200).json({ success: true, data });
    })
);

adminRouter.post(
    "/bookings/:bookingId/confirm-payment",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        const authUser = (req as any).auth?.user;
        const bookingId = String(req.params?.bookingId || "");
        const { transactionRef, note } = req.body || {};
        const data = await providerService.adminConfirmBookingPayment(
            {
                id: authUser?.id || String(authUser?._id || ""),
                fullName: authUser?.fullName || "Admin",
                email: authUser?.email || "",
                ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
            },
            bookingId,
            {
                transactionRef:
                    typeof transactionRef === "string" ? transactionRef : undefined,
                note: typeof note === "string" ? note : undefined,
            }
        );
        res.status(200).json({ success: true, data });
    })
);

adminRouter.post(
    "/bookings/:bookingId/assign",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        const authUser = (req as any).auth?.user;
        const bookingId = String(req.params?.bookingId || "");
        const { providerId, overrideScheduleConflict, reason } = req.body || {};
        const data = await providerService.adminAssignBooking(
            {
                id: authUser?.id || String(authUser?._id || ""),
                fullName: authUser?.fullName || "Admin",
                email: authUser?.email || "",
                ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
            },
            bookingId,
            {
                providerId: String(providerId || ""),
                overrideScheduleConflict: Boolean(overrideScheduleConflict),
                reason: typeof reason === "string" ? reason : undefined,
            }
        );
        res.status(200).json({ success: true, data });
    })
);

adminRouter.post(
    "/bookings/:bookingId/confirm-payment",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(async (req, res) => {
        const authUser = (req as any).auth?.user;
        const bookingId = String(req.params?.bookingId || "");
        const { transactionRef, note } = req.body || {};
        const data = await providerService.adminConfirmBookingPayment(
            {
                id: authUser?.id || String(authUser?._id || ""),
                fullName: authUser?.fullName || "Admin",
                email: authUser?.email || "",
                ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
            },
            bookingId,
            {
                transactionRef:
                    typeof transactionRef === "string" ? transactionRef : undefined,
                note: typeof note === "string" ? note : undefined,
            }
        );
        res.status(200).json({ success: true, data });
    })
);

/* -------------------------------------------------------------------------- */
/*                       3. PLATFORM PREFERENCES ENDPOINTS                    */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/preferences",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminPlatformPreferences)
);

adminRouter.put(
    "/preferences",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminPlatformPreferences)
);

adminRouter.patch(
    "/preferences",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminPlatformPreferences)
);

/* -------------------------------------------------------------------------- */
/*                       4. AUDIT TRAIL ENDPOINTS                             */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/audit-logs",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminAuditLogs)
);

/* -------------------------------------------------------------------------- */
/*                     5. SERVICE CATALOGUE ENDPOINTS                         */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/categories",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminServiceCategories)
);

adminRouter.post(
    "/categories",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(createAdminServiceCategory)
);

adminRouter.patch(
    "/categories/:id",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminServiceCategory)
);

/* -------------------------------------------------------------------------- */
/*                     6. LIVE SERVICE REQUESTS ENDPOINTS                     */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/service-requests",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminServiceRequests)
);

adminRouter.get(
    "/service-requests/:offerId",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminServiceRequestDetails)
);

adminRouter.patch(
    "/service-requests/:offerId/review",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(reviewAdminServiceRequest)
);

adminRouter.post(
    "/service-requests/:offerId/match",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(matchAdminServiceRequest)
);

adminRouter.get(
    "/service-requests/:offerId/eligible-providers",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminEligibleProvidersForRequest)
);

adminRouter.post(
    "/service-requests/:offerId/assign",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(assignAdminServiceRequestProvider)
);

adminRouter.post(
    "/service-requests/:offerId/cancel",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(cancelAdminServiceRequest)
);

adminRouter.patch(
    "/service-requests/:offerId/action",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(actionAdminServiceRequest)
);

adminRouter.get(
    "/sidebar-counts",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminSidebarCounts)
);

/* -------------------------------------------------------------------------- */
/*                   9. ONGOING SERVICE ENQUIRY OVERSIGHT                     */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/ongoing-enquiries/overview",
    authenticate,
    authorize("admin"),
    asyncHandler(adminOngoingEnquiryController.getOverview.bind(adminOngoingEnquiryController))
);

adminRouter.get(
    "/ongoing-enquiries",
    authenticate,
    authorize("admin"),
    asyncHandler(adminOngoingEnquiryController.listEnquiries.bind(adminOngoingEnquiryController))
);

adminRouter.get(
    "/ongoing-enquiries/:enquiryId/providers",
    authenticate,
    authorize("admin"),
    asyncHandler(adminOngoingEnquiryController.listEligibleProviders.bind(adminOngoingEnquiryController))
);

adminRouter.get(
    "/ongoing-enquiries/:enquiryId/attachments/:attachmentId",
    authenticate,
    authorize("admin"),
    asyncHandler(adminOngoingEnquiryController.getAttachmentAccess.bind(adminOngoingEnquiryController))
);

adminRouter.post(
    "/ongoing-enquiries/:enquiryId/extend",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(adminExtendOngoingEnquirySchema),
    asyncHandler(adminOngoingEnquiryController.extendEnquiry.bind(adminOngoingEnquiryController))
);

adminRouter.post(
    "/ongoing-enquiries/:enquiryId/cancel",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(adminCancelOngoingEnquirySchema),
    asyncHandler(adminOngoingEnquiryController.cancelEnquiry.bind(adminOngoingEnquiryController))
);

adminRouter.post(
    "/ongoing-enquiries/:enquiryId/repost",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(adminRepostOngoingEnquirySchema),
    asyncHandler(adminOngoingEnquiryController.repostEnquiry.bind(adminOngoingEnquiryController))
);

adminRouter.post(
    "/ongoing-enquiries/:enquiryId/invitations",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(adminInviteProviderSchema),
    asyncHandler(adminOngoingEnquiryController.inviteProvider.bind(adminOngoingEnquiryController))
);

adminRouter.get(
    "/ongoing-enquiries/:enquiryId",
    authenticate,
    authorize("admin"),
    asyncHandler(adminOngoingEnquiryController.getEnquiryDetail.bind(adminOngoingEnquiryController))
);

/* -------------------------------------------------------------------------- */
/*                       10. ONGOING ENGAGEMENTS                              */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/ongoing-engagements",
    authenticate,
    authorize("admin"),
    asyncHandler(adminOngoingEnquiryController.listEngagements.bind(adminOngoingEnquiryController))
);

adminRouter.patch(
    "/ongoing-engagements/:engagementId/status",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(adminUpdateEngagementStatusSchema),
    asyncHandler(adminOngoingEnquiryController.updateEngagementStatus.bind(adminOngoingEnquiryController))
);

adminRouter.post(
    "/categories/:id/subcategories",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(addAdminSubcategory)
);

adminRouter.patch(
    "/categories/:id/subcategories/:subId",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminSubcategory)
);

adminRouter.post(
    "/categories/:id/subcategories/:subId/services",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(addAdminServiceItem)
);

adminRouter.patch(
    "/categories/:id/subcategories/:subId/services/:svcId",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminServiceItem)
);

adminRouter.put(
    "/categories/:id/questions",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminCategoryQuestions)
);

/* -------------------------------------------------------------------------- */
/*                     7. REVIEW MODERATION WORD LIST                         */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/moderation/rules",
    authenticate,
    authorize("admin"),
    asyncHandler(reviewController.listModerationRules.bind(reviewController))
);

adminRouter.post(
    "/moderation/rules",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(createModerationRuleSchema),
    asyncHandler(reviewController.createModerationRule.bind(reviewController))
);

adminRouter.patch(
    "/moderation/rules/:ruleId",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(updateModerationRuleSchema),
    asyncHandler(reviewController.updateModerationRule.bind(reviewController))
);

/* -------------------------------------------------------------------------- */
/*                     8. REVIEW MODERATION & USER WARNINGS                   */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/reviews",
    authenticate,
    authorize("admin"),
    asyncHandler(reviewController.getAdminModerationDashboard.bind(reviewController))
);

adminRouter.post(
    "/reviews/:reviewId/hide",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(moderationActionReasonSchema),
    asyncHandler(reviewController.hideReviewComment.bind(reviewController))
);

adminRouter.post(
    "/reviews/:reviewId/restore",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(optionalModerationReasonSchema),
    asyncHandler(reviewController.restoreReviewComment.bind(reviewController))
);

adminRouter.post(
    "/reviews/:reviewId/request-revision",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(moderationActionReasonSchema),
    asyncHandler(reviewController.requestReviewRevision.bind(reviewController))
);

adminRouter.post(
    "/reviews/:reviewId/warn",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    validateBody(issueWarningSchema),
    asyncHandler(reviewController.issueUserWarning.bind(reviewController))
);

adminRouter.get(
    "/users/:userId/warnings",
    authenticate,
    authorize("admin"),
    asyncHandler(reviewController.getUserWarnings.bind(reviewController))
);

/* -------------------------------------------------------------------------- */
/*                     11. PLATFORM SUPPORT & COMPLAINTS                      */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/support",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminSupportTickets)
);

adminRouter.patch(
    "/support/:ticketId",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(updateAdminSupportTicket)
);

adminRouter.get(
    "/support/:ticketId/messages",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminSupportTicketMessages)
);

adminRouter.post(
    "/support/:ticketId/messages",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    memoryDocumentUpload.array("attachments", 3),
    asyncHandler(sendAdminSupportTicketMessage)
);

/* -------------------------------------------------------------------------- */
/*                     8. CHAT PROOF ARCHIVE                                  */
/* -------------------------------------------------------------------------- */

adminRouter.get(
    "/proofs",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminChatProofs)
);

export default adminRouter;
