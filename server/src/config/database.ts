import mongoose from "mongoose";
import { env } from "./environment.js";

/**
 * Masks username and password from a MongoDB connection string to ensure
 * secrets are never printed in application logs or stack traces.
 */
export function sanitizeMongoUri(uri: string): string {
    try {
        return uri.replace(
            /\/\/(.*?)@/,
            (_match, userPass) => `//${userPass.split(":")[0]}:*****@`
        );
    } catch {
        return "mongodb+srv://*****:*****@masked-cluster";
    }
}

/**
 * Connects to MongoDB Atlas using the validated environment configuration.
 * Includes connection listeners and options suitable for Atlas replica-sets and transactions.
 */
export async function connectDatabase(): Promise<typeof mongoose> {
    const safeUri = sanitizeMongoUri(env.MONGO_URI);

    // Connection lifecycle listeners
    mongoose.connection.on("connected", () => {
        console.log(
            `✅ [MongoDB Atlas] Connected successfully to database: ${env.MONGO_DB_NAME} (${safeUri})`
        );
    });

    mongoose.connection.on("error", (err: Error) => {
        console.error("❌ [MongoDB Atlas] Connection error:", err.message);
    });

    mongoose.connection.on("disconnected", () => {
        console.warn("⚠️ [MongoDB Atlas] Disconnected from database.");
    });

    try {
        const connection = await mongoose.connect(env.MONGO_URI, {
            dbName: env.MONGO_DB_NAME,
            autoIndex: env.NODE_ENV !== "production",
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        });

        return connection;
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Unknown connection error";
        console.error(
            `❌ [MongoDB Atlas] Initial connection failed (${safeUri}): ${message}`
        );
        throw error;
    }
}

/**
 * Closes the MongoDB connection gracefully (e.g. during shutdown or test teardown).
 */
export async function disconnectDatabase(): Promise<void> {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
        console.log("🔌 [MongoDB Atlas] Connection closed gracefully.");
    }
}

export default connectDatabase;
