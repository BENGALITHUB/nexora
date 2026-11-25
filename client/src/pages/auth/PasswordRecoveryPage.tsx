import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    requestPasswordLink,
    savePasswordFromLink,
} from "../../features/auth/authApi";
import { AuthLoadingButton } from "../../features/auth/loginComponents";
import {
    PasswordField,
    credentialInputClass,
    validateNewPassword,
} from "../../features/auth/PasswordField";
import { PasswordPageLayout } from "./PasswordPageLayout";

const linkClass = "font-bold text-[#765B2E] underline underline-offset-4";

export function ForgotPasswordPage() {
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState("");

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const email = String(new FormData(event.currentTarget).get("email"));
        setError("");
        setBusy(true);
        try {
            await requestPasswordLink(email);
            setSent(true);
        } catch (caught) {
            setError(
                caught instanceof Error ? caught.message : "Please try again."
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <PasswordPageLayout
            title="Recover your account"
            description="Enter your registered email to request a password setup or reset link."
        >
            {sent ? (
                <p
                    role="status"
                    className="mt-6 rounded-xl border border-[#C6A56B]/40 bg-white p-4 text-sm text-[#576561]"
                >
                    If your account is eligible, we’ll email a password link.
                    Check your inbox and spam folder.
                </p>
            ) : (
                <form className="mt-6 space-y-5" onSubmit={submit}>
                    <label className="block space-y-2 text-sm font-bold">
                        <span>Registered email address</span>
                        <input
                            name="email"
                            type="email"
                            autoComplete="username"
                            maxLength={254}
                            required
                            className={credentialInputClass}
                        />
                    </label>
                    {error && (
                        <p role="alert" className="text-sm text-[#A93636]">
                            {error}
                        </p>
                    )}
                    <AuthLoadingButton
                        isLoading={busy}
                        loadingLabel="Requesting link…"
                    >
                        Email me a link
                    </AuthLoadingButton>
                </form>
            )}
            <p className="mt-6 text-sm">
                <Link to="/login" className={linkClass}>
                    Back to sign in
                </Link>
            </p>
        </PasswordPageLayout>
    );
}

export function PasswordLinkPage({ mode }: { mode: "set" | "reset" }) {
    const navigate = useNavigate();
    const [token] = useState(
        () =>
            new URLSearchParams(window.location.hash.slice(1)).get("token") ??
            ""
    );
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const validToken = /^[a-f0-9]{64}$/.test(token);

    useEffect(() => {
        if (token) {
            window.history.replaceState(
                window.history.state,
                "",
                window.location.pathname + window.location.search
            );
        }
    }, [token]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const password = String(fields.get("password"));
        const validation = validateNewPassword(
            password,
            String(fields.get("confirmPassword"))
        );
        setError(validation);
        if (validation) return;
        setBusy(true);
        try {
            await savePasswordFromLink(mode, token, password);
            navigate("/login", {
                replace: true,
                state: { passwordSaved: true },
            });
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : "The password could not be saved."
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <PasswordPageLayout
            title={mode === "set" ? "Set your password" : "Reset your password"}
            description="Choose a unique password with at least 15 characters. A passphrase works well."
        >
            {validToken ? (
                <form className="mt-6 space-y-5" onSubmit={submit}>
                    <PasswordField
                        name="password"
                        label="New password"
                        autoComplete="new-password"
                    />
                    <PasswordField
                        name="confirmPassword"
                        label="Confirm new password"
                        autoComplete="new-password"
                    />
                    {error && (
                        <p role="alert" className="text-sm text-[#A93636]">
                            {error}
                        </p>
                    )}
                    <AuthLoadingButton
                        isLoading={busy}
                        loadingLabel="Saving password…"
                    >
                        Save password
                    </AuthLoadingButton>
                </form>
            ) : (
                <p role="alert" className="mt-6 text-sm text-[#A93636]">
                    Open the link from your NEXORA email or request a new one.
                </p>
            )}
            <p className="mt-6 text-sm">
                <Link to="/forgot-password" className={linkClass}>
                    Request a new password link
                </Link>
            </p>
        </PasswordPageLayout>
    );
}
