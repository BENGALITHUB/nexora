import express from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import { memoryUpload } from "../middleware/upload.js";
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

export default adminRouter;
