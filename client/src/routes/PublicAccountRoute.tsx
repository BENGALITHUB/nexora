import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import {
    AuthApiError,
    getCurrentUser,
    type PublicUser,
} from "../features/auth/authApi";

export function PublicAccountRoute({
    role,
    children,
}: {
    role: "customer" | "provider";
    children: ReactNode;
}) {
    const [user, setUser] = useState<PublicUser | null>();
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        getCurrentUser()
            .then(({ user: verified }) => {
                if (active) setUser(verified);
            })
            .catch((caught: unknown) => {
                if (!active) return;
                if (
                    caught instanceof AuthApiError &&
                    [401, 403].includes(caught.status)
                )
                    setUser(null);
                else setError(true);
            });
        return () => {
            active = false;
        };
    }, [attempt]);

    if (error) {
        return (
            <div className="grid min-h-screen place-content-center gap-4 bg-[#F8F6F1] p-6 text-center text-[#101F30]">
                <p role="alert">We couldn’t verify your NEXORA session.</p>
                <button
                    type="button"
                    className="font-bold underline"
                    onClick={() => {
                        setError(false);
                        setAttempt(attempt + 1);
                    }}
                >
                    Try again
                </button>
            </div>
        );
    }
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
    if (!user) return <Navigate to="/login" replace />;
    if (user.mustChangePassword)
        return <Navigate to="/change-password" replace />;
    if (user.role !== role)
        return (
            <Navigate
                to={
                    user.role === "admin"
                        ? "/admin/overview"
                        : `/${user.role}/overview`
                }
                replace
            />
        );
    return <>{children}</>;
}
