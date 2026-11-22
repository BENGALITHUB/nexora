import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Pencil } from "lucide-react";
import { AuthApiError, resendEmailOtp, verifyEmailOtp } from "./authApi";
import {
    maskEmail,
    otpVerificationSchema,
    type OtpVerificationValues,
} from "./authSchemas";
import { AuthLoadingButton, OtpInput } from "./loginComponents";

type Props = {
    email: string;
    initialChallengeId: string;
    initialCooldown: number;
    onCancel: () => void;
    onVerified: (challengeId: string) => Promise<void>;
};

export function RegistrationEmailVerification({
    email,
    initialChallengeId,
    initialCooldown,
    onCancel,
    onVerified,
}: Props) {
    const [challengeId, setChallengeId] = useState(initialChallengeId);
    const [cooldown, setCooldown] = useState(initialCooldown);
    const [error, setError] = useState("");
    const [isResending, setIsResending] = useState(false);
    const [isCompleting, setIsCompleting] = useState(false);
    const [isVerified, setIsVerified] = useState(false);
    const form = useForm<OtpVerificationValues>({
        resolver: zodResolver(otpVerificationSchema),
        defaultValues: { otp: "" },
    });

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = window.setInterval(
            () => setCooldown((seconds) => Math.max(0, seconds - 1)),
            1000
        );
        return () => window.clearInterval(timer);
    }, [cooldown]);

    const submit = form.handleSubmit(async ({ otp }) => {
        setError("");
        setIsCompleting(true);
        try {
            if (!isVerified) {
                await verifyEmailOtp(email, challengeId, otp, "registration");
                setIsVerified(true);
            }
            await onVerified(challengeId);
        } catch (caught) {
            setError(
                caught instanceof AuthApiError
                    ? caught.message
                    : "Registration could not be completed."
            );
        } finally {
            setIsCompleting(false);
        }
    });

    const resend = async () => {
        setIsResending(true);
        setError("");
        try {
            const next = await resendEmailOtp(
                email,
                challengeId,
                "registration"
            );
            setChallengeId(next.challengeId);
            setCooldown(next.resendAvailableInSeconds);
            form.reset();
        } catch (caught) {
            setError(
                caught instanceof AuthApiError
                    ? caught.message
                    : "A new code could not be sent."
            );
        } finally {
            setIsResending(false);
        }
    };

    return (
        <section className="registration-step-enter mt-8 rounded-[1.75rem] border border-[#C6A56B]/30 bg-white p-6 shadow-[0_22px_60px_rgba(16,31,48,0.08)] sm:p-9">
            <span className="grid size-14 place-items-center rounded-full bg-[#C6A56B]/15 text-[#9E7F46]">
                <CheckCircle2 aria-hidden="true" size={26} />
            </span>
            <h2 className="mt-5 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold text-[#101F30]">
                Verify your email
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#697B76]">
                Enter the six-digit code sent to{" "}
                <strong>{maskEmail(email)}</strong>. It expires in five minutes.
            </p>
            <form className="mt-6" onSubmit={submit} noValidate>
                <Controller
                    name="otp"
                    control={form.control}
                    render={({ field, fieldState }) => (
                        <OtpInput
                            value={field.value}
                            onChange={field.onChange}
                            error={fieldState.error?.message}
                            disabled={isCompleting}
                        />
                    )}
                />
                {error ? (
                    <p
                        className="mt-4 text-sm font-semibold text-[#A93636]"
                        role="alert"
                    >
                        {error}
                    </p>
                ) : null}
                <div className="mt-5 flex items-center justify-between gap-3 text-sm">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="inline-flex items-center gap-2 font-extrabold text-[#697B76]"
                    >
                        <Pencil size={14} />
                        Change email
                    </button>
                    <button
                        type="button"
                        onClick={resend}
                        disabled={cooldown > 0 || isResending}
                        className="font-extrabold text-[#9E7F46] disabled:text-[#9AA5A1]"
                    >
                        {isResending
                            ? "Sending…"
                            : cooldown > 0
                              ? `Resend in ${cooldown}s`
                              : "Resend code"}
                    </button>
                </div>
                <div className="mt-6">
                    <AuthLoadingButton
                        isLoading={isCompleting}
                        loadingLabel="Creating your account…"
                    >
                        Verify &amp; complete registration
                    </AuthLoadingButton>
                </div>
            </form>
        </section>
    );
}
