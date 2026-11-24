import express from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import {
    adminLogin,
    adminVerifyOtp,
    adminResendOtp,
    getAdminMe,
    adminLogout,
} from "../modules/admin/adminAuth.controller.js";
import {
    adminLoginSchema,
    adminVerifyOtpSchema,
    adminResendOtpSchema,
} from "../modules/admin/adminAuth.validation.js";

export const adminRouter = express.Router();
export const adminAuthRouter = adminRouter; // Alias for backward compatibility

// Admin Authentication Endpoints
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

adminRouter.get(
    "/me",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminMe)
);

adminRouter.post(
    "/logout",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(adminLogout)
);

export default adminRouter;
