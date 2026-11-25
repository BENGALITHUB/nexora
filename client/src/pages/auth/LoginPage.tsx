import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthLoadingButton } from "../../features/auth/loginComponents";
import { signInWithPassword } from "../../features/auth/authApi";
import {
    PasswordField,
    credentialInputClass,
} from "../../features/auth/PasswordField";
import { PasswordPageLayout } from "./PasswordPageLayout";

export function LoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    async function signIn(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setBusy(true);
        setError("");
        try {
            const { user } = await signInWithPassword(
                String(data.get("email")),
                String(data.get("password"))
            );
            if (user.mustChangePassword) {
                navigate("/change-password", { replace: true });
                return;
            }
            navigate(
                user.role === "provider"
                    ? "/provider/overview"
                    : "/customer/overview",
                { replace: true }
            );
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : "Sign-in could not be completed."
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <PasswordPageLayout
            title="Welcome back"
            description="Sign in to your NEXORA account."
        >
            {location.state?.passwordSaved && (
                <p
                    className="mt-5 rounded-xl border border-[#C6A56B]/40 bg-white p-3 text-sm text-[#576561]"
                    role="status"
                >
                    Your password has been saved. You can now sign in.
                </p>
            )}
            <form className="mt-6 space-y-5" onSubmit={signIn}>
                <label className="block space-y-2 text-sm font-bold">
                    <span>Email address</span>
                    <input
                        name="email"
                        type="email"
                        autoComplete="username"
                        maxLength={254}
                        required
                        className={credentialInputClass}
                    />
                </label>
                <PasswordField
                    label="Password"
                    name="password"
                    autoComplete="current-password"
                />
                <div className="text-right">
                    <Link
                        to="/forgot-password"
                        className="text-sm font-bold text-[#765B2E] underline underline-offset-4"
                    >
                        Forgot Password
                    </Link>
                </div>
                {error && (
                    <p role="alert" className="text-sm text-[#A93636]">
                        {error}
                    </p>
                )}
                <AuthLoadingButton isLoading={busy} loadingLabel="Signing in…">
                    Sign In
                </AuthLoadingButton>
            </form>
            <footer className="mt-8 border-t border-[#101F30]/10 pt-5 text-center text-sm text-[#576561]">
                New to NEXORA?{" "}
                <Link
                    to="/register"
                    className="font-extrabold text-[#101F30] underline decoration-[#C6A56B] underline-offset-4"
                >
                    Create an account
                </Link>
            </footer>
        </PasswordPageLayout>
    );
}

export default LoginPage;
