import http from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { app } from "./App.js";
import { env } from "./config/environment.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { retryPendingEmailOutbox } from "./services/email/email.service.js";
import { reviewService } from "./modules/reviews/review.service.js";
import { ongoingEnquiryService } from "./modules/ongoingEnquiries/ongoingEnquiry.service.js";
import { attachChatSocket } from "./socket/chatSocket.js";
import { matchingService } from "./modules/matching/matching.service.js";
import { ManpowerRequirementModel } from "./modules/customers/customer.model.js";

const server = http.createServer(app);
let outboxTimer: NodeJS.Timeout | undefined;
let reminderTimer: NodeJS.Timeout | undefined;
let ongoingExpiryTimer: NodeJS.Timeout | undefined;
let outboxRun: Promise<unknown> | undefined;
let ongoingExpiryRun: Promise<unknown> | undefined;
let matchingTimer: NodeJS.Timeout | undefined;
let matchingRun: Promise<unknown> | undefined;

function pollEmailOutbox(): void {
    if (outboxRun) return;
    outboxRun = retryPendingEmailOutbox()
        .catch(() => console.error("[EmailService] Outbox processing failed."))
        .finally(() => { outboxRun = undefined; });
}

function pollOverdueOngoingEnquiries(): void {
    if (ongoingExpiryRun) return;
    ongoingExpiryRun = ongoingEnquiryService
        .expireOverdueEnquiries()
        .catch(() => console.error("[OngoingEnquiry] Expiry sweep failed."))
        .finally(() => { ongoingExpiryRun = undefined; });
}

function pollMatchingEngine(): void {
    if (matchingRun) return;
    matchingRun = matchingService
        .processMatchingEngineCycle()
        .catch((err) => console.error("[MatchingEngine] Background cycle failed:", err?.message || err))
        .finally(() => {
            matchingRun = undefined;
        });
}

// Initialize Socket.IO with CORS settings aligned with env configuration
export const io = new SocketIOServer(server, {
    cors: {
        origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
        methods: ["GET", "POST"],
        credentials: true,
    },
});

attachChatSocket(io);

/**
 * Starts the HTTP server and establishes the database connection.
 */
async function startServer(): Promise<void> {
    try {
        // Connect to MongoDB Atlas
        await connectDatabase();
        await ManpowerRequirementModel.syncIndexes().catch(() => {});
        pollEmailOutbox();
        pollOverdueOngoingEnquiries();
        outboxTimer = setInterval(pollEmailOutbox, 5_000).unref();
        pollMatchingEngine();
        matchingTimer = setInterval(pollMatchingEngine, 5_000).unref();
        ongoingExpiryTimer = setInterval(pollOverdueOngoingEnquiries, 60_000).unref();
        reminderTimer = setInterval(() => {
            void reviewService.dispatchPendingReviewReminders().catch(() => undefined);
        }, 6 * 60 * 60 * 1000).unref();

        // Start listening on configured PORT
        server.listen(env.PORT, () => {
            console.log(
                `🚀 [Server] NEXORA backend running in ${env.NODE_ENV} mode on port ${env.PORT}`
            );
            console.log(
                `📡 [API] Base URL: http://localhost:${env.PORT}${env.API_PREFIX}`
            );
            console.log(`🌐 [CORS] Allowed origin: ${env.CORS_ORIGIN}`);
        });
    } catch (error) {
        console.error("❌ [Server] Failed to start server:", error);
        process.exit(1);
    }
}

// Graceful shutdown handling
async function shutdown(signal: string): Promise<void> {
    clearInterval(outboxTimer);
<<<<<<< HEAD
    clearInterval(reminderTimer);
    clearInterval(ongoingExpiryTimer);
    clearInterval(matchingTimer);
=======
    clearInterval(matchingTimer);
    clearInterval(reminderTimer);
    clearInterval(ongoingExpiryTimer);
>>>>>>> siraj
    console.log(
        `\n🛑 [Server] Received ${signal}. Starting graceful shutdown...`
    );

    io.close(() => {
        console.log("🔌 [Socket.IO] All connections closed.");
    });

    server.close(async () => {
        console.log("🛑 [HTTP] Server stopped listening for new requests.");
        try {
            await outboxRun;
            await matchingRun;
            await disconnectDatabase();
            console.log("✅ [Server] Graceful shutdown completed cleanly.");
            process.exit(0);
        } catch (err) {
            console.error("❌ [Server] Error during database disconnect:", err);
            process.exit(1);
        }
    });

    // Force shutdown if cleanup takes too long
    setTimeout(() => {
        console.error("⚠️ [Server] Forced shutdown after timeout.");
        process.exit(1);
    }, 10000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();

export { server };
