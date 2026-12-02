import type { PublicUser } from "../auth/authApi";
import { adminRequest, AdminAuthApiError } from "./adminApiClient";

export { AdminAuthApiError };

export type AdminUser = PublicUser & {
    role: "admin";
};

export type AdminMfaChallengeResponse = {
    challengeId: string;
    expiresInSeconds: number;
    resendAvailableInSeconds: number;
    email: string;
};

export type AdminSessionMetadata = {
    expiresAt: string;
    idleTimeoutMs: number;
    absoluteTimeoutMs: number;
};

export type AdminSessionResponse = {
    user: AdminUser;
    permissions: string[];
    session?: AdminSessionMetadata;
};

export function adminLogin(email: string, password: string) {
    return adminRequest<AdminMfaChallengeResponse>("/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
    });
}

export function adminVerifyOtp(email: string, challengeId: string, otp: string) {
    return adminRequest<AdminSessionResponse>("/admin/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, challengeId, otp }),
    });
}

export function adminResendOtp(email: string, challengeId: string) {
    return adminRequest<AdminMfaChallengeResponse>("/admin/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email, challengeId }),
    });
}

export function refreshAdminSession() {
    return adminRequest<AdminSessionResponse>("/admin/auth/refresh", {
        method: "POST",
    });
}

export function getAdminMe() {
    return adminRequest<AdminSessionResponse>("/admin/auth/me");
}

export function adminLogout() {
    return adminRequest<{ message: string }>("/admin/auth/logout", {
        method: "POST",
    });
}
