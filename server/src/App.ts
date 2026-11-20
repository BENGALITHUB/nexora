import express, {
    type Request,
    type Response,
    type NextFunction,
} from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/environment.js";

export const app = express();

// Security and utility middleware
app.use(helmet());
app.use(
    cors({
        origin: env.CORS_ORIGIN,
        credentials: true,
    })
);
app.use(express.json({ limit: `${env.MAX_FILE_SIZE_MB}mb` }));
app.use(
    express.urlencoded({ extended: true, limit: `${env.MAX_FILE_SIZE_MB}mb` })
);
app.use(cookieParser(env.COOKIE_SECRET));

// Health check endpoints
app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({
        status: "ok",
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
    });
});

app.get(`${env.API_PREFIX}/health`, (_req: Request, res: Response) => {
    res.status(200).json({
        status: "ok",
        environment: env.NODE_ENV,
        prefix: env.API_PREFIX,
        timestamp: new Date().toISOString(),
    });
});

// Centralized error handling middleware
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Unhandled application error:", err.message);
    res.status(500).json({
        error: "Internal Server Error",
        message:
            env.NODE_ENV === "production"
                ? "An unexpected error occurred."
                : err.message,
    });
});

export default app;
