import express from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireTrustedOrigin } from "../../middleware/trustedOrigin.js";
import { validateBody } from "../../middleware/validate.js";
import { memoryUpload } from "../../utils/cloudinary.js";
import {
    getMe,
    logout,
    refresh,
    resendOtp,
    sendOtp,
    verifyOtp,
} from "./auth.controller.js";
import {
    resendOtpSchema,
    sendOtpSchema,
    verifyOtpSchema,
} from "./auth.validation.js";
import {
    registerCustomer,
    registerProvider,
} from "./registration.controller.js";
import { sharedIpRateLimit } from "./rateLimit.service.js";
import {
    OTP_MAX_IP_REQUESTS_PER_WINDOW,
    OTP_REQUEST_WINDOW_MS,
} from "./otp.constants.js";

export const authRouter = express.Router();
const otpIpLimiter = sharedIpRateLimit(
    "otp-ip",
    OTP_MAX_IP_REQUESTS_PER_WINDOW,
    OTP_REQUEST_WINDOW_MS
);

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

authRouter.get("/me", authenticate, asyncHandler(getMe));
authRouter.post("/refresh", requireTrustedOrigin, asyncHandler(refresh));
authRouter.post(
    "/logout",
    requireTrustedOrigin,
    authenticate,
    asyncHandler(logout)
);
