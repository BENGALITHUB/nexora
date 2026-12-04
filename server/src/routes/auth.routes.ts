import express, { type NextFunction, type Request, type Response } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
    passwordLogin,
    requestPasswordLink,
    completePasswordLink,
    changePassword,
    passwordWindowMs,
} from "../modules/auth/password.controller.js";
import {
    passwordLoginSchema,
    passwordRequestSchema,
    passwordLinkSchema,
    passwordChangeSchema,
} from "../modules/auth/passwordPolicy.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import { memoryUpload } from "../utils/cloudinary.js";
import {
    getMe,
    logout,
    refresh,
    resendOtp,
    sendOtp,
    verifyOtp,
} from "../modules/auth/auth.controller.js";
import {
    resendOtpSchema,
    sendOtpSchema,
    verifyOtpSchema,
} from "../modules/auth/auth.validation.js";
import {
    getRegistrationLegalPolicies,
    registerCustomer,
    registerProvider,
} from "../modules/auth/registration.controller.js";
import { sharedIpRateLimit } from "../modules/auth/rateLimit.service.js";
import {
    OTP_MAX_IP_REQUESTS_PER_WINDOW,
    OTP_REQUEST_WINDOW_MS,
} from "../modules/auth/otp.constants.js";

export const authRouter = express.Router();
authRouter.use((_req: Request, res: Response, next: NextFunction) => {
    res.set("Cache-Control", "no-store");
    next();
});
const otpIpLimiter = sharedIpRateLimit(
    "otp-ip",
    OTP_MAX_IP_REQUESTS_PER_WINDOW,
    OTP_REQUEST_WINDOW_MS
);

// Email OTP Endpoints
authRouter.post(
    "/email/send-otp",
    requireTrustedOrigin,
    otpIpLimiter,
    validateBody(sendOtpSchema),
    asyncHandler(sendOtp)
);

authRouter.post(
    "/email/verify-otp",
    requireTrustedOrigin,
    otpIpLimiter,
    validateBody(verifyOtpSchema),
    asyncHandler(verifyOtp)
);

authRouter.post(
    "/email/resend-otp",
    requireTrustedOrigin,
    otpIpLimiter,
    validateBody(resendOtpSchema),
    asyncHandler(resendOtp)
);

// Registration Legal Policies (Public)
authRouter.get(
    "/legal-policies",
    asyncHandler(getRegistrationLegalPolicies)
);

// Registration Endpoints with Mandatory Verification
authRouter.post(
    "/register/customer",
    requireTrustedOrigin,
    memoryUpload.fields([{ name: "profilePhoto", maxCount: 1 }]),
    asyncHandler(registerCustomer)
);

authRouter.post(
    "/register/provider",
    requireTrustedOrigin,
    memoryUpload.fields([
        { name: "profilePhoto", maxCount: 1 },
        { name: "identityDocument", maxCount: 1 },
        { name: "professionalCertificate", maxCount: 1 },
    ]),
    asyncHandler(registerProvider)
);

// Password and session endpoints
authRouter.post(
    "/login",
    requireTrustedOrigin,
    sharedIpRateLimit("password-login-ip", 60, passwordWindowMs),
    validateBody(passwordLoginSchema),
    asyncHandler(passwordLogin)
);
authRouter.post(
    "/forgot-password",
    requireTrustedOrigin,
    sharedIpRateLimit("password-request-ip", 20, passwordWindowMs),
    validateBody(passwordRequestSchema),
    asyncHandler(requestPasswordLink)
);
const passwordLinkLimit = sharedIpRateLimit(
    "password-link-ip",
    30,
    passwordWindowMs
);
authRouter.post(
    "/set-password",
    requireTrustedOrigin,
    passwordLinkLimit,
    validateBody(passwordLinkSchema),
    asyncHandler(completePasswordLink("setup"))
);
authRouter.post(
    "/reset-password",
    requireTrustedOrigin,
    passwordLinkLimit,
    validateBody(passwordLinkSchema),
    asyncHandler(completePasswordLink("reset"))
);
authRouter.post(
    "/change-password",
    requireTrustedOrigin,
    authenticate,
    authorize("customer", "provider"),
    validateBody(passwordChangeSchema),
    asyncHandler(changePassword)
);
authRouter.get("/me", authenticate, asyncHandler(getMe));
authRouter.post("/refresh", requireTrustedOrigin, asyncHandler(refresh));
authRouter.post(
    "/logout",
    requireTrustedOrigin,
    authenticate,
    asyncHandler(logout)
);

export default authRouter;
