import express from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { requireTrustedOrigin } from "../middleware/trustedOrigin.js";
import { validateBody } from "../middleware/validate.js";
import { reviewController } from "../modules/reviews/review.controller.js";
import { reviseReviewSchema, submitReviewSchema } from "../modules/reviews/review.validation.js";

export const reviewRouter = express.Router();

reviewRouter.use(authenticate);

reviewRouter.get(
    "/eligibility/:bookingId",
    authorize("customer", "provider"),
    reviewController.checkEligibility.bind(reviewController)
);

reviewRouter.post(
    "/",
    requireTrustedOrigin,
    authorize("customer", "provider"),
    validateBody(submitReviewSchema),
    reviewController.submitReview.bind(reviewController)
);

reviewRouter.get(
    "/submitted",
    authorize("customer", "provider"),
    reviewController.getSubmittedReviews.bind(reviewController)
);

reviewRouter.get(
    "/received",
    authorize("customer", "provider"),
    reviewController.getReceivedReviews.bind(reviewController)
);

reviewRouter.patch(
    "/:reviewId/revise",
    requireTrustedOrigin,
    authorize("customer", "provider"),
    validateBody(reviseReviewSchema),
    reviewController.reviseReview.bind(reviewController)
);

export default reviewRouter;
