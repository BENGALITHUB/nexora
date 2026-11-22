import {
    BriefcaseBusiness,
    Check,
    CircleAlert,
    Clock3,
    LoaderCircle,
    LockKeyhole,
    RotateCcw,
    UserRound,
} from "lucide-react";
import {
    useRef,
    type ClipboardEvent,
    type KeyboardEvent,
    type ReactNode,
} from "react";
import type { AuthFailureCode, PublicLoginRole } from "./authSchemas";

type AccountTypeSelectorProps = {
    value: PublicLoginRole;
    onChange: (role: PublicLoginRole) => void;
};

const accountTypes = [
    {
        value: "customer" as const,
        label: "Customer",
        icon: UserRound,
    },
    {
        value: "provider" as const,
        label: "Professional",
        icon: BriefcaseBusiness,
    },
];

export function AccountTypeSelector({
    value,
    onChange,
}: AccountTypeSelectorProps) {
    return (
        <fieldset>
            <legend className="mb-2.5 text-sm font-extrabold text-[#101F30]">
                Sign in as
            </legend>
            <div className="grid grid-cols-2 rounded-[1.15rem] border border-[#101F30]/12 bg-white p-1.5 shadow-[0_10px_30px_rgba(16,31,48,0.05)]">
                {accountTypes.map((account) => {
                    const Icon = account.icon;
                    const selected = account.value === value;
                    return (
                        <label
                            className={`relative flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-[0.85rem] px-3 text-sm font-extrabold transition duration-300 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C6A56B] ${
                                selected
                                    ? "bg-[#101F30] text-white shadow-[0_8px_22px_rgba(16,31,48,0.18)]"
                                    : "text-[#697B76] hover:bg-[#F2EFE9] hover:text-[#101F30]"
                            }`}
                            key={account.value}
                        >
                            <input
                                className="sr-only"
                                type="radio"
                                name="login-role"
                                value={account.value}
                                checked={selected}
                                onChange={() => onChange(account.value)}
                            />
                            <Icon
                                className={
                                    selected
                                        ? "text-[#C6A56B]"
                                        : "text-[#83918D]"
                                }
                                aria-hidden="true"
                                size={18}
                            />
                            {account.label}
                            {selected ? (
                                <Check
                                    className="absolute right-2.5 text-[#C6A56B]"
                                    aria-hidden="true"
                                    size={14}
                                    strokeWidth={3}
                                />
                            ) : null}
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}

type AuthStatusPanelProps = {
    status: AuthFailureCode;
};

const statusContent: Record<
    Exclude<AuthFailureCode, "idle">,
    { title: string; description: string }
> = {
    "service-unavailable": {
        title: "Verification service is not configured yet",
        description:
            "No OTP was sent and no sign-in attempt was made. Please return when NEXORA has an approved authentication provider.",
    },
    "network-error": {
        title: "We could not reach the verification service",
        description:
            "Check your connection and try again. Your account status has not changed.",
    },
    "account-unavailable": {
        title: "Sign-in could not be completed",
        description:
            "Review the number or create an account. For privacy, no account details are disclosed here.",
    },
    "account-suspended": {
        title: "Sign-in is currently unavailable",
        description:
            "Please contact NEXORA support when an approved support channel is available.",
    },
    "invalid-otp": {
        title: "The verification code is not valid",
        description:
            "Check all six digits and try again before the code expires.",
    },
    "expired-otp": {
        title: "The verification code has expired",
        description: "Request a new code before trying to sign in again.",
    },
    "too-many-attempts": {
        title: "Verification is temporarily paused",
        description:
            "Too many attempts were made. Wait for the server-defined recovery period before trying again.",
    },
    "resend-limit": {
        title: "The resend limit has been reached",
        description:
            "Wait for the server-defined recovery period before requesting another code.",
    },
    "session-expired": {
        title: "Your session has expired",
        description: "Start a new secure sign-in to continue.",
    },
};

export function AuthStatusPanel({ status }: AuthStatusPanelProps) {
    if (status === "idle") return null;
    const content = statusContent[status];
    return (
        <div
            className="mt-5 rounded-[1.15rem] border border-[#D58C27]/25 bg-[#D58C27]/8 p-4"
            role="alert"
            aria-live="assertive"
        >
            <div className="flex items-start gap-3">
                <CircleAlert
                    className="mt-0.5 shrink-0 text-[#D58C27]"
                    aria-hidden="true"
                    size={20}
                />
                <div>
                    <p className="text-sm font-extrabold text-[#101F30]">
                        {content.title}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-[#66522E]">
                        {content.description}
                    </p>
                </div>
            </div>
        </div>
    );
}

type OtpInputProps = {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    error?: string;
};

export function OtpInput({
    value,
    onChange,
    disabled = false,
    error,
}: OtpInputProps) {
    const refs = useRef<Array<HTMLInputElement | null>>([]);
    const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? "");

    const updateDigit = (index: number, nextValue: string) => {
        const digit = nextValue.replace(/\D/g, "").slice(-1);
        const nextDigits = [...digits];
        nextDigits[index] = digit;
        onChange(nextDigits.join(""));
        if (digit && index < 5) refs.current[index + 1]?.focus();
    };

    const handleKeyDown = (
        event: KeyboardEvent<HTMLInputElement>,
        index: number
    ) => {
        if (event.key === "Backspace" && !digits[index] && index > 0) {
            refs.current[index - 1]?.focus();
        }
        if (event.key === "ArrowLeft" && index > 0) {
            refs.current[index - 1]?.focus();
        }
        if (event.key === "ArrowRight" && index < 5) {
            refs.current[index + 1]?.focus();
        }
    };

    const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
        const pasted = event.clipboardData
            .getData("text")
            .replace(/\D/g, "")
            .slice(0, 6);
        if (!pasted) return;
        event.preventDefault();
        onChange(pasted);
        refs.current[Math.min(pasted.length, 6) - 1]?.focus();
    };

    return (
        <div>
            <div
                className="grid grid-cols-6 gap-2"
                role="group"
                aria-label="Six-digit verification code"
            >
                {digits.map((digit, index) => (
                    <input
                        ref={(node) => {
                            refs.current[index] = node;
                        }}
                        className="aspect-square min-w-0 rounded-xl border border-[#101F30]/15 bg-white text-center text-xl font-extrabold text-[#101F30] outline-none transition hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 disabled:cursor-not-allowed disabled:bg-[#F2EFE9] disabled:text-[#83918D] aria-[invalid=true]:border-[#C94A4A]"
                        key={index}
                        type="text"
                        inputMode="numeric"
                        autoComplete={index === 0 ? "one-time-code" : "off"}
                        maxLength={1}
                        value={digit}
                        disabled={disabled}
                        onChange={(event) =>
                            updateDigit(index, event.target.value)
                        }
                        onKeyDown={(event) => handleKeyDown(event, index)}
                        onPaste={handlePaste}
                        aria-label={`Verification code digit ${index + 1}`}
                        aria-invalid={Boolean(error)}
                    />
                ))}
            </div>
            {error ? (
                <p
                    className="mt-2 text-sm font-semibold text-[#A93636]"
                    role="alert"
                >
                    {error}
                </p>
            ) : null}
        </div>
    );
}

type AuthLoadingButtonProps = {
    children: ReactNode;
    loadingLabel: string;
    isLoading?: boolean;
    disabled?: boolean;
    icon?: ReactNode;
    type?: "button" | "submit";
};

export function AuthLoadingButton({
    children,
    loadingLabel,
    isLoading = false,
    disabled = false,
    icon,
    type = "submit",
}: AuthLoadingButtonProps) {
    return (
        <button
            className="inline-flex min-h-[3.25rem] w-full items-center justify-center gap-2 rounded-full bg-[#101F30] px-6 text-sm font-extrabold text-white shadow-[0_14px_32px_rgba(16,31,48,0.18)] transition hover:-translate-y-0.5 hover:bg-[#182C43] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C6A56B] disabled:cursor-not-allowed disabled:bg-[#697B76] disabled:opacity-65 disabled:shadow-none"
            type={type}
            disabled={disabled || isLoading}
        >
            {isLoading ? (
                <LoaderCircle
                    className="animate-spin"
                    aria-hidden="true"
                    size={18}
                />
            ) : (
                icon
            )}
            {isLoading ? loadingLabel : children}
        </button>
    );
}

type OtpAvailabilityPanelProps = {
    secondsRemaining: number;
    onResend: () => void;
    isResending?: boolean;
};

export function OtpAvailabilityPanel({
    secondsRemaining,
    onResend,
    isResending = false,
}: OtpAvailabilityPanelProps) {
    const minutes = Math.floor(secondsRemaining / 60)
        .toString()
        .padStart(2, "0");
    const seconds = (secondsRemaining % 60).toString().padStart(2, "0");
    return (
        <div className="mt-5 rounded-[1.15rem] border border-[#101F30]/10 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#697B76]">
                    <Clock3 aria-hidden="true" size={17} />
                    <span>
                        {minutes}:{seconds} · Resend cooldown
                    </span>
                </div>
                <button
                    className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-extrabold text-[#9E7F46] transition hover:bg-[#C6A56B]/10 disabled:cursor-not-allowed disabled:text-[#83918D]"
                    type="button"
                    onClick={onResend}
                    disabled={secondsRemaining > 0 || isResending}
                >
                    <RotateCcw aria-hidden="true" size={15} />
                    {isResending ? "Sending…" : "Resend code"}
                </button>
            </div>
        </div>
    );
}

export function PendingIntegrationBadge() {
    return (
        <span className="inline-flex items-center gap-2 rounded-full border border-[#C6A56B]/30 bg-[#C6A56B]/10 px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em] text-[#9E7F46]">
            <LockKeyhole aria-hidden="true" size={14} />
            Integration pending
        </span>
    );
}
