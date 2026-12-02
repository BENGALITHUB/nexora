import { z } from "zod";

const clientEnvSchema = z.object({
    VITE_API_BASE_URL: z.string().default("http://localhost:5000/api/v1"),
    VITE_SOCKET_URL: z.string().default("http://localhost:5000"),
    VITE_GOOGLE_MAPS_API_KEY: z.string().optional(),
    MODE: z.string().default("development"),
    DEV: z.boolean().default(true),
    PROD: z.boolean().default(false),
});

export type ClientEnvironment = z.infer<typeof clientEnvSchema>;

function loadClientEnv(): ClientEnvironment {
    const rawEnv = {
        VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
        VITE_SOCKET_URL: import.meta.env.VITE_SOCKET_URL,
        VITE_GOOGLE_MAPS_API_KEY: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
        MODE: import.meta.env.MODE,
        DEV: import.meta.env.DEV,
        PROD: import.meta.env.PROD,
    };

    const parsed = clientEnvSchema.safeParse(rawEnv);

    if (!parsed.success) {
        console.error("❌ [Client] Environment variable validation failed:");
        parsed.error.issues.forEach((issue) => {
            console.error(` • [${issue.path.join(".")}]: ${issue.message}`);
        });

        return {
            VITE_API_BASE_URL: "http://localhost:5000/api/v1",
            VITE_SOCKET_URL: "http://localhost:5000",
            MODE: "development",
            DEV: true,
            PROD: false,
        };
    }

    return Object.freeze(parsed.data);
}

export const env: ClientEnvironment = loadClientEnv();
export default env;
