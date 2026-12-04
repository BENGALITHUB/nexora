import express from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import { memoryUpload } from "../middleware/upload.js";
import { manpowerController } from "../modules/manpower/manpower.controller.js";
import {
    adminBulkManpowerSchema,
    adminReviewManpowerSchema,
    assignSupervisorSchema,
    confirmCrewSchema,
    createManpowerSchema,
    customerConfirmCompletionSchema,
    replaceWorkerSchema,
    respondManpowerOfferSchema,
    sendManpowerOffersSchema,
    workerAttendanceSchema,
} from "../modules/manpower/manpower.validation.js";

export const manpowerRouter = express.Router();

manpowerRouter.use(authenticate);

/* -------------------------------------------------------------------------- */
/*                       ADMIN STATS & DIRECTORY                              */
/* -------------------------------------------------------------------------- */

manpowerRouter.get(
    "/admin/stats",
    authorize("admin"),
    asyncHandler(manpowerController.adminGetStats)
);

manpowerRouter.get(
    "/admin/geographic-analytics",
    authorize("admin"),
    asyncHandler(manpowerController.adminGetGeographicAnalytics)
);

manpowerRouter.get(
    "/admin/directory",
    authorize("admin"),
    asyncHandler(manpowerController.adminGetDirectory)
);

manpowerRouter.post(
    "/admin/bulk-action",
    requireTrustedOrigin,
    authorize("admin"),
    validateBody(adminBulkManpowerSchema),
    asyncHandler(manpowerController.adminBulkAction)
);

/* -------------------------------------------------------------------------- */
/*                       PROVIDER OFFERS & ASSIGNMENTS                        */
/* -------------------------------------------------------------------------- */

manpowerRouter.get(
    "/provider/offers",
    authorize("provider"),
    asyncHandler(manpowerController.providerGetOffers)
);

manpowerRouter.post(
    "/provider/offers/:offerId/respond",
    requireTrustedOrigin,
    authorize("provider"),
    validateBody(respondManpowerOfferSchema),
    asyncHandler(manpowerController.providerRespondOffer)
);

manpowerRouter.get(
    "/provider/assignments",
    authorize("provider"),
    asyncHandler(manpowerController.providerGetAssignments)
);

manpowerRouter.post(
    "/provider/assignments/:assignmentId/attendance",
    requireTrustedOrigin,
    authorize("provider", "admin"),
    validateBody(workerAttendanceSchema),
    asyncHandler(manpowerController.recordAttendance)
);

/* -------------------------------------------------------------------------- */
/*                       CUSTOMER & SHARED REQUIREMENT ROUTES                 */
/* -------------------------------------------------------------------------- */

manpowerRouter.post(
    "/",
    requireTrustedOrigin,
    authorize("customer", "admin"),
    memoryUpload.array("supportingImages", 4),
    validateBody(createManpowerSchema),
    asyncHandler(manpowerController.createRequirement)
);

manpowerRouter.get(
    "/",
    authorize("customer", "admin"),
    asyncHandler(manpowerController.listCustomerRequirements)
);

manpowerRouter.get(
    "/:id",
    authorize("customer", "admin", "provider"),
    asyncHandler(manpowerController.getDossier)
);

manpowerRouter.post(
    "/:id/confirm-completion",
    requireTrustedOrigin,
    authorize("customer"),
    validateBody(customerConfirmCompletionSchema),
    asyncHandler(manpowerController.confirmCompletion)
);

manpowerRouter.post(
    "/:id/cancel",
    requireTrustedOrigin,
    authorize("customer"),
    asyncHandler(manpowerController.cancelRequirement)
);

/* -------------------------------------------------------------------------- */
/*                       ADMIN WORKFLOW & DISPATCH ROUTES                     */
/* -------------------------------------------------------------------------- */

manpowerRouter.patch(
    "/:id/review",
    requireTrustedOrigin,
    authorize("admin"),
    validateBody(adminReviewManpowerSchema),
    asyncHandler(manpowerController.adminReview)
);

manpowerRouter.get(
    "/:id/eligible-workers",
    authorize("admin"),
    asyncHandler(manpowerController.getEligibleWorkers)
);

manpowerRouter.post(
    "/:id/offers",
    requireTrustedOrigin,
    authorize("admin"),
    validateBody(sendManpowerOffersSchema),
    asyncHandler(manpowerController.sendOffers)
);

manpowerRouter.post(
    "/:id/crew/confirm",
    requireTrustedOrigin,
    authorize("admin"),
    validateBody(confirmCrewSchema),
    asyncHandler(manpowerController.confirmCrew)
);

manpowerRouter.post(
    "/:id/supervisor",
    requireTrustedOrigin,
    authorize("admin"),
    validateBody(assignSupervisorSchema),
    asyncHandler(manpowerController.assignSupervisor)
);

manpowerRouter.post(
    "/:id/dispatch",
    requireTrustedOrigin,
    authorize("admin"),
    asyncHandler(manpowerController.dispatchCrew)
);

manpowerRouter.post(
    "/:id/replace-worker",
    requireTrustedOrigin,
    authorize("admin"),
    validateBody(replaceWorkerSchema),
    asyncHandler(manpowerController.replaceWorker)
);

/* -------------------------------------------------------------------------- */
/*                       GENERATED PDF DOCUMENTS                              */
/* -------------------------------------------------------------------------- */

manpowerRouter.get(
    "/:id/documents/agreement",
    authorize("customer", "admin"),
    asyncHandler(manpowerController.downloadAgreement)
);

manpowerRouter.get(
    "/:id/documents/wage-slip",
    authorize("customer", "admin", "provider"),
    asyncHandler(manpowerController.downloadWageSlip)
);

export default manpowerRouter;
