import express, {
    type Request,
    type Response,
    type NextFunction,
} from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/environment.js";
import { apiRouter } from "./routes/index.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

export const app = express();

if (env.NODE_ENV === "production") app.set("trust proxy", 1);

// Security and utility middleware
app.use(helmet());
app.use(
    cors({
        origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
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

// Central API Router
app.use(env.API_PREFIX, apiRouter);
if (env.API_PREFIX !== "/api") {
    app.use("/api", apiRouter);
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
