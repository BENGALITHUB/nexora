import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
    ShieldCheck,
    Lock,
    Eye,
    EyeOff,
    ArrowLeft,
    Mail,
    KeyRound,
    RotateCcw,
    Clock,
    AlertCircle,
    LoaderCircle,
    ShieldAlert,
} from "lucide-react";
import {
    adminLogin,
    adminVerifyOtp,
    adminResendOtp,
    AdminAuthApiError,
    type AdminMfaChallengeResponse,
} from "../../features/admin/adminAuthApi";
import { OtpInput } from "../../features/auth/loginComponents";

const credentialsSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Enter a valid administrative email address")
        .max(254)
        .transform((val) => val.toLowerCase()),
    password: z.string().min(1, "Password is required"),
});

type CredentialsFormValues = z.infer<typeof credentialsSchema>;

export function AdminLoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const fromPath = (location.state as { from?: { pathname: string } })?.from?.pathname || "/admin";

    const [step, setStep] = useState<"credentials" | "mfa">("credentials");
    const [showPassword, setShowPassword] = useState(false);
    const [challenge, setChallenge] = useState<AdminMfaChallengeResponse | null>(null);
    const [otpValue, setOtpValue] = useState("");
    const [otpError, setOtpError] = useState<string | null>(null);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [generalError, setGeneralError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        getValues,
        formState: { errors },
    } = useForm<CredentialsFormValues>({
        resolver: zodResolver(credentialsSchema),
        defaultValues: {
            email: "bengalithub@gmail.com",
            password: "",
        },
    });

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setInterval(() => {
            setResendCooldown((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    const handleCredentialsSubmit = async (data: CredentialsFormValues) => {
        setIsSubmitting(true);
        setGeneralError(null);
        try {
            const result = await adminLogin(data.email, data.password);
            setChallenge(result);
            setResendCooldown(result.resendAvailableInSeconds || 60);
            setOtpValue("");
            setOtpError(null);
            setStep("mfa");
        } catch (error) {
            if (error instanceof AdminAuthApiError) {
                setGeneralError(error.message);
            } else {
                setGeneralError("An unexpected error occurred during administrative login.");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!challenge) return;
        if (!/^\d{6}$/.test(otpValue)) {
            setOtpError("Please enter the complete six-digit security code.");
            return;
        }

        setIsSubmitting(true);
        setOtpError(null);
        setGeneralError(null);

        try {
            await adminVerifyOtp(challenge.email, challenge.challengeId, otpValue);
            navigate(fromPath, { replace: true });
        } catch (error) {
            if (error instanceof AdminAuthApiError) {
                setOtpError(error.message);
            } else {
                setOtpError("Authentication failed. Check your security code and try again.");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResendOtp = async () => {
        if (!challenge || resendCooldown > 0 || isSubmitting) return;
        setIsSubmitting(true);
        setOtpError(null);
        setGeneralError(null);

        try {
            const updated = await adminResendOtp(challenge.email, challenge.challengeId);
            setChallenge(updated);
            setResendCooldown(updated.resendAvailableInSeconds || 60);
        } catch (error) {
            if (error instanceof AdminAuthApiError) {
                setOtpError(error.message);
            } else {
                setOtpError("Unable to resend code. Please try again shortly.");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleBackToCredentials = () => {
        setStep("credentials");
        setOtpValue("");
        setOtpError(null);
        setGeneralError(null);
    };

    return (
        <div className="min-h-screen bg-[#0A1420] text-[#F8F6F1] flex flex-col justify-between selection:bg-[#C6A56B] selection:text-[#101F30]">
            {/* Top Bar with Home Link */}
            <header className="px-6 py-5 border-b border-[#1E344F]/50 flex items-center justify-between">
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#B3C1BD] hover:text-[#C6A56B] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                >
                    <ArrowLeft size={16} />
                    <span>Back to NEXORA Home</span>
                </Link>
                <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-mono uppercase tracking-wider text-[#83918D]">
                        Admin Gateway Secure
                    </span>
                </div>
            </header>

            {/* Central Terminal Container */}
            <main className="flex-1 flex items-center justify-center p-4 sm:p-6 md:p-8">
                <div className="w-full max-w-md bg-[#101F30] border border-[#1E344F] rounded-2xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
                    {/* Security Badge & Branding */}
                    <div className="flex flex-col items-center text-center mb-8">
                        <div className="size-14 rounded-2xl bg-gradient-to-tr from-[#1E344F] to-[#2B496E] border border-[#C6A56B]/40 flex items-center justify-center text-[#C6A56B] shadow-[0_8px_20px_rgba(198,165,107,0.2)] mb-4">
                            <ShieldCheck size={30} />
                        </div>
                        <h1 className="font-['Cormorant_Garamond',Georgia,serif] text-3xl font-bold tracking-wide text-[#F8F6F1]">
                            NEXORA Admin
                        </h1>
                        <p className="text-xs uppercase tracking-[0.2em] font-semibold text-[#C6A56B] mt-1">
                            Restricted Administrative Terminal
                        </p>
                        <p className="text-xs text-[#83918D] mt-2">
                            Authorized personnel only. All access attempts are cryptographically verified and audited.
                        </p>
                    </div>

                    {/* General Error Banner */}
                    {generalError && (
                        <div
                            role="alert"
                            className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-sm flex items-start gap-3"
                        >
                            <AlertCircle className="size-5 text-red-400 shrink-0 mt-0.5" />
                            <div>
                                <strong className="font-semibold block text-red-300">Authentication Failed</strong>
                                <span>{generalError}</span>
                            </div>
                        </div>
                    )}

                    {step === "credentials" ? (
                        /* STEP 1: Email and Password Entry */
                        <form onSubmit={handleSubmit(handleCredentialsSubmit)} className="space-y-5">
                            <div>
                                <label
                                    htmlFor="admin-email"
                                    className="block text-xs font-bold uppercase tracking-wider text-[#B3C1BD] mb-1.5"
                                >
                                    Admin Email
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#83918D]">
                                        <Mail size={18} />
                                    </div>
                                    <input
                                        id="admin-email"
                                        type="email"
                                        autoComplete="email"
                                        {...register("email")}
                                        className="w-full pl-10 pr-4 py-3 bg-[#0A1420] border border-[#1E344F] rounded-xl text-sm text-[#F8F6F1] placeholder-[#576561] focus:outline-none focus:border-[#C6A56B] focus:ring-1 focus:ring-[#C6A56B] transition-colors"
                                        placeholder="admin@nexora.com"
                                    />
                                </div>
                                {errors.email && (
                                    <p className="text-xs font-medium text-red-400 mt-1.5">
                                        {errors.email.message}
                                    </p>
                                )}
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label
                                        htmlFor="admin-password"
                                        className="block text-xs font-bold uppercase tracking-wider text-[#B3C1BD]"
                                    >
                                        Password
                                    </label>
                                </div>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#83918D]">
                                        <Lock size={18} />
                                    </div>
                                    <input
                                        id="admin-password"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="current-password"
                                        {...register("password")}
                                        className="w-full pl-10 pr-11 py-3 bg-[#0A1420] border border-[#1E344F] rounded-xl text-sm text-[#F8F6F1] placeholder-[#576561] focus:outline-none focus:border-[#C6A56B] focus:ring-1 focus:ring-[#C6A56B] transition-colors"
                                        placeholder="Enter administrator password"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#83918D] hover:text-[#C6A56B] transition-colors"
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                    >
                                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="text-xs font-medium text-red-400 mt-1.5">
                                        {errors.password.message}
                                    </p>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full mt-2 py-3.5 px-4 rounded-xl bg-[#C6A56B] text-[#101F30] font-bold text-sm tracking-wide shadow-[0_4px_16px_rgba(198,165,107,0.25)] hover:bg-[#D5B984] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? (
                                    <>
                                        <LoaderCircle className="size-4 animate-spin" />
                                        <span>Verifying Credentials…</span>
                                    </>
                                ) : (
                                    <>
                                        <KeyRound size={17} />
                                        <span>Sign In to Terminal</span>
                                    </>
                                )}
                            </button>
                        </form>
                    ) : (
                        /* STEP 2: Email OTP MFA Challenge */
                        <form onSubmit={handleVerifyOtp} className="space-y-5">
                            <div className="p-3.5 rounded-xl bg-[#0A1420] border border-[#1E344F] text-xs text-[#B3C1BD] flex items-start gap-2.5">
                                <ShieldAlert className="size-4 text-[#C6A56B] shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-semibold text-[#F8F6F1] block mb-0.5">
                                        Two-Factor Security Challenge
                                    </span>
                                    <span>
                                        A six-digit verification code was sent to{" "}
                                        <strong className="text-[#C6A56B]">
                                            {challenge?.email || getValues("email")}
                                        </strong>
                                        . Enter it below to complete sign-in.
                                    </span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-[#B3C1BD] mb-2 text-center">
                                    Six-Digit MFA Code
                                </label>
                                <OtpInput
                                    value={otpValue}
                                    onChange={(val) => {
                                        setOtpValue(val);
                                        if (otpError) setOtpError(null);
                                    }}
                                    error={otpError || undefined}
                                    disabled={isSubmitting}
                                />
                            </div>

                            {/* Resend Cooldown & Action */}
                            <div className="flex items-center justify-between text-xs text-[#83918D] pt-1">
                                <div className="flex items-center gap-1.5">
                                    <Clock size={14} />
                                    <span>
                                        {resendCooldown > 0
                                            ? `Resend in ${Math.floor(resendCooldown / 60)}:${(resendCooldown % 60)
                                                  .toString()
                                                  .padStart(2, "0")}`
                                            : "Code expired or eligible"}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleResendOtp}
                                    disabled={resendCooldown > 0 || isSubmitting}
                                    className="inline-flex items-center gap-1 text-[#C6A56B] font-semibold hover:underline disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed transition-colors"
                                >
                                    <RotateCcw size={13} />
                                    <span>Resend Code</span>
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting || otpValue.length !== 6}
                                className="w-full mt-2 py-3.5 px-4 rounded-xl bg-[#C6A56B] text-[#101F30] font-bold text-sm tracking-wide shadow-[0_4px_16px_rgba(198,165,107,0.25)] hover:bg-[#D5B984] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? (
                                    <>
                                        <LoaderCircle className="size-4 animate-spin" />
                                        <span>Authorizing Administrative Session…</span>
                                    </>
                                ) : (
                                    <>
                                        <ShieldCheck size={18} />
                                        <span>Verify &amp; Establish Session</span>
                                    </>
                                )}
                            </button>

                            <div className="text-center pt-2">
                                <button
                                    type="button"
                                    onClick={handleBackToCredentials}
                                    className="text-xs text-[#83918D] hover:text-[#F8F6F1] transition-colors underline"
                                >
                                    Use a different administrator account
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </main>

            {/* Terminal Security Notice Footer */}
            <footer className="px-6 py-4 border-t border-[#1E344F]/40 text-center text-xs text-[#576561]">
                NEXORA Services &amp; Manpower Administrative Platform · Version 1.0 Production
            </footer>
        </div>
    );
}
export default AdminLoginPage;
