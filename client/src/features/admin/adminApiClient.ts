import { env } from "../../config/environment";

export const ADMIN_CSRF_COOKIE = "nexora_admin_csrf";
export const ADMIN_SESSION_EXPIRED_EVENT = "nexora:admin-session-expired";
export const ADMIN_ACTIVITY_EVENT = "nexora:admin-activity";

type ApiEnvelope<T> = { success: true; data: T; message?: string };
type ErrorEnvelope = {
    success: false;
    error: { code: string; message: string; details?: Record<string, unknown> };
};

export class AdminAuthApiError extends Error {
    public readonly code: string;
    public readonly status: number;
    public readonly details?: Record<string, unknown>;

    constructor(
        code: string,
        message: string,
        status: number,
        details?: Record<string, unknown>
    ) {
        super(message);
        this.code = code;
        this.status = status;
        this.details = details;
    }
}

export function getAdminCsrfToken(): string | undefined {
    if (typeof document === "undefined") return undefined;
    return document.cookie
        .split("; ")
        .find((value) => value.startsWith(`${ADMIN_CSRF_COOKIE}=`))
        ?.split("=")
        .slice(1)
        .join("=");
}

const NON_REFRESHABLE_PATHS = new Set([
    "/admin/auth/refresh",
    "/admin/auth/login",
    "/admin/auth/verify-otp",
    "/admin/auth/resend-otp",
    "/admin/auth/logout",
]);

let activeRefreshPromise: Promise<unknown> | undefined;

export function resetAdminRefreshState(): void {
    activeRefreshPromise = undefined;
}

function dispatchAdminEvent(name: string, detail?: Record<string, unknown>): void {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent(name, { detail }));
}

export async function adminRequest<T>(
    path: string,
    init: RequestInit = {},
    allowRefresh = true
): Promise<T> {
    const csrf = getAdminCsrfToken();
    const isFormData =
        typeof FormData !== "undefined" && init.body instanceof FormData;

    const headers: Record<string, string> = {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
        ...((init.headers as Record<string, string>) || {}),
    };

    let response: Response;
    try {
        response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
            ...init,
            credentials: "include",
            headers,
        });
    } catch {
        throw new AdminAuthApiError(
            "NETWORK_ERROR",
            "Unable to communicate with the administrative gateway. Please verify network status.",
            0
        );
    }

    const payload = (await response.json().catch(() => null)) as
        | ApiEnvelope<T>
        | ErrorEnvelope
        | null;

    if (!response.ok || !payload || !payload.success) {
        const error = payload && !payload.success ? payload.error : undefined;
        const isAuthFailure =
            response.status === 401 &&
            (!error?.code ||
                error.code === "SESSION_EXPIRED" ||
                error.code === "UNAUTHENTICATED");

        if (
            allowRefresh &&
            isAuthFailure &&
            !NON_REFRESHABLE_PATHS.has(path)
        ) {
            try {
                activeRefreshPromise ??= adminRequest<unknown>(
                    "/admin/auth/refresh",
                    { method: "POST" },
                    false
                ).finally(() => {
                    activeRefreshPromise = undefined;
                });
                await activeRefreshPromise;
                return adminRequest<T>(path, init, false);
            } catch (refreshError) {
                const message =
                    refreshError instanceof Error
                        ? refreshError.message
                        : "Your administrative session has expired.";
                dispatchAdminEvent(ADMIN_SESSION_EXPIRED_EVENT, { message });
                throw refreshError;
            }
        }

        throw new AdminAuthApiError(
            error?.code ?? "REQUEST_FAILED",
            error?.message ?? "The administrative request could not be completed.",
            response.status,
            error?.details
        );
    }

    if (!NON_REFRESHABLE_PATHS.has(path) || path === "/admin/auth/refresh") {
        dispatchAdminEvent(ADMIN_ACTIVITY_EVENT);
    }

    return payload.data;
}
