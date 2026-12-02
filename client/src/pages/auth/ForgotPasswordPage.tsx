import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { BrandLogo } from "../../components/BrandLogo";
import { AuthLoadingButton } from "../../features/auth/loginComponents";
import {
    forgotPasswordSchema,
    type ForgotPasswordValues,
} from "../../features/auth/authSchemas";
import { AuthApiError, forgotPassword } from "../../features/auth/authApi";
import { RegistrationLayout } from "../../layouts/RegistrationLayout";

export function ForgotPasswordPage() {
    const [submitted, setSubmitted] = useState(false);
    const [submittedEmail, setSubmittedEmail] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    const form = useForm<ForgotPasswordValues>({
        resolver: zodResolver(forgotPasswordSchema),
        mode: "onTouched",
        defaultValues: { email: "" },
    });

    useEffect(() => {
        const previousTitle = document.title;
        document.title = "Forgot Password | NEXORA";
        return () => {
            document.title = previousTitle;
        };
    }, []);

    const onSubmit = async (values: ForgotPasswordValues) => {
        setErrorMessage("");
        try {
            await forgotPassword(values.email);
            setSubmittedEmail(values.email);
            setSubmitted(true);
        } catch (caught) {
            if (caught instanceof AuthApiError) {
                setErrorMessage(caught.message);
            } else {
                setErrorMessage(
                    "Unable to process your request. Please check your internet connection."
                );
            }
        }
    };

    return (
        <RegistrationLayout
            brandHeading="Account Recovery"
            brandAccent="Fast & Secure."
            brandDescription="Reset your NEXORA account password securely using a single-use verification link sent to your registered email."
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
                        Forgot Password?
                    </h1>
                    <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#576561]">
                        Enter your registered email address and we will send you
                        a secure link to reset your password.
                    </p>
                </header>

                {submitted ? (
                    <div className="registration-step-enter mt-8 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-6 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-600">
                            <CheckCircle2 size={32} />
                        </div>
                        <h2 className="mt-4 text-xl font-bold text-[#101F30]">
                            Check Your Email
                        </h2>
                        <p className="mt-2 text-sm text-[#576561]">
                            If an account exists for{" "}
                            <strong className="text-[#101F30]">
                                {submittedEmail}
                            </strong>
                            , we have dispatched a password reset link. The link
                            is valid for 60 minutes.
                        </p>
                        <div className="mt-6 flex flex-col gap-3">
                            <Link
                                to="/login"
                                className="inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl bg-[#101F30] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#1E344F] transition-colors"
                            >
                                <ArrowLeft size={16} />
                                Back to Sign In
                            </Link>
                            <button
                                type="button"
                                onClick={() => {
                                    setSubmitted(false);
                                    form.reset();
                                }}
                                className="text-xs font-semibold text-[#83918D] hover:text-[#101F30] underline underline-offset-4"
                            >
                                Re-send with another email
                            </button>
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
                                htmlFor="recovery-email"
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
                                    {...form.register("email")}
                                    className="min-h-[3.25rem] w-full rounded-xl border border-[#101F30]/15 bg-white pl-11 pr-4 text-sm sm:text-base text-[#101F30] placeholder:text-[#83918D]/70 outline-none transition-all duration-200 hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 aria-[invalid=true]:border-[#C94A4A]"
                                    id="recovery-email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="name@domain.com"
                                    aria-invalid={Boolean(
                                        form.formState.errors.email
                                    )}
                                />
                            </div>
                            {form.formState.errors.email?.message ? (
                                <p
                                    className="mt-2 text-xs sm:text-sm font-semibold text-[#A93636]"
                                    role="alert"
                                >
                                    {form.formState.errors.email.message}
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
                                loadingLabel="Sending reset link…"
                                icon={<ArrowRight size={17} />}
                            >
                                Send Password Reset Link
                            </AuthLoadingButton>
                        </div>

                        <div className="pt-4 text-center">
                            <Link
                                to="/login"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#576561] hover:text-[#101F30]"
                            >
                                <ArrowLeft size={14} />
                                Back to Sign In
                            </Link>
                        </div>
                    </form>
                )}
            </div>
        </RegistrationLayout>
    );
}
