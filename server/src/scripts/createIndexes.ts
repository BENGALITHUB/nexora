import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { AuthSessionModel } from "../modules/auth/authSession.model.js";
import { OtpChallengeModel } from "../modules/auth/otpChallenge.model.js";
import { OtpRateLimitModel } from "../modules/auth/otpRateLimit.model.js";
import { UserModel } from "../modules/users/user.model.js";
import { EmailNotificationModel } from "../modules/admin/emailNotification.model.js";

async function run(): Promise<void> {
    await connectDatabase();
    await Promise.all([
        UserModel.createIndexes(),
        OtpChallengeModel.createIndexes(),
        OtpRateLimitModel.createIndexes(),
        AuthSessionModel.createIndexes(),
        EmailNotificationModel.createIndexes(),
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
