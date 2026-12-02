import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BrandLogo } from "../../components/BrandLogo";
import {
    AuthApiError,
    getCurrentUser,
    logout,
    type PublicUser,
} from "../../features/auth/authApi";

export function AccountDestinationPage() {
    const navigate = useNavigate();
    const [user, setUser] = useState<PublicUser | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        getCurrentUser()
            .then(({ user: currentUser }) => {
                if (active) setUser(currentUser);
            })
            .catch((caught) => {
                if (!active) return;
                if (caught instanceof AuthApiError && caught.status === 401) {
                    navigate("/login", { replace: true });
                } else {
                    setError("Your account session could not be loaded.");
                }
            });
        return () => {
            active = false;
        };
    }, [navigate]);

    const signOut = async () => {
        try {
            await logout();
        } finally {
            navigate("/login", { replace: true });
        }
    };

    return (
        <main className="min-h-screen bg-[#F8F6F1] px-5 py-8 text-[#101F30]">
            <div className="mx-auto max-w-4xl">
                <BrandLogo href="/" />
                <section className="mt-16 rounded-[2rem] border border-[#C6A56B]/30 bg-white p-8 shadow-[0_24px_70px_rgba(16,31,48,0.08)] sm:p-12">
                    {error ? (
                        <p role="alert" className="text-[#A93636]">
                            {error}
                        </p>
                    ) : !user ? (
                        <p role="status" className="text-[#697B76]">
                            Loading your secure session…
                        </p>
                    ) : (
                        <>
                            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#9E7F46]">
                                {user.role === "provider"
                                    ? "Professional account"
                                    : "Customer account"}
                            </p>
                            <h1 className="mt-3 font-['Cormorant_Garamond',Georgia,serif] text-5xl font-semibold">
                                Welcome, {user.fullName}.
                            </h1>
                            <p className="mt-5 max-w-2xl leading-7 text-[#697B76]">
                                {user.role === "provider" &&
                                user.status === "pending"
                                    ? "Your email is verified and your provider application is pending administrative review. KYC approval has not been granted yet."
                                    : "Your verified NEXORA session is active. This destination is ready for the application dashboard modules."}
                            </p>
                            <div className="mt-7 rounded-xl bg-[#F2EFE9] p-4 text-sm">
                                Email verified:{" "}
                                {user.emailVerified ? "Yes" : "No"}
                                <br />
                                Mobile verified:{" "}
                                {user.phoneVerified ? "Yes" : "No"}
                            </div>
                            <button
                                type="button"
                                onClick={signOut}
                                className="mt-8 min-h-12 rounded-full bg-[#101F30] px-7 text-sm font-extrabold text-white"
                            >
                                Sign out securely
                            </button>
                        </>
                    )}
                </section>
            </div>
        </main>
    );
}
