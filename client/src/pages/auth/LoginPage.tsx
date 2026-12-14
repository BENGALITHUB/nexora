import { Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { signInWithPassword } from "../../features/auth/authApi";
import {
    AccountTypeSelector,
    AuthLoadingButton,
} from "../../features/auth/loginComponents";
import {
    isSafeCustomerReturnPath,
    loadBookingIntent,
} from "../../features/customer/bookingIntent";
import {
    credentialInputClass,
    PasswordField,
} from "../../features/auth/PasswordField";
import type { PublicLoginRole } from "../../features/auth/authSchemas";
import { PasswordPageLayout } from "./PasswordPageLayout";

const roleContext: Record<
    PublicLoginRole,
    { hint: string; destination: string }
> = {
    customer: {
        hint: "Customer context selected. Access your bookings, service history, and account.",
        destination: "/customer/overview",
    },
    provider: {
        hint: "Professional context selected. Your verification status will be checked before granting access.",
        destination: "/provider/overview",
    },
};

export function LoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [role, setRole] = useState<PublicLoginRole>("customer");
    const pendingBooking = loadBookingIntent();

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
            if (
                user.role === "customer" &&
                pendingBooking &&
                isSafeCustomerReturnPath(pendingBooking.returnPath)
            ) {
                navigate(pendingBooking.returnPath, { replace: true });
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

    const ctx = roleContext[role];

    return (
        <PasswordPageLayout
            title=""
            description=""
            eyebrow="Authentication Portal"
            heading="Welcome back to NEXORA."
            subheading="Access your account with secure, password-based verification."
            securityLabel="Secure account access"
        >
            {/* Password saved confirmation */}
            {location.state?.passwordSaved && (
                <p
                    className="mb-5 rounded-xl border border-[#C6A56B]/40 bg-white p-3 text-sm text-[#576561]"
                    role="status"
                >
                    Your password has been saved. You can now sign in.
                </p>
            )}
            {pendingBooking && (
                <p
                    className="mb-5 rounded-xl border border-[#16866A]/30 bg-[#16866A]/8 p-3 text-sm font-medium text-[#101F30]"
                    role="status"
                >
                    Sign in as a Customer to continue booking{" "}
                    <strong>{pendingBooking.organizationName}</strong> (
                    {pendingBooking.serviceName}).
                </p>
            )}

            {/* Account type selector */}
            <div className="mb-5">
                <AccountTypeSelector value={role} onChange={setRole} />
            </div>

            {/* Role context info panel */}
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#C6A56B]/30 bg-[#FFFBF4] px-3.5 py-3 text-xs leading-relaxed text-[#7A5F2C]">
                <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="mt-px size-4 shrink-0 text-[#C6A56B]"
                >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{ctx.hint}</span>
            </div>

            <form className="space-y-5" onSubmit={signIn}>
                {/* Email field */}
                <div className="space-y-2">
                    <label
                        htmlFor="login-email"
                        className="block text-xs font-extrabold uppercase tracking-[0.14em] text-[#83918D]"
                    >
                        Registered Email Address
                    </label>
                    <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#83918D]">
                            <Mail size={16} aria-hidden />
                        </span>
                        <input
                            id="login-email"
                            name="email"
                            type="email"
                            autoComplete="username"
                            maxLength={254}
                            required
                            placeholder="name@domain.com"
                            className={`${credentialInputClass} pl-10`}
                        />
                    </div>
                </div>

                {/* Password field */}
                <PasswordField
                    label="Password"
                    name="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                />

                {/* Forgot password */}
                <div className="text-right">
                    <Link
                        to="/forgot-password"
                        className="text-sm font-bold text-[#9E7F46] underline underline-offset-4 hover:text-[#7A5F2C]"
                    >
                        Forgot Password
                    </Link>
                </div>

                {/* Error */}
                {error && (
                    <p role="alert" className="text-sm font-semibold text-[#A93636]">
                        {error}
                    </p>
                )}

                {/* Submit */}
                <AuthLoadingButton isLoading={busy} loadingLabel="Signing in…">
                    Sign In
                </AuthLoadingButton>
            </form>

            {/* Footer link */}
            <footer className="mt-8 border-t border-[#101F30]/10 pt-5 text-center text-sm text-[#576561]">
                New to NEXORA?{" "}
                <Link
                    to="/register"
                    className="font-extrabold text-[#101F30] underline decoration-[#C6A56B] underline-offset-4 hover:text-[#576561]"
                >
                    Create an account
                </Link>
            </footer>
        </PasswordPageLayout>
    );
}

export default LoginPage;
