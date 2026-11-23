import express from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { requireTrustedOrigin } from "../../middleware/trustedOrigin.js";
import { validateBody } from "../../middleware/validate.js";
import {
    adminLogin,
    adminVerifyOtp,
    adminResendOtp,
    getAdminMe,
    adminLogout,
} from "./adminAuth.controller.js";
import {
    adminLoginSchema,
    adminVerifyOtpSchema,
    adminResendOtpSchema,
} from "./adminAuth.validation.js";

export const adminAuthRouter = express.Router();

adminAuthRouter.post(
    "/login",
    requireTrustedOrigin,
    validateBody(adminLoginSchema),
    asyncHandler(adminLogin)
);

adminAuthRouter.post(
    "/verify-otp",
    requireTrustedOrigin,
    validateBody(adminVerifyOtpSchema),
    asyncHandler(adminVerifyOtp)
);

adminAuthRouter.post(
    "/resend-otp",
    requireTrustedOrigin,
    validateBody(adminResendOtpSchema),
    asyncHandler(adminResendOtp)
);

adminAuthRouter.get(
    "/me",
    authenticate,
    authorize("admin"),
    asyncHandler(getAdminMe)
);

adminAuthRouter.post(
    "/logout",
    requireTrustedOrigin,
    authenticate,
    authorize("admin"),
    asyncHandler(adminLogout)
);
