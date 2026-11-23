import {
    CheckCircle2,
    Clock3,
    LoaderCircle,
    Mail,
    Pencil,
    RotateCcw,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
    AuthApiError,
    resendEmailOtp,
    sendEmailOtp,
    verifyEmailOtp,
} from "../auth/authApi";
import { maskEmail } from "../auth/authSchemas";
import { OtpInput } from "../auth/loginComponents";
import { inputClass } from "./registrationComponents";

type RegistrationEmailVerifierProps = {
    email: string;
    onChange: (email: string) => void;
    isVerified: boolean;
    verifiedChallengeId: string | null;
    verifiedEmail: string | null;
    onVerified: (challengeId: string, email: string) => void;
    onInvalidate: () => void;
    error?: string;
    disabled?: boolean;
    onStatus?: (message: string) => void;
};

export function RegistrationEmailVerifier({
    email,
    onChange,
    isVerified,
    verifiedChallengeId: _verifiedChallengeId,
    verifiedEmail,
    onVerified,
    onInvalidate,
    error,
    disabled = false,
    onStatus,
}: RegistrationEmailVerifierProps) {
    const [challengeId, setChallengeId] = useState("");
    const [otp, setOtp] = useState("");
    const [isOtpOpen, setIsOtpOpen] = useState(false);
    const [isSendingOtp, setIsSendingOtp] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [expiresIn, setExpiresIn] = useState(0);
    const [otpError, setOtpError] = useState("");
    const [sendError, setSendError] = useState("");

    // Countdown timer for expiration & resend cooldown
    useEffect(() => {
        if (!isOtpOpen || (cooldown <= 0 && expiresIn <= 0)) return;
        const timer = window.setInterval(() => {
            setCooldown((prev) => Math.max(0, prev - 1));
            setExpiresIn((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [isOtpOpen, cooldown, expiresIn]);

    // Handle expiration notification
    useEffect(() => {
        if (isOtpOpen && expiresIn === 0 && challengeId && !isVerified) {
            setOtpError("The verification code has expired. Please request a new code.");
        }
    }, [isOtpOpen, expiresIn, challengeId, isVerified]);

    const formatTime = (totalSeconds: number) => {
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${mins}:${secs.toString().padStart(2, "0")}`;
    };

    const validateEmailFormat = (value: string): boolean => {
        const trimmed = value.trim();
        if (!trimmed) return false;
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    };

    const handleEmailChange = (newEmail: string) => {
        onChange(newEmail);
        setSendError("");
        setOtpError("");
        // If email was previously verified and user changes the text, invalidate immediately
        if (isVerified && newEmail.toLowerCase().trim() !== verifiedEmail) {
            onInvalidate();
            setIsOtpOpen(false);
            setChallengeId("");
            setOtp("");
            onStatus?.("Email address modified. Please verify your new email address.");
        }
    };

    const handleSendOtp = async () => {
        setSendError("");
        setOtpError("");
        const targetEmail = email.trim();

        if (!validateEmailFormat(targetEmail)) {
            setSendError("Please enter a valid email address.");
            onStatus?.("Please enter a valid email address.");
            return;
        }

        setIsSendingOtp(true);
        onStatus?.("Sending verification code to your email…");
        try {
            const challenge = await sendEmailOtp(targetEmail, "registration");
            setChallengeId(challenge.challengeId);
            setCooldown(challenge.resendAvailableInSeconds);
            setExpiresIn(challenge.expiresInSeconds);
            setIsOtpOpen(true);
            setOtp("");
            onStatus?.(
                `Verification code sent to ${maskEmail(targetEmail)}. It expires in 5 minutes.`
            );
        } catch (caught) {
            const message =
                caught instanceof AuthApiError
                    ? caught.message
                    : "The verification code could not be sent. Please check your connection.";
            setSendError(message);
            onStatus?.(message);
        } finally {
            setIsSendingOtp(false);
        }
    };

    const handleVerifyOtp = async () => {
        setOtpError("");
        const targetEmail = email.trim();
        const trimmedOtp = otp.trim();

        if (trimmedOtp.length !== 6) {
            setOtpError("Please enter the complete six-digit verification code.");
            return;
        }

        setIsVerifying(true);
        onStatus?.("Verifying your code…");
        try {
            const result = await verifyEmailOtp(
                targetEmail,
                challengeId,
                trimmedOtp,
                "registration"
            );
            setIsOtpOpen(false);
            setOtp("");
            setOtpError("");
            setSendError("");
            onVerified(result.challengeId, targetEmail.toLowerCase().trim());
            onStatus?.("Email verified successfully.");
        } catch (caught) {
            const message =
                caught instanceof AuthApiError
                    ? caught.message
                    : "The verification code could not be verified.";
            setOtpError(message);
            onStatus?.(message);
        } finally {
            setIsVerifying(false);
        }
    };

    const handleResendOtp = async () => {
        if (cooldown > 0 || isResending) return;
        setOtpError("");
        setIsResending(true);
        onStatus?.("Sending a new verification code…");
        try {
            const next = await resendEmailOtp(
                email.trim(),
                challengeId,
                "registration"
            );
            setChallengeId(next.challengeId);
            setCooldown(next.resendAvailableInSeconds);
            setExpiresIn(next.expiresInSeconds);
            setOtp("");
            onStatus?.("A new verification code has been sent.");
        } catch (caught) {
            const message =
                caught instanceof AuthApiError
                    ? caught.message
                    : "A new code could not be sent.";
            setOtpError(message);
            onStatus?.(message);
        } finally {
            setIsResending(false);
        }
    };

    const displayError = sendError || error;

    return (
        <div className="w-full">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                    <input
                        id="registration-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => handleEmailChange(e.target.value)}
                        disabled={disabled || isVerifying}
                        placeholder="name@example.com"
                        className={`${inputClass} ${
                            isVerified
                                ? "border-[#16866A] pr-10 focus:border-[#16866A] focus:ring-[#16866A]/10"
                                : ""
                        }`}
                        aria-invalid={Boolean(displayError)}
                        aria-describedby={
                            displayError
                                ? "registration-email-error"
                                : "registration-email-hint"
                        }
                    />
                    {isVerified && (
                        <span
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#16866A]"
                            title="Email verified"
                        >
                            <CheckCircle2 size={18} aria-hidden="true" />
                        </span>
                    )}
                </div>

                {isVerified ? (
                    <div
                        className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[#16866A]/30 bg-[#16866A]/10 px-4 py-2.5 text-xs font-extrabold text-[#16866A] shadow-sm whitespace-nowrap"
                        role="status"
                        aria-live="polite"
                    >
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>Email Verified</span>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={
                            disabled ||
                            isSendingOtp ||
                            !email.trim() ||
                            !validateEmailFormat(email)
                        }
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#101F30] px-5 py-3 text-xs font-extrabold tracking-wide text-white transition hover:bg-[#182C43] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shadow-[0_4px_14px_rgba(16,31,48,0.12)]"
                        aria-label="Verify Email Address"
                    >
                        {isSendingOtp ? (
                            <>
                                <LoaderCircle
                                    className="animate-spin"
                                    size={14}
                                    aria-hidden="true"
                                />
                                <span>Sending Code…</span>
                            </>
                        ) : isOtpOpen ? (
                            <span>Resend Code</span>
                        ) : (
                            <span>Verify Email</span>
                        )}
                    </button>
                )}
            </div>

            {displayError && (
                <p
                    id="registration-email-error"
                    className="mt-2 text-xs font-semibold text-[#A93636]"
                    role="alert"
                >
                    {displayError}
                </p>
            )}

            {isVerified && (
                <p
                    id="registration-email-hint"
                    className="mt-1.5 text-xs text-[#576561]"
                >
                    ✓ Email verified with NEXORA security. If you change your email, re-verification will be required.
                </p>
            )}

            {/* Premium OTP Entry Box */}
            {isOtpOpen && !isVerified && (
                <div
                    className="registration-step-enter mt-3.5 rounded-2xl border border-[#C6A56B]/40 bg-[#F8F6F1] p-4 sm:p-5 shadow-[0_12px_32px_rgba(16,31,48,0.06)]"
                    role="region"
                    aria-label="Email verification challenge"
                >
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <span className="grid size-8 place-items-center rounded-lg bg-[#C6A56B]/20 text-[#9E7F46]">
                                <Mail size={16} aria-hidden="true" />
                            </span>
                            <div>
                                <p className="text-xs font-extrabold uppercase tracking-wider text-[#9E7F46]">
                                    Verification Code Sent
                                </p>
                                <p className="text-xs text-[#576561] mt-0.5">
                                    We sent a 6-digit code to{" "}
                                    <strong>{maskEmail(email)}</strong>
                                </p>
                            </div>
                        </div>
                        <div
                            className="flex items-center gap-1.5 rounded-lg bg-[#E9E5DD] px-2.5 py-1 text-xs font-bold text-[#697B76]"
                            title="Code expiry time"
                        >
                            <Clock3 size={13} aria-hidden="true" />
                            <span>{formatTime(expiresIn)}</span>
                        </div>
                    </div>

                    <div className="mt-4">
                        <OtpInput
                            value={otp}
                            onChange={(val) => {
                                setOtp(val);
                                if (otpError) setOtpError("");
                            }}
                            disabled={isVerifying}
                            error={otpError}
                        />
                    </div>

                    {otpError && (
                        <p
                            className="mt-2.5 text-xs font-bold text-[#A93636]"
                            role="alert"
                        >
                            {otpError}
                        </p>
                    )}

                    <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1 border-t border-[#101F30]/8">
                        <div className="flex items-center gap-4 text-xs font-bold">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsOtpOpen(false);
                                    setOtp("");
                                    setOtpError("");
                                }}
                                className="inline-flex items-center gap-1 text-[#697B76] hover:text-[#101F30] transition"
                            >
                                <Pencil size={12} aria-hidden="true" />
                                <span>Change email</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleResendOtp}
                                disabled={cooldown > 0 || isResending}
                                className="inline-flex items-center gap-1 text-[#9E7F46] hover:text-[#101F30] disabled:text-[#9AA5A1] disabled:cursor-not-allowed transition"
                            >
                                <RotateCcw
                                    size={12}
                                    className={isResending ? "animate-spin" : ""}
                                    aria-hidden="true"
                                />
                                <span>
                                    {isResending
                                        ? "Sending…"
                                        : cooldown > 0
                                          ? `Resend in ${cooldown}s`
                                          : "Resend code"}
                                </span>
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleVerifyOtp}
                            disabled={otp.length !== 6 || isVerifying}
                            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#101F30] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#182C43] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] disabled:cursor-not-allowed disabled:opacity-50 shadow-sm"
                        >
                            {isVerifying ? (
                                <>
                                    <LoaderCircle
                                        className="animate-spin"
                                        size={13}
                                        aria-hidden="true"
                                    />
                                    <span>Verifying…</span>
                                </>
                            ) : (
                                <span>Verify Code</span>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
