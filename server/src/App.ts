import express, {
    type Request,
    type Response,
    type NextFunction,
} from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/environment.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { adminAuthRouter } from "./modules/admin/adminAuth.routes.js";
import { providerRouter } from "./modules/providers/provider.routes.js";
import { customerRouter } from "./modules/customers/customer.routes.js";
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

app.use(`${env.API_PREFIX}/auth`, authRouter);
if (env.API_PREFIX !== "/api") {
    app.use("/api/auth", authRouter);
}
app.use(`${env.API_PREFIX}/admin/auth`, adminAuthRouter);
if (env.API_PREFIX !== "/api") {
    app.use("/api/admin/auth", adminAuthRouter);
}
app.use(`${env.API_PREFIX}/providers`, providerRouter);
app.use(`${env.API_PREFIX}/customers`, customerRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
