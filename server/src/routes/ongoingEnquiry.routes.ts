import express, { type NextFunction, type Request, type Response } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import {
    ONGOING_ENQUIRY_MAX_ATTACHMENTS,
    ongoingEnquiryAttachmentUpload,
} from "../middleware/upload.js";
import { validateBody } from "../middleware/validate.js";
import {
    cancelOngoingEnquirySchema,
    createOngoingEnquirySchema,
    expressOngoingInterestSchema,
    extendOngoingEnquirySchema,
    ongoingEnquiryController,
    repostOngoingEnquirySchema,
    selectOngoingProposalSchema,
    submitOngoingProposalSchema,
} from "../modules/ongoingEnquiries/index.js";

export const ongoingEnquiryRouter = express.Router();

ongoingEnquiryRouter.use(authenticate);

function parseMultipartOngoingEnquiryBody(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
    if (req.body && typeof req.body === "object") {
        const b = req.body as Record<string, any>;
        for (const jsonKey of ["location", "preferredDays"]) {
            if (typeof b[jsonKey] === "string") {
                try {
                    b[jsonKey] = JSON.parse(b[jsonKey]);
                } catch {
                    // Let Zod report invalid structure
                }
            }
        }
        for (const numKey of [
            "expectedDurationPerVisitMinutes",
            "budgetMin",
            "budgetMax",
        ]) {
            if (typeof b[numKey] === "string") {
                if (b[numKey].trim() === "") {
                    delete b[numKey];
                } else {
                    const parsed = Number(b[numKey]);
                    if (!Number.isNaN(parsed)) b[numKey] = parsed;
                }
            }
        }
        for (const optStrKey of [
            "subcategoryId",
            "subcategoryName",
            "serviceId",
            "endDate",
            "pricingBasis",
            "invitedProviderId",
        ]) {
            if (typeof b[optStrKey] === "string" && b[optStrKey].trim() === "") {
                delete b[optStrKey];
            }
        }
    }
    next();
}

// Customer endpoints
ongoingEnquiryRouter.post(
    "/",
    requireTrustedOrigin,
    authorize("customer"),
    ongoingEnquiryAttachmentUpload.array(
        "attachments",
        ONGOING_ENQUIRY_MAX_ATTACHMENTS
    ),
    parseMultipartOngoingEnquiryBody,
    validateBody(createOngoingEnquirySchema),
    ongoingEnquiryController.createEnquiry.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.get(
    "/customer",
    authorize("customer"),
    ongoingEnquiryController.listCustomerEnquiries.bind(ongoingEnquiryController)
);

// Provider endpoints (declared before /:enquiryId so static segments match first)
ongoingEnquiryRouter.get(
    "/provider",
    authorize("provider"),
    ongoingEnquiryController.listProviderEnquiries.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.get(
    "/provider/history",
    authorize("provider"),
    ongoingEnquiryController.listProviderProposalHistory.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.get(
    "/:enquiryId/attachments/:attachmentId",
    authorize("customer", "provider"),
    ongoingEnquiryController.getEnquiryAttachmentAccess.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.get(
    "/:enquiryId",
    authorize("customer"),
    ongoingEnquiryController.getCustomerEnquiryDetail.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.patch(
    "/:enquiryId/cancel",
    requireTrustedOrigin,
    authorize("customer"),
    validateBody(cancelOngoingEnquirySchema),
    ongoingEnquiryController.cancelEnquiry.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.patch(
    "/:enquiryId/extend",
    requireTrustedOrigin,
    authorize("customer"),
    validateBody(extendOngoingEnquirySchema),
    ongoingEnquiryController.extendEnquiryDeadline.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.post(
    "/:enquiryId/repost",
    requireTrustedOrigin,
    authorize("customer"),
    validateBody(repostOngoingEnquirySchema),
    ongoingEnquiryController.repostEnquiry.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.post(
    "/:enquiryId/select-proposal",
    requireTrustedOrigin,
    authorize("customer"),
    validateBody(selectOngoingProposalSchema),
    ongoingEnquiryController.selectProposal.bind(ongoingEnquiryController)
);

// Provider response endpoints
ongoingEnquiryRouter.post(
    "/:enquiryId/interest",
    requireTrustedOrigin,
    authorize("provider"),
    validateBody(expressOngoingInterestSchema),
    ongoingEnquiryController.expressInterest.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.post(
    "/:enquiryId/proposal",
    requireTrustedOrigin,
    authorize("provider"),
    validateBody(submitOngoingProposalSchema),
    ongoingEnquiryController.submitOrUpdateProposal.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.patch(
    "/:enquiryId/decline",
    requireTrustedOrigin,
    authorize("provider"),
    ongoingEnquiryController.declineEnquiry.bind(ongoingEnquiryController)
);

ongoingEnquiryRouter.patch(
    "/:enquiryId/withdraw",
    requireTrustedOrigin,
    authorize("provider"),
    ongoingEnquiryController.withdrawProposal.bind(ongoingEnquiryController)
);

export default ongoingEnquiryRouter;
