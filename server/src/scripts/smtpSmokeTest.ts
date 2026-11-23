import { env } from "../config/environment.js";
import {
    sendSmtpSmokeEmail,
    verifySmtpConnection,
} from "../services/email/email.service.js";

async function run(): Promise<void> {
    if (!env.SMTP_SMOKE_RECIPIENT) {
        throw new Error(
            "SMTP_SMOKE_RECIPIENT must be set to an approved developer-controlled address."
        );
    }
    await verifySmtpConnection();
    await sendSmtpSmokeEmail(env.SMTP_SMOKE_RECIPIENT);
    console.log("SMTP connectivity test completed successfully.");
}

run().catch((error: unknown) => {
    console.error(
        "SMTP connectivity test failed:",
        error instanceof Error ? error.message : "Unknown error"
    );
    process.exitCode = 1;
});
