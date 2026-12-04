import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { AuthSessionModel } from "../modules/auth/authSession.model.js";
import { OtpChallengeModel } from "../modules/auth/otpChallenge.model.js";
import { OtpRateLimitModel } from "../modules/auth/otpRateLimit.model.js";
import { UserModel } from "../modules/users/user.model.js";
import { EmailNotificationModel } from "../modules/admin/emailNotification.model.js";
import { CustomerNotificationModel } from "../modules/customers/customer.model.js";
import { ProviderNotificationModel } from "../modules/providers/provider.model.js";
import { ModerationRuleModel } from "../modules/reviews/moderationRule.model.js";
import { ReviewModel } from "../modules/reviews/review.model.js";
import { UserWarningModel } from "../modules/reviews/userWarning.model.js";
import { OngoingServiceEnquiryModel } from "../modules/ongoingEnquiries/ongoingEnquiry.model.js";
import { ProviderEnquiryResponseModel } from "../modules/ongoingEnquiries/providerEnquiryResponse.model.js";
import { OngoingEngagementModel } from "../modules/ongoingEnquiries/ongoingEngagement.model.js";
import { ProviderScheduleGuardModel } from "../modules/ongoingEnquiries/providerScheduleGuard.model.js";
import { BookingModel, ServiceOfferModel } from "../modules/providers/provider.model.js";

async function assertNoDuplicateNotificationKeys(): Promise<void> {
    const [providerDups, customerDups, reviewDups] = await Promise.all([
        ProviderNotificationModel.aggregate([
            { $match: { eventKey: { $type: "string" } } },
            { $group: { _id: { recipientId: "$recipientId", eventKey: "$eventKey" }, count: { $sum: 1 } } },
            { $match: { count: { $gt: 1 } } },
            { $limit: 5 },
        ]),
        CustomerNotificationModel.aggregate([
            { $match: { eventKey: { $type: "string" } } },
            { $group: { _id: { customerId: "$customerId", eventKey: "$eventKey" }, count: { $sum: 1 } } },
            { $match: { count: { $gt: 1 } } },
            { $limit: 5 },
        ]),
        ReviewModel.aggregate([
            { $group: { _id: { bookingId: "$bookingId", reviewerId: "$reviewerId" }, count: { $sum: 1 } } },
            { $match: { count: { $gt: 1 } } },
            { $limit: 5 },
        ]),
    ]);

    if (providerDups.length > 0 || customerDups.length > 0 || reviewDups.length > 0) {
        throw new Error(
            `Duplicate key conflict detected before index creation (providerNotifications=${providerDups.length}, customerNotifications=${customerDups.length}, reviews=${reviewDups.length}).`
        );
    }
}

async function run(): Promise<void> {
    await connectDatabase();
    await assertNoDuplicateNotificationKeys();
    await Promise.all([
        UserModel.createIndexes(),
        OtpChallengeModel.createIndexes(),
        OtpRateLimitModel.createIndexes(),
        AuthSessionModel.createIndexes(),
        EmailNotificationModel.createIndexes(),
        ReviewModel.createIndexes(),
        ModerationRuleModel.createIndexes(),
        UserWarningModel.createIndexes(),
        CustomerNotificationModel.createIndexes(),
        ProviderNotificationModel.createIndexes(),
        OngoingServiceEnquiryModel.createIndexes(),
        ProviderEnquiryResponseModel.createIndexes(),
        OngoingEngagementModel.createIndexes(),
        ProviderScheduleGuardModel.createIndexes(),
        BookingModel.createIndexes(),
        ServiceOfferModel.createIndexes(),
    ]);
    await disconnectDatabase();
    console.log("NEXORA authentication indexes created successfully.");
}

run().catch((error: unknown) => {
    console.error(
        "Authentication index creation failed:",
        error instanceof Error ? error.message : "Unknown error"
    );
    process.exitCode = 1;
});
