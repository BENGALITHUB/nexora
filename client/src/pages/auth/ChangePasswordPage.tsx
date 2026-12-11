import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
    AuthApiError,
    changeAccountPassword,
    getCurrentUser,
    logout,
    type PublicUser,
} from "../../features/auth/authApi";
import { AuthLoadingButton } from "../../features/auth/loginComponents";
import {
    isSafeCustomerReturnPath,
    loadBookingIntent,
} from "../../features/customer/bookingIntent";
import {
    PasswordField,
    validateNewPassword,
} from "../../features/auth/PasswordField";
import { PasswordPageLayout } from "./PasswordPageLayout";

export function ChangePasswordPage() {
    const navigate = useNavigate();
    const [user, setUser] = useState<PublicUser | null | undefined>(undefined);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        getCurrentUser()
            .then(({ user: current }) => {
                if (active) setUser(current);
            })
            .catch((caught: unknown) => {
                if (!active) return;
                if (
                    caught instanceof AuthApiError &&
                    [401, 403].includes(caught.status)
                ) {
                    setUser(null);
                } else {
                    setUser(null);
                }
            });
        return () => {
            active = false;
        };
    }, []);

    if (user === undefined) {
        return (
            <p
                role="status"
                className="grid min-h-screen place-content-center bg-[#F8F6F1] text-[#101F30]"
            >
                Checking your NEXORA session…
            </p>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (user.role === "admin") {
        return <Navigate to="/admin/overview" replace />;
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!user) return;
        const fields = new FormData(event.currentTarget);
        const currentPassword = String(fields.get("currentPassword"));
        const password = String(fields.get("password"));
        const confirmPassword = String(fields.get("confirmPassword"));

        const validation = validateNewPassword(password, confirmPassword);
        setError(validation);
        if (validation) return;

        setBusy(true);
        try {
            const { user: updatedUser } = await changeAccountPassword(
                currentPassword,
                password
            );
            const targetRole = updatedUser?.role || user.role;
            const pendingBooking = loadBookingIntent();
            if (
                targetRole === "customer" &&
                pendingBooking &&
                isSafeCustomerReturnPath(pendingBooking.returnPath)
            ) {
                navigate(pendingBooking.returnPath, { replace: true });
                return;
            }
            navigate(
                targetRole === "provider"
                    ? "/provider/overview"
                    : "/customer/overview",
                { replace: true }
            );
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : "The password could not be updated."
            );
        } finally {
            setBusy(false);
        }
    }

    async function handleSignOut() {
        try {
            await logout();
        } catch {
            // Best-effort sign-out
        }
        navigate("/login", { replace: true });
    }

    return (
        <PasswordPageLayout
            title={
                user.mustChangePassword
                    ? "Change your temporary password"
                    : "Update your password"
            }
            description={
                user.mustChangePassword
                    ? "For your security, you must replace your temporary password before accessing your NEXORA dashboard."
                    : "Choose a unique password with at least 15 characters."
            }
        >
            {user.mustChangePassword && (
                <div
                    role="status"
                    className="mt-5 rounded-xl border border-[#C6A56B]/50 bg-white p-3.5 text-sm text-[#101F30]"
                >
                    Signed in as <strong>{user.email}</strong>. Please set a
                    permanent password to activate your dashboard session.
                </div>
            )}

            <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
                <PasswordField
                    label={
                        user.mustChangePassword
                            ? "Temporary Password"
                            : "Current Password"
                    }
                    name="currentPassword"
                    autoComplete="current-password"
                />
                <PasswordField
                    label="New Password"
                    name="password"
                    autoComplete="new-password"
                />
                <PasswordField
                    label="Confirm New Password"
                    name="confirmPassword"
                    autoComplete="new-password"
                />
                {error && (
                    <p role="alert" className="text-sm text-[#A93636]">
                        {error}
                    </p>
                )}
                <AuthLoadingButton
                    isLoading={busy}
                    loadingLabel="Updating password…"
                >
                    Save Password &amp; Continue
                </AuthLoadingButton>
            </form>

            <footer className="mt-6 border-t border-[#101F30]/10 pt-4 text-center text-sm text-[#576561]">
                <button
                    type="button"
                    onClick={handleSignOut}
                    className="font-bold text-[#765B2E] underline underline-offset-4"
                >
                    Sign out and return to login
                </button>
            </footer>
        </PasswordPageLayout>
    );
}

export default ChangePasswordPage;
