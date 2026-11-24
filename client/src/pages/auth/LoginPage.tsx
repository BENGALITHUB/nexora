import { zodResolver } from "@hookform/resolvers/zod";
import {
    ArrowRight,
    CircleAlert,
    LockKeyhole,
    Mail,
    Pencil,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { BrandLogo } from "../../components/BrandLogo";
import {
    AccountTypeSelector,
    AuthLoadingButton,
    AuthStatusPanel,
    OtpAvailabilityPanel,
    OtpInput,
} from "../../features/auth/loginComponents";
import {
    emailLoginSchema,
    maskEmail,
    otpVerificationSchema,
    type AuthFailureCode,
    type EmailLoginValues,
    type OtpVerificationValues,
    type PublicLoginRole,
} from "../../features/auth/authSchemas";
import {
    AuthApiError,
    resendEmailOtp,
    sendEmailOtp,
    verifyEmailOtp,
} from "../../features/auth/authApi";
import { RegistrationLayout } from "../../layouts/RegistrationLayout";

type LoginStage = "email" | "otp";

function failureCode(error: AuthApiError): AuthFailureCode {
    if (error.code === "NETWORK_ERROR") return "network-error";
    if (error.code === "OTP_EXPIRED") return "expired-otp";
    if (error.code === "OTP_ATTEMPTS_EXCEEDED") return "too-many-attempts";
    if (error.code === "OTP_RESEND_LIMIT") return "resend-limit";
    if (error.code === "ACCOUNT_SUSPENDED") return "account-suspended";
    if (error.code === "ACCOUNT_PENDING_APPROVAL") return "account-pending-approval";
    if (error.code === "ACCOUNT_UNDER_REVIEW") return "account-under-review";
    if (error.code === "ACCOUNT_REJECTED") return "account-rejected";
    if (error.code === "AUTHENTICATION_FAILED") return "account-unavailable";
    if (error.code === "SESSION_EXPIRED") return "session-expired";
    if (error.status === 503) return "service-unavailable";
    return "invalid-otp";
}

export function LoginPage() {
    const navigate = useNavigate();
    const [role, setRole] = useState<PublicLoginRole>("customer");
    const [stage, setStage] = useState<LoginStage>("email");
    const [pendingEmail, setPendingEmail] = useState("");
    const [challengeId, setChallengeId] = useState("");
    const [cooldown, setCooldown] = useState(0);
    const [expiresIn, setExpiresIn] = useState(0);
    const [isResending, setIsResending] = useState(false);
    const [authStatus, setAuthStatus] = useState<AuthFailureCode>("idle");
    const [notice, setNotice] = useState(
        "Customer sign-in selected. Access permissions always come from the verified backend session."
    );

    const emailForm = useForm<EmailLoginValues>({
        resolver: zodResolver(emailLoginSchema),
        mode: "onTouched",
        defaultValues: { email: "" },
    });
    const otpForm = useForm<OtpVerificationValues>({
        resolver: zodResolver(otpVerificationSchema),
        mode: "onTouched",
        defaultValues: { otp: "" },
    });

    useEffect(() => {
        const previousTitle = document.title;
        document.title = "Sign in | NEXORA";
        return () => {
            document.title = previousTitle;
        };
    }, []);

    useEffect(() => {
        if (stage !== "otp" || (cooldown <= 0 && expiresIn <= 0)) return;
        const timer = window.setInterval(() => {
            setCooldown((value) => Math.max(0, value - 1));
            setExpiresIn((value) => Math.max(0, value - 1));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [stage, cooldown, expiresIn]);

    useEffect(() => {
        if (stage === "otp" && expiresIn === 0 && challengeId) {
            setAuthStatus("expired-otp");
        }
    }, [expiresIn, stage, challengeId]);

    const requestVerification = async ({ email }: EmailLoginValues) => {
        setAuthStatus("idle");
        try {
            const challenge = await sendEmailOtp(email, "login");
            setPendingEmail(email);
            setChallengeId(challenge.challengeId);
            setCooldown(challenge.resendAvailableInSeconds);
            setExpiresIn(challenge.expiresInSeconds);
            setStage("otp");
            setNotice(
                "A six-digit code was sent. The backend will determine your role and account eligibility."
            );
        } catch (caught) {
            setAuthStatus(
                caught instanceof AuthApiError
                    ? failureCode(caught)
                    : "network-error"
            );
        }
    };

    const verify = async ({ otp }: OtpVerificationValues) => {
        setAuthStatus("idle");
        try {
            const result = await verifyEmailOtp(
                pendingEmail,
                challengeId,
                otp,
                "login"
            );
            const user = result.user;
            if (!user) {
                throw new AuthApiError(
                    "AUTHENTICATION_FAILED",
                    "Sign-in could not be completed.",
                    401
                );
            }
            if (user.role === "provider") {
                navigate(
                    user.status === "pending"
                        ? "/provider/pending"
                        : "/provider/dashboard",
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

    const resend = async () => {
        setIsResending(true);
        setAuthStatus("idle");
        try {
            const challenge = await resendEmailOtp(
                pendingEmail,
                challengeId,
                "login"
            );
            setChallengeId(challenge.challengeId);
            setCooldown(challenge.resendAvailableInSeconds);
            setExpiresIn(challenge.expiresInSeconds);
            otpForm.reset();
        } catch (caught) {
            setAuthStatus(
                caught instanceof AuthApiError
                    ? failureCode(caught)
                    : "network-error"
            );
        } finally {
            setIsResending(false);
        }
    };

    const changeEmail = () => {
        setStage("email");
        setChallengeId("");
        setAuthStatus("idle");
        otpForm.reset();
        requestAnimationFrame(() => emailForm.setFocus("email"));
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
                        Access your account with secure, passwordless Email OTP verification.
                    </p>
                </header>

                <div className="mt-6">
                    <AccountTypeSelector
                        value={role}
                        onChange={(nextRole) => {
                            setRole(nextRole);
                            setNotice(
                                `${nextRole === "customer" ? "Customer" : "Professional"} context selected. Your verified backend role remains authoritative.`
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

                {stage === "email" ? (
                    <form
                        className="registration-step-enter mt-6"
                        noValidate
                        onSubmit={emailForm.handleSubmit(requestVerification)}
                    >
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
                                {...emailForm.register("email")}
                                className="min-h-[3.25rem] w-full rounded-xl border border-[#101F30]/15 bg-white pl-11 pr-4 text-sm sm:text-base text-[#101F30] placeholder:text-[#83918D]/70 outline-none transition-all duration-200 hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 aria-[invalid=true]:border-[#C94A4A]"
                                id="login-email"
                                type="email"
                                autoComplete="email"
                                placeholder="name@domain.com"
                                aria-invalid={Boolean(
                                    emailForm.formState.errors.email
                                )}
                            />
                        </div>
                        {emailForm.formState.errors.email?.message ? (
                            <p
                                className="mt-2 text-xs sm:text-sm font-semibold text-[#A93636]"
                                role="alert"
                            >
                                {emailForm.formState.errors.email.message}
                            </p>
                        ) : null}
                        <AuthStatusPanel status={authStatus} />
                        <div className="mt-6">
                            <AuthLoadingButton
                                isLoading={emailForm.formState.isSubmitting}
                                loadingLabel="Sending secure code…"
                                icon={<ArrowRight size={17} />}
                            >
                                Send Verification Code
                            </AuthLoadingButton>
                        </div>
                        <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs leading-5 text-[#83918D]">
                            <LockKeyhole size={13} className="text-[#9E7F46]" />
                            Protected by bank-grade encrypted session tokens.
                        </p>
                    </form>
                ) : (
                    <form
                        className="registration-step-enter mt-6"
                        noValidate
                        onSubmit={otpForm.handleSubmit(verify)}
                    >
                        <div className="flex items-start justify-between gap-4 border-b border-[#101F30]/8 pb-4">
                            <div>
                                <h2 className="font-['Cormorant_Garamond',Georgia,serif] text-2xl sm:text-3xl font-semibold text-[#101F30]">
                                    Verify your email
                                </h2>
                                <p className="mt-1 text-xs sm:text-sm text-[#697B76]">
                                    Security code sent to{" "}
                                    <strong className="text-[#101F30]">
                                        {maskEmail(pendingEmail)}
                                    </strong>
                                </p>
                            </div>
                            <button
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#101F30]/15 bg-white px-3 py-1 text-xs font-bold text-[#576561] shadow-2xs transition hover:border-[#C6A56B] hover:text-[#101F30]"
                                type="button"
                                onClick={changeEmail}
                            >
                                <Pencil size={12} />
                                <span>Change email</span>
                            </button>
                        </div>
                        <div className="mt-6">
                            <label className="block text-xs font-bold uppercase tracking-[0.14em] text-[#576561] mb-2 text-center">
                                Enter Six-Digit Code
                            </label>
                            <Controller
                                name="otp"
                                control={otpForm.control}
                                render={({ field, fieldState }) => (
                                    <OtpInput
                                        value={field.value}
                                        onChange={field.onChange}
                                        error={fieldState.error?.message}
                                        disabled={
                                            otpForm.formState.isSubmitting
                                        }
                                    />
                                )}
                            />
                        </div>
                        <OtpAvailabilityPanel
                            secondsRemaining={cooldown}
                            onResend={resend}
                            isResending={isResending}
                        />
                        <p className="mt-3 text-center text-xs text-[#83918D]">
                            Code expires in {Math.floor(expiresIn / 60)}:
                            {String(expiresIn % 60).padStart(2, "0")}.
                        </p>
                        <AuthStatusPanel status={authStatus} />
                        <div className="mt-6">
                            <AuthLoadingButton
                                isLoading={otpForm.formState.isSubmitting}
                                loadingLabel="Verifying code…"
                                icon={<LockKeyhole size={17} />}
                            >
                                Verify &amp; Sign In
                            </AuthLoadingButton>
                        </div>
                    </form>
                )}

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
