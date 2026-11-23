import { env } from "../../config/environment";
import type { PublicUser } from "../auth/authApi";

export type AdminUser = PublicUser & {
    role: "admin";
};

export type AdminMfaChallengeResponse = {
    challengeId: string;
    expiresInSeconds: number;
    resendAvailableInSeconds: number;
    email: string;
};

export type AdminSessionResponse = {
    user: AdminUser;
    permissions: string[];
};

type ApiEnvelope<T> = { success: true; data: T; message?: string };
type ErrorEnvelope = {
    success: false;
    error: { code: string; message: string; details?: Record<string, number> };
};

export class AdminAuthApiError extends Error {
    public readonly code: string;
    public readonly status: number;
    public readonly details?: Record<string, number>;

    constructor(
        code: string,
        message: string,
        status: number,
        details?: Record<string, number>
    ) {
        super(message);
        this.code = code;
        this.status = status;
        this.details = details;
    }
}

function csrfToken(): string | undefined {
    if (typeof document === "undefined") return undefined;
    return document.cookie
        .split("; ")
        .find((value) => value.startsWith("nexora_csrf="))
        ?.split("=")
        .slice(1)
        .join("=");
}

async function adminApi<T>(
    path: string,
    init: RequestInit = {}
): Promise<T> {
    const csrf = csrfToken();
    let response: Response;
    try {
        response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
            ...init,
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
                ...init.headers,
            },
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
        throw new AdminAuthApiError(
            error?.code ?? "REQUEST_FAILED",
            error?.message ?? "The administrative request could not be completed.",
            response.status,
            error?.details
        );
    }

    return payload.data;
}

export function adminLogin(email: string, password: string) {
    return adminApi<AdminMfaChallengeResponse>("/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
    });
}

export function adminVerifyOtp(email: string, challengeId: string, otp: string) {
    return adminApi<AdminSessionResponse>("/admin/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, challengeId, otp }),
    });
}

export function adminResendOtp(email: string, challengeId: string) {
    return adminApi<AdminMfaChallengeResponse>("/admin/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email, challengeId }),
    });
}

export function getAdminMe() {
    return adminApi<AdminSessionResponse>("/admin/auth/me");
}

export function adminLogout() {
    return adminApi<{ message: string }>("/admin/auth/logout", {
        method: "POST",
    });
}
