import { io, type Socket } from "socket.io-client";
import { env } from "../../config/environment";

function resolveSocketOrigin(): string {
    try {
        const parsed = new URL(env.VITE_API_BASE_URL);
        return parsed.origin;
    } catch {
        return typeof window !== "undefined" ? window.location.origin : "http://localhost:5000";
    }
}

export function createChatSocket(portal?: "admin" | "public"): Socket {
    return io(resolveSocketOrigin(), {
        withCredentials: true,
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        ...(portal ? { auth: { portal } } : {}),
    });
}
