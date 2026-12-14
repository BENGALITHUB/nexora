import express from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { validateBody } from "../middleware/validate.js";
import {
    getRegistrationStats,
    listRegistrations,
    getRegistrationById,
    reviewRegistration,
    approveRegistration,
    rejectRegistration,
    decideProviderKyc,
    reissueCredentials,
    updateAccountStatus,
    getCustomerMigrationReport,
    executeCustomerMigration,
} from "../modules/admin/adminRegistration.controller.js";
import {
    rejectRegistrationSchema,
    approveRegistrationSchema,
    reviewRegistrationSchema,
    kycDecisionSchema,
} from "../modules/admin/adminRegistration.validation.js";

export const adminRegistrationRouter = express.Router();

// Apply administrative authentication and authorization across all routes
adminRegistrationRouter.use(authenticate);
adminRegistrationRouter.use(authorize("admin"));

// 1. Static routes (MUST be defined before dynamic :id routes)
adminRegistrationRouter.get("/stats", asyncHandler(getRegistrationStats));
adminRegistrationRouter.get("/customers/migration-report", asyncHandler(getCustomerMigrationReport));
adminRegistrationRouter.post("/customers/migrate", asyncHandler(executeCustomerMigration));
adminRegistrationRouter.get("/", asyncHandler(listRegistrations));
adminRegistrationRouter.get("", asyncHandler(listRegistrations));

// 2. KYC Decision route
adminRegistrationRouter.patch(
    "/kyc/:providerId/decision",
    validateBody(kycDecisionSchema),
    asyncHandler(decideProviderKyc)
);

// 3. Dynamic Application routes
adminRegistrationRouter.get("/:id", asyncHandler(getRegistrationById));

adminRegistrationRouter.patch(
    "/:id/review",
    validateBody(reviewRegistrationSchema),
    asyncHandler(reviewRegistration)
);

adminRegistrationRouter.patch(
    "/:id/approve",
    validateBody(approveRegistrationSchema),
    asyncHandler(approveRegistration)
);

adminRegistrationRouter.patch(
    "/:id/reject",
    validateBody(rejectRegistrationSchema),
    asyncHandler(rejectRegistration)
);

adminRegistrationRouter.patch(
    "/:id/status",
    asyncHandler(updateAccountStatus)
);

adminRegistrationRouter.post(
    "/:id/reissue-credentials",
    asyncHandler(reissueCredentials)
);

export default adminRegistrationRouter;
