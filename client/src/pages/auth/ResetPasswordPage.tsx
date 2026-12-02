import { zodResolver } from "@hookform/resolvers/zod";
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Eye,
    EyeOff,
    LockKeyhole,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { BrandLogo } from "../../components/BrandLogo";
import { AuthLoadingButton } from "../../features/auth/loginComponents";
import {
    resetPasswordSchema,
    type ResetPasswordValues,
} from "../../features/auth/authSchemas";
import { AuthApiError, resetPassword } from "../../features/auth/authApi";
import { RegistrationLayout } from "../../layouts/RegistrationLayout";

export function ResetPasswordPage() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token") || "";
    const email = searchParams.get("email") || "";

    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    const form = useForm<ResetPasswordValues>({
        resolver: zodResolver(resetPasswordSchema),
        mode: "onTouched",
        defaultValues: { newPassword: "", confirmPassword: "" },
    });

    useEffect(() => {
        const previousTitle = document.title;
        document.title = "Reset Password | NEXORA";
        return () => {
            document.title = previousTitle;
        };
    }, []);

    const onSubmit = async (values: ResetPasswordValues) => {
        setErrorMessage("");
        try {
            await resetPassword({
                token,
                email,
                newPassword: values.newPassword,
            });
            setSubmitted(true);
        } catch (caught) {
            if (caught instanceof AuthApiError) {
                setErrorMessage(caught.message);
            } else {
                setErrorMessage(
                    "Unable to reset password. The link may have expired or is invalid."
                );
            }
        }
    };

    const isLinkInvalid = !token || !email;

    return (
        <RegistrationLayout
            brandHeading="Account Security"
            brandAccent="Set New Password."
            brandDescription="Choose a strong, secure password for your NEXORA account to safeguard your customer and provider services."
        >
            <div className="mx-auto w-full max-w-[30rem]">
                <div className="hidden lg:block">
                    <BrandLogo href="/" />
                </div>
                <header className="mt-2 lg:mt-6">
                    <p className="flex items-center gap-2.5 text-[0.6875rem] font-bold uppercase tracking-[0.22em] text-[#9E7F46] before:h-px before:w-6 before:bg-[#C6A56B]">
                        Password Recovery
                    </p>
                    <h1 className="mt-3 font-['Cormorant_Garamond',Georgia,serif] text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold leading-[1.1] tracking-[-0.025em] text-[#101F30]">
                        Reset Your Password
                    </h1>
                    <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#576561]">
                        Please enter your new password below.
                    </p>
                </header>

                {isLinkInvalid ? (
                    <div className="registration-step-enter mt-8 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-6 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-600">
                            <AlertCircle size={32} />
                        </div>
                        <h2 className="mt-4 text-xl font-bold text-[#101F30]">
                            Invalid or Expired Link
                        </h2>
                        <p className="mt-2 text-sm text-[#576561]">
                            This password reset link is invalid or incomplete.
                            Please request a new reset link.
                        </p>
                        <div className="mt-6">
                            <Link
                                to="/forgot-password"
                                className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl bg-[#101F30] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#1E344F] transition-colors"
                            >
                                Request New Reset Link
                            </Link>
                        </div>
                    </div>
                ) : submitted ? (
                    <div className="registration-step-enter mt-8 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-6 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-600">
                            <CheckCircle2 size={32} />
                        </div>
                        <h2 className="mt-4 text-xl font-bold text-[#101F30]">
                            Password Reset Complete!
                        </h2>
                        <p className="mt-2 text-sm text-[#576561]">
                            Your password has been successfully updated. You can
                            now sign in with your new credentials.
                        </p>
                        <div className="mt-6">
                            <Link
                                to="/login"
                                className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl bg-[#101F30] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#1E344F] transition-colors"
                            >
                                <ArrowLeft size={16} />
                                Sign In Now
                            </Link>
                        </div>
                    </div>
                ) : (
                    <form
                        className="registration-step-enter mt-6 space-y-4"
                        noValidate
                        onSubmit={form.handleSubmit(onSubmit)}
                    >
                        <div>
                            <label
                                className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#576561]"
                                htmlFor="reset-new-password"
                            >
                                New Password
                            </label>
                            <div className="relative">
                                <LockKeyhole
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#83918D]"
                                    size={18}
                                    aria-hidden="true"
                                />
                                <input
                                    {...form.register("newPassword")}
                                    className="min-h-[3.25rem] w-full rounded-xl border border-[#101F30]/15 bg-white pl-11 pr-11 text-sm sm:text-base text-[#101F30] placeholder:text-[#83918D]/70 outline-none transition-all duration-200 hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 aria-[invalid=true]:border-[#C94A4A]"
                                    id="reset-new-password"
                                    type={showNewPassword ? "text" : "password"}
                                    autoComplete="new-password"
                                    placeholder="At least 8 characters with mix of cases & numbers"
                                    aria-invalid={Boolean(
                                        form.formState.errors.newPassword
                                    )}
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowNewPassword(!showNewPassword)
                                    }
                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#83918D] hover:text-[#101F30] transition-colors p-1"
                                    aria-label={
                                        showNewPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                >
                                    {showNewPassword ? (
                                        <EyeOff size={18} />
                                    ) : (
                                        <Eye size={18} />
                                    )}
                                </button>
                            </div>
                            {form.formState.errors.newPassword?.message ? (
                                <p
                                    className="mt-2 text-xs sm:text-sm font-semibold text-[#A93636]"
                                    role="alert"
                                >
                                    {form.formState.errors.newPassword.message}
                                </p>
                            ) : null}
                        </div>

                        <div>
                            <label
                                className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#576561]"
                                htmlFor="reset-confirm-password"
                            >
                                Confirm New Password
                            </label>
                            <div className="relative">
                                <LockKeyhole
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#83918D]"
                                    size={18}
                                    aria-hidden="true"
                                />
                                <input
                                    {...form.register("confirmPassword")}
                                    className="min-h-[3.25rem] w-full rounded-xl border border-[#101F30]/15 bg-white pl-11 pr-11 text-sm sm:text-base text-[#101F30] placeholder:text-[#83918D]/70 outline-none transition-all duration-200 hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 aria-[invalid=true]:border-[#C94A4A]"
                                    id="reset-confirm-password"
                                    type={
                                        showConfirmPassword ? "text" : "password"
                                    }
                                    autoComplete="new-password"
                                    placeholder="Re-enter your new password"
                                    aria-invalid={Boolean(
                                        form.formState.errors.confirmPassword
                                    )}
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowConfirmPassword(
                                            !showConfirmPassword
                                        )
                                    }
                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#83918D] hover:text-[#101F30] transition-colors p-1"
                                    aria-label={
                                        showConfirmPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                >
                                    {showConfirmPassword ? (
                                        <EyeOff size={18} />
                                    ) : (
                                        <Eye size={18} />
                                    )}
                                </button>
                            </div>
                            {form.formState.errors.confirmPassword?.message ? (
                                <p
                                    className="mt-2 text-xs sm:text-sm font-semibold text-[#A93636]"
                                    role="alert"
                                >
                                    {
                                        form.formState.errors.confirmPassword
                                            .message
                                    }
                                </p>
                            ) : null}
                        </div>

                        {errorMessage ? (
                            <div
                                className="rounded-xl border border-[#C94A4A]/25 bg-[#C94A4A]/10 p-3.5 text-xs text-[#A93636]"
                                role="alert"
                            >
                                {errorMessage}
                            </div>
                        ) : null}

                        <div className="pt-2">
                            <AuthLoadingButton
                                isLoading={form.formState.isSubmitting}
                                loadingLabel="Resetting password…"
                                icon={<ArrowRight size={17} />}
                            >
                                Reset Password
                            </AuthLoadingButton>
                        </div>
                    </form>
                )}
            </div>
        </RegistrationLayout>
    );
}
