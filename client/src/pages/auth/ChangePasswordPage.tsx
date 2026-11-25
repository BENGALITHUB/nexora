import { zodResolver } from "@hookform/resolvers/zod";
import {
    ArrowRight,
    CheckCircle2,
    Eye,
    EyeOff,
    LockKeyhole,
    ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { BrandLogo } from "../../components/BrandLogo";
import { AuthLoadingButton } from "../../features/auth/loginComponents";
import {
    changePasswordSchema,
    type ChangePasswordValues,
} from "../../features/auth/authSchemas";
import { AuthApiError, changePassword } from "../../features/auth/authApi";
import { RegistrationLayout } from "../../layouts/RegistrationLayout";

export function ChangePasswordPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const isForced = Boolean((location.state as { forced?: boolean })?.forced);

    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const form = useForm<ChangePasswordValues>({
        resolver: zodResolver(changePasswordSchema),
        mode: "onTouched",
        defaultValues: {
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
        },
    });

    useEffect(() => {
        const previousTitle = document.title;
        document.title = "Change Password | NEXORA";
        return () => {
            document.title = previousTitle;
        };
    }, []);

    const onSubmit = async (values: ChangePasswordValues) => {
        setErrorMessage("");
        setSuccessMessage("");
        try {
            const result = await changePassword({
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
            });

            setSuccessMessage("Password changed successfully!");

            setTimeout(() => {
                if (result.user.role === "provider") {
                    navigate(
                        result.user.status === "pending"
                            ? "/provider/pending"
                            : "/provider/overview",
                        { replace: true }
                    );
                } else if (result.user.role === "customer") {
                    navigate("/customer/dashboard", { replace: true });
                } else {
                    navigate("/account", { replace: true });
                }
            }, 1200);
        } catch (caught) {
            if (caught instanceof AuthApiError) {
                setErrorMessage(caught.message);
            } else {
                setErrorMessage(
                    "Unable to update password. Please check your credentials and try again."
                );
            }
        }
    };

    return (
        <RegistrationLayout
            brandHeading="Account Security"
            brandAccent="Password Management."
            brandDescription="Maintain the highest security standard for your NEXORA account with verified credentials."
        >
            <div className="mx-auto w-full max-w-[30rem]">
                <div className="hidden lg:block">
                    <BrandLogo href="/" />
                </div>
                <header className="mt-2 lg:mt-6">
                    <p className="flex items-center gap-2.5 text-[0.6875rem] font-bold uppercase tracking-[0.22em] text-[#9E7F46] before:h-px before:w-6 before:bg-[#C6A56B]">
                        Account Governance
                    </p>
                    <h1 className="mt-3 font-['Cormorant_Garamond',Georgia,serif] text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold leading-[1.1] tracking-[-0.025em] text-[#101F30]">
                        {isForced ? "Set Permanent Password" : "Change Password"}
                    </h1>
                    <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#576561]">
                        {isForced
                            ? "For your security, you must replace your temporary password before accessing your NEXORA portal."
                            : "Update your NEXORA account credentials to maintain account security."}
                    </p>
                </header>

                {isForced && (
                    <div
                        className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 sm:p-3.5 text-xs sm:text-sm leading-relaxed text-[#66522E]"
                        role="alert"
                    >
                        <ShieldAlert
                            className="mt-0.5 shrink-0 text-amber-600"
                            size={18}
                        />
                        <span>
                            First-time login detected. Please create a strong,
                            confidential password.
                        </span>
                    </div>
                )}

                {successMessage ? (
                    <div className="registration-step-enter mt-6 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-6 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-600">
                            <CheckCircle2 size={32} />
                        </div>
                        <h2 className="mt-4 text-xl font-bold text-[#101F30]">
                            Password Updated!
                        </h2>
                        <p className="mt-2 text-sm text-[#576561]">
                            Redirecting to your dashboard…
                        </p>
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
                                htmlFor="current-password"
                            >
                                {isForced
                                    ? "Temporary Password"
                                    : "Current Password"}
                            </label>
                            <div className="relative">
                                <LockKeyhole
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#83918D]"
                                    size={18}
                                    aria-hidden="true"
                                />
                                <input
                                    {...form.register("currentPassword")}
                                    className="min-h-[3.25rem] w-full rounded-xl border border-[#101F30]/15 bg-white pl-11 pr-11 text-sm sm:text-base text-[#101F30] placeholder:text-[#83918D]/70 outline-none transition-all duration-200 hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 aria-[invalid=true]:border-[#C94A4A]"
                                    id="current-password"
                                    type={
                                        showCurrentPassword
                                            ? "text"
                                            : "password"
                                    }
                                    autoComplete="current-password"
                                    placeholder={
                                        isForced
                                            ? "Enter your temporary password"
                                            : "Enter your current password"
                                    }
                                    aria-invalid={Boolean(
                                        form.formState.errors.currentPassword
                                    )}
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowCurrentPassword(
                                            !showCurrentPassword
                                        )
                                    }
                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#83918D] hover:text-[#101F30] transition-colors p-1"
                                    aria-label={
                                        showCurrentPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                >
                                    {showCurrentPassword ? (
                                        <EyeOff size={18} />
                                    ) : (
                                        <Eye size={18} />
                                    )}
                                </button>
                            </div>
                            {form.formState.errors.currentPassword?.message ? (
                                <p
                                    className="mt-2 text-xs sm:text-sm font-semibold text-[#A93636]"
                                    role="alert"
                                >
                                    {
                                        form.formState.errors.currentPassword
                                            .message
                                    }
                                </p>
                            ) : null}
                        </div>

                        <div>
                            <label
                                className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#576561]"
                                htmlFor="new-password"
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
                                    id="new-password"
                                    type={showNewPassword ? "text" : "password"}
                                    autoComplete="new-password"
                                    placeholder="Min 8 chars with uppercase, lowercase, number & symbol"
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
                                htmlFor="confirm-password"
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
                                    id="confirm-password"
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
                                loadingLabel="Updating password…"
                                icon={<ArrowRight size={17} />}
                            >
                                {isForced
                                    ? "Save Password & Continue"
                                    : "Update Password"}
                            </AuthLoadingButton>
                        </div>
                    </form>
                )}
            </div>
        </RegistrationLayout>
    );
}
