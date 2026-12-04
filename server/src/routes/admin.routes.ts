import express from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import { memoryUpload, memoryDocumentUpload } from "../middleware/upload.js";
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
/*                     7. PLATFORM SUPPORT & COMPLAINTS                       */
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
