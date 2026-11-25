import { zodResolver } from "@hookform/resolvers/zod";
import {
    ArrowRight,
    CircleAlert,
    Eye,
    EyeOff,
    LockKeyhole,
    Mail,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { BrandLogo } from "../../components/BrandLogo";
import {
    AccountTypeSelector,
    AuthLoadingButton,
    AuthStatusPanel,
} from "../../features/auth/loginComponents";
import {
    passwordLoginSchema,
    type AuthFailureCode,
    type PasswordLoginValues,
    type PublicLoginRole,
} from "../../features/auth/authSchemas";
import {
    AuthApiError,
    loginWithPassword,
} from "../../features/auth/authApi";
import { RegistrationLayout } from "../../layouts/RegistrationLayout";

function failureCode(error: AuthApiError): AuthFailureCode {
    if (error.code === "NETWORK_ERROR") return "network-error";
    if (error.code === "ACCOUNT_SUSPENDED") return "account-suspended";
    if (error.code === "PROVIDER_NOT_ACTIVE") return "provider-not-active";
    if (error.code === "TEMPORARY_PASSWORD_EXPIRED")
        return "temporary-password-expired";
    if (
        error.code === "AUTHENTICATION_FAILED" ||
        error.code === "INVALID_CREDENTIALS"
    ) {
        return "invalid-credentials";
    }
    if (error.code === "SESSION_EXPIRED") return "session-expired";
    if (error.status === 503) return "service-unavailable";
    return "invalid-credentials";
}

export function LoginPage() {
    const navigate = useNavigate();
    const [role, setRole] = useState<PublicLoginRole>("customer");
    const [showPassword, setShowPassword] = useState(false);
    const [authStatus, setAuthStatus] = useState<AuthFailureCode>("idle");
    const [notice, setNotice] = useState(
        "Customer sign-in selected. Sign in with your registered email and password."
    );

    const loginForm = useForm<PasswordLoginValues>({
        resolver: zodResolver(passwordLoginSchema),
        mode: "onTouched",
        defaultValues: { email: "", password: "" },
    });

    useEffect(() => {
        const previousTitle = document.title;
        document.title = "Sign in | NEXORA";
        return () => {
            document.title = previousTitle;
        };
    }, []);

    const handleLogin = async (values: PasswordLoginValues) => {
        setAuthStatus("idle");
        try {
            const result = await loginWithPassword({
                email: values.email,
                password: values.password,
                role,
            });
            const user = result.user;
            if (!user) {
                throw new AuthApiError(
                    "AUTHENTICATION_FAILED",
                    "Sign-in could not be completed.",
                    401
                );
            }

            if (user.mustChangePassword) {
                navigate("/change-password", {
                    replace: true,
                    state: { forced: true },
                });
                return;
            }

            if (user.role === "provider") {
                navigate(
                    user.status === "pending"
                        ? "/provider/pending"
                        : "/provider/overview",
                    { replace: true }
                );
            } else if (user.role === "customer") {
                navigate("/customer/dashboard", { replace: true });
            } else {
                setAuthStatus("account-unavailable");
            }
        } catch (caught) {
            setAuthStatus(
                caught instanceof AuthApiError
                    ? failureCode(caught)
                    : "network-error"
            );
        }
    };

    return (
        <RegistrationLayout
            brandHeading="Every Connection"
            brandAccent="Begins with Trust."
            brandDescription="Discover local expertise, manage your services, and stay connected with the professionals who make everyday life easier."
        >
            <div className="mx-auto w-full max-w-[30rem]">
                <div className="hidden lg:block">
                    <BrandLogo href="/" />
                </div>
                <header className="mt-2 lg:mt-6">
                    <p className="flex items-center gap-2.5 text-[0.6875rem] font-bold uppercase tracking-[0.22em] text-[#9E7F46] before:h-px before:w-6 before:bg-[#C6A56B]">
                        Authentication Portal
                    </p>
                    <h1 className="mt-3 font-['Cormorant_Garamond',Georgia,serif] text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold leading-[1.1] tracking-[-0.025em] text-[#101F30]">
                        Welcome back to NEXORA.
                    </h1>
                    <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#576561]">
                        Sign in to your account with your registered email and
                        password.
                    </p>
                </header>

                <div className="mt-6">
                    <AccountTypeSelector
                        value={role}
                        onChange={(nextRole) => {
                            setRole(nextRole);
                            setNotice(
                                `${nextRole === "customer" ? "Customer" : "Professional"} context selected. Sign in with your registered credentials.`
                            );
                        }}
                    />
                </div>

                <div
                    className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#C6A56B]/25 bg-white/70 p-3 sm:p-3.5 text-xs sm:text-sm leading-relaxed text-[#66522E] shadow-2xs backdrop-blur-xs"
                    role="status"
                    aria-live="polite"
                >
                    <CircleAlert
                        className="mt-0.5 shrink-0 text-[#9E7F46]"
                        aria-hidden="true"
                        size={17}
                    />
                    <span>{notice}</span>
                </div>

                <form
                    className="registration-step-enter mt-6 space-y-4"
                    noValidate
                    onSubmit={loginForm.handleSubmit(handleLogin)}
                >
                    <div>
                        <label
                            className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#576561]"
                            htmlFor="login-email"
                        >
                            Registered Email Address
                        </label>
                        <div className="relative">
                            <Mail
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#83918D]"
                                size={18}
                                aria-hidden="true"
                            />
                            <input
                                {...loginForm.register("email")}
                                className="min-h-[3.25rem] w-full rounded-xl border border-[#101F30]/15 bg-white pl-11 pr-4 text-sm sm:text-base text-[#101F30] placeholder:text-[#83918D]/70 outline-none transition-all duration-200 hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 aria-[invalid=true]:border-[#C94A4A]"
                                id="login-email"
                                type="email"
                                autoComplete="email"
                                placeholder="name@domain.com"
                                aria-invalid={Boolean(
                                    loginForm.formState.errors.email
                                )}
                            />
                        </div>
                        {loginForm.formState.errors.email?.message ? (
                            <p
                                className="mt-2 text-xs sm:text-sm font-semibold text-[#A93636]"
                                role="alert"
                            >
                                {loginForm.formState.errors.email.message}
                            </p>
                        ) : null}
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label
                                className="block text-xs font-bold uppercase tracking-[0.14em] text-[#576561]"
                                htmlFor="login-password"
                            >
                                Password
                            </label>
                            <Link
                                to="/forgot-password"
                                className="text-xs font-bold text-[#9E7F46] hover:text-[#7A6133] hover:underline transition-colors"
                            >
                                Forgot Password?
                            </Link>
                        </div>
                        <div className="relative">
                            <LockKeyhole
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#83918D]"
                                size={18}
                                aria-hidden="true"
                            />
                            <input
                                {...loginForm.register("password")}
                                className="min-h-[3.25rem] w-full rounded-xl border border-[#101F30]/15 bg-white pl-11 pr-11 text-sm sm:text-base text-[#101F30] placeholder:text-[#83918D]/70 outline-none transition-all duration-200 hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 aria-[invalid=true]:border-[#C94A4A]"
                                id="login-password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="current-password"
                                placeholder="Enter your password"
                                aria-invalid={Boolean(
                                    loginForm.formState.errors.password
                                )}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#83918D] hover:text-[#101F30] transition-colors p-1"
                                aria-label={
                                    showPassword
                                        ? "Hide password"
                                        : "Show password"
                                }
                            >
                                {showPassword ? (
                                    <EyeOff size={18} />
                                ) : (
                                    <Eye size={18} />
                                )}
                            </button>
                        </div>
                        {loginForm.formState.errors.password?.message ? (
                            <p
                                className="mt-2 text-xs sm:text-sm font-semibold text-[#A93636]"
                                role="alert"
                            >
                                {loginForm.formState.errors.password.message}
                            </p>
                        ) : null}
                    </div>

                    <AuthStatusPanel status={authStatus} />

                    <div className="pt-2">
                        <AuthLoadingButton
                            isLoading={loginForm.formState.isSubmitting}
                            loadingLabel="Signing in…"
                            icon={<ArrowRight size={17} />}
                        >
                            Sign In
                        </AuthLoadingButton>
                    </div>

                    <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs leading-5 text-[#83918D]">
                        <LockKeyhole size={13} className="text-[#9E7F46]" />
                        Protected by bank-grade encrypted session tokens.
                    </p>
                </form>

                <footer className="mt-9 border-t border-[#101F30]/10 pt-6 text-center">
                    <p className="text-sm text-[#697B76]">
                        New to NEXORA?{" "}
                        <Link
                            className="font-extrabold text-[#101F30] underline decoration-[#C6A56B] decoration-2 underline-offset-4"
                            to="/register"
                        >
                            Create an account
                        </Link>
                    </p>
                </footer>
            </div>
        </RegistrationLayout>
    );
}
