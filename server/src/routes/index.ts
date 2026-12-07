import express, { type Request, type Response } from "express";
import { authRouter } from "./auth.routes.js";
import { adminRouter } from "./admin.routes.js";
import { adminRegistrationRouter } from "./adminRegistration.routes.js";
import { providerRouter } from "./provider.routes.js";
import { customerRouter } from "./customer.routes.js";
import { mediaRouter } from "./media.routes.js";
import { categoryRouter } from "./category.routes.js";
import { locationRouter } from "./location.routes.js";
import { serviceRequestRouter } from "./serviceRequest.routes.js";
import { matchingRouter } from "./matching.routes.js";
import { bookingRouter } from "./booking.routes.js";
import { paymentRouter } from "./payment.routes.js";
import { notificationRouter } from "./notification.routes.js";
import { chatRouter } from "./chat.routes.js";
import { complaintRouter } from "./complaint.routes.js";
import { manpowerRouter } from "./manpower.routes.js";
import { reviewRouter } from "./review.routes.js";
import { ongoingEnquiryRouter } from "./ongoingEnquiry.routes.js";
import { ongoingEngagementRouter } from "./ongoingEngagement.routes.js";
import { env } from "../config/environment.js";

export {
    authRouter,
    adminRouter,
    adminRegistrationRouter,
    providerRouter,
    customerRouter,
    mediaRouter,
    categoryRouter,
    locationRouter,
    serviceRequestRouter,
    matchingRouter,
    bookingRouter,
    paymentRouter,
    notificationRouter,
    chatRouter,
    complaintRouter,
    manpowerRouter,
    reviewRouter,
    ongoingEnquiryRouter,
    ongoingEngagementRouter,
};

export const apiRouter = express.Router();

// Health check endpoint mounted on central router
apiRouter.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({
        status: "ok",
        environment: env.NODE_ENV,
        prefix: env.API_PREFIX,
        timestamp: new Date().toISOString(),
    });
});

// Centralized Core Role & Entity Routers
apiRouter.use("/auth", authRouter);
apiRouter.use("/admin/auth", adminRouter);
apiRouter.use("/admin/registrations", adminRegistrationRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/providers", providerRouter);
apiRouter.use("/customers", customerRouter);
apiRouter.use("/media", mediaRouter);

// Domain-Specific Specialized Routers
apiRouter.use("/categories", categoryRouter);
apiRouter.use("/locations", locationRouter);
apiRouter.use("/service-requests", serviceRequestRouter);
apiRouter.use("/matching", matchingRouter);
apiRouter.use("/bookings", bookingRouter);
apiRouter.use("/payments", paymentRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use("/chat", chatRouter);
apiRouter.use("/complaints", complaintRouter);
apiRouter.use("/manpower", manpowerRouter);
apiRouter.use("/reviews", reviewRouter);
apiRouter.use("/ongoing-enquiries", ongoingEnquiryRouter);
apiRouter.use("/ongoing-engagements", ongoingEngagementRouter);

export default apiRouter;
