import { env } from "../../config/environment";

export type PublicUser = {
    id: string;
    email: string;
    fullName: string;
    role: "customer" | "provider" | "admin";
    status: "active" | "pending" | "suspended" | "rejected";
    emailVerified: boolean;
    phoneVerified: boolean;
    mustChangePassword?: boolean;
};

export type OtpChallengeResponse = {
    challengeId: string;
    expiresInSeconds: number;
    resendAvailableInSeconds: number;
};

export type RoleLegalPolicySet = {
    termsAndConditions: string[];
    privacyPolicy: string[];
    updatedAt: string | null;
};

export type RegistrationLegalPolicies = {
    customer: RoleLegalPolicySet;
    provider: RoleLegalPolicySet;
};

type ApiEnvelope<T> = { success: true; data: T; message?: string };
type ErrorEnvelope = {
    success: false;
    error: { code: string; message: string; details?: Record<string, number> };
};

export class AuthApiError extends Error {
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

let refreshing: Promise<unknown> | undefined;

async function api<T>(
    path: string,
    init: RequestInit = {},
    allowRefresh = true
): Promise<T> {
    const csrf = csrfToken();
    const isFormData = init.body instanceof FormData;
    let response: Response;
    try {
        response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
            ...init,
            credentials: "include",
            headers: {
                ...(isFormData ? {} : { "Content-Type": "application/json" }),
                ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
                ...init.headers,
            },
        });
    } catch {
        throw new AuthApiError(
            "NETWORK_ERROR",
            "We could not reach NEXORA. Check your connection and try again.",
            0
        );
    }
    const payload = (await response.json().catch(() => null)) as
        ApiEnvelope<T> | ErrorEnvelope | null;
    if (!response.ok || !payload || !payload.success) {
        const error = payload && !payload.success ? payload.error : undefined;
        if (
            allowRefresh &&
            response.status === 401 &&
            (error?.code === "SESSION_EXPIRED" || error?.code === "UNAUTHENTICATED") &&
            path !== "/auth/refresh" &&
            path !== "/auth/login"
        ) {
            refreshing ??= api<{ user: PublicUser }>("/auth/refresh", { method: "POST" }, false)
                .finally(() => { refreshing = undefined; });
            await refreshing;
            return api<T>(path, init, false);
        }
        throw new AuthApiError(
            error?.code ?? "REQUEST_FAILED",
            error?.message ?? "The request could not be completed.",
            response.status,
            error?.details
        );
    }
    return payload.data;
}

export function getRegistrationLegalPolicies() {
    return api<RegistrationLegalPolicies>("/auth/legal-policies", {
        cache: "no-store",
    });
}

export function sendEmailOtp(email: string, purpose: "registration") {
    return api<OtpChallengeResponse>("/auth/email/send-otp", {
        method: "POST",
        body: JSON.stringify({ email, purpose }),
    });
}

export function resendEmailOtp(
    email: string,
    challengeId: string,
    purpose: "registration"
) {
    return api<OtpChallengeResponse>("/auth/email/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email, challengeId, purpose }),
    });
}

export function verifyEmailOtp(
    email: string,
    challengeId: string,
    otp: string,
    purpose: "registration"
) {
    return api<{ challengeId: string; user?: PublicUser }>(
        "/auth/email/verify-otp",
        {
            method: "POST",
            body: JSON.stringify({ email, challengeId, otp, purpose }),
        }
    );
}

function registrationFormData(
    values: Record<string, unknown>,
    challengeId: string,
    fileFields: string[]
) {
    const form = new FormData();
    const data: Record<string, unknown> = { challengeId };
    for (const [key, value] of Object.entries(values)) {
        if (fileFields.includes(key)) {
            if (value instanceof File) form.append(key, value);
        } else {
            data[key] = value;
        }
    }
    form.append("data", JSON.stringify(data));
    return form;
}

export function registerCustomer(
    values: Record<string, unknown>,
    challengeId: string
) {
    return api<{ user: PublicUser }>("/auth/register/customer", {
        method: "POST",
        body: registrationFormData(values, challengeId, ["profilePhoto"]),
    });
}

export function registerProvider(
    values: Record<string, unknown>,
    challengeId: string
) {
    return api<{ user: PublicUser }>("/auth/register/provider", {
        method: "POST",
        body: registrationFormData(values, challengeId, [
            "profilePhoto",
            "identityDocument",
            "professionalCertificate",
        ]),
    });
}

export function getCurrentUser() {
    return api<{ user: PublicUser }>("/auth/me");
}

export function loginWithPassword(values: {
    email: string;
    password: string;
    role?: "customer" | "provider";
}) {
    return api<{ user: PublicUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
    });
}

export function changePassword(values: {
    currentPassword: string;
    newPassword: string;
}) {
    return api<{ user: PublicUser }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(values),
    });
}

export function forgotPassword(email: string) {
    return api<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
    });
}

export function resetPassword(values: {
    email: string;
    token: string;
    newPassword: string;
}) {
    return api<{ message: string }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(values),
    });
}

export function logout() {
    return api<Record<string, never>>("/auth/logout", { method: "POST" });
}

export function signInWithPassword(email: string, password: string) {
    return postAuth<{ user: PublicUser }>("/auth/login", { email, password });
}

export function requestPasswordLink(email: string) {
    return postAuth("/auth/forgot-password", { email });
}

export function savePasswordFromLink(mode: "set" | "reset", token: string, password: string) {
    return postAuth(`/auth/${mode}-password`, { token, password });
}

export function changeAccountPassword(currentPassword: string, password: string) {
    return postAuth<{ user: PublicUser }>("/auth/change-password", { currentPassword, password });
}

function postAuth<T = Record<string, never>>(path: string, fields: Record<string, string>) {
    return api<T>(path, { method: "POST", body: JSON.stringify(fields) });
}
