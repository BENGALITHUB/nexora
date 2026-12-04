import { Eye, FileText, Shield, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import type {
    RegistrationLegalPolicies,
    RoleLegalPolicySet,
} from "../auth/authApi";

export type PolicyKind = "terms" | "privacy";

export const DEFAULT_REGISTRATION_POLICIES: RegistrationLegalPolicies = {
    customer: {
        termsAndConditions: [
            "Customers must provide accurate personal, contact, and service location details during registration.",
            "Service bookings are subject to local provider availability and confirmed pricing within your selected area.",
            "Cancellations made after the free cancellation window may incur a platform cancellation fee as displayed before booking.",
            "Customers agree to maintain respectful conduct and provide safe working access for assigned service professionals.",
        ],
        privacyPolicy: [
            "NEXORA collects your name, verified email, mobile number, and service address solely to deliver and coordinate requested services.",
            "Your address and contact details are shared only with matched service professionals or assigned supervisors for active bookings.",
            "Payment records, booking history, and support communications are protected using role-based access controls and encrypted transport.",
            "You may request profile updates or account support through the NEXORA customer portal at any time.",
        ],
        updatedAt: null,
    },
    provider: {
        termsAndConditions: [
            "Service providers must submit valid identity documents and accurate trade, skill, and service-area credentials for admin verification.",
            "Provider accounts remain in pending review until KYC and profile checks are approved by a NEXORA administrator.",
            "Providers must honor accepted bookings punctually, uphold service quality standards, and follow platform pricing and settlement rules.",
            "Misrepresentation of credentials, repeated no-shows, or policy violations may result in suspension or removal from the platform.",
        ],
        privacyPolicy: [
            "NEXORA collects provider identity, KYC, bank, and service-location information to verify eligibility and process settlements.",
            "KYC documents are stored securely in restricted access storage and are reviewed strictly by authorized administrators.",
            "Your public profile name, trade skills, ratings, and general service area are visible to customers seeking services.",
            "Contact and payout details are safeguarded against unauthorized disclosure and retained in compliance with operational audit rules.",
        ],
        updatedAt: null,
    },
};

type PolicyCardProps = {
    title: string;
    viewFullLabel: string;
    points: string[];
    checkboxId: string;
    checkboxLabel: string;
    checkboxInput: UseFormRegisterReturn;
    error?: string;
    icon: "terms" | "privacy";
    onViewFull: () => void;
};

function PolicyConsentCard({
    title,
    viewFullLabel,
    points,
    checkboxId,
    checkboxLabel,
    checkboxInput,
    error,
    icon,
    onViewFull,
}: PolicyCardProps) {
    const Icon = icon === "terms" ? FileText : Shield;
    const previewPoints = points.slice(0, 2);

    return (
        <div
            className={`mt-4 rounded-[1.25rem] border bg-white p-4 sm:p-5 transition ${
                error ? "border-[#C94A4A]" : "border-[#101F30]/10"
            }`}
        >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E5DD] pb-3">
                <div className="flex items-center gap-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#C6A56B]/15 text-[#9E7F46]">
                        <Icon aria-hidden="true" size={16} />
                    </span>
                    <h4 className="text-sm font-extrabold text-[#101F30]">
                        {title}
                    </h4>
                </div>
                <button
                    type="button"
                    onClick={onViewFull}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C6A56B]/40 bg-[#FAF8F5] px-3 py-1.5 text-xs font-extrabold text-[#9E7F46] transition hover:border-[#C6A56B] hover:bg-[#C6A56B]/15 hover:text-[#101F30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                >
                    <Eye aria-hidden="true" size={13} />
                    <span>{viewFullLabel}</span>
                </button>
            </div>

            {previewPoints.length > 0 ? (
                <ol className="mt-3 space-y-2 text-xs leading-5 text-[#576561]">
                    {previewPoints.map((point, index) => (
                        <li key={index} className="flex items-start gap-2">
                            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#F2EFE9] text-[0.65rem] font-extrabold text-[#101F30]">
                                {index + 1}
                            </span>
                            <span>{point}</span>
                        </li>
                    ))}
                </ol>
            ) : (
                <p className="mt-3 text-xs text-[#83918D]">
                    No policy points configured yet.
                </p>
            )}

            {points.length > 2 && (
                <p className="mt-2 text-[11px] font-semibold text-[#83918D]">
                    Showing 2 of {points.length} points · Click &ldquo;{viewFullLabel}&rdquo; to read all details.
                </p>
            )}

            <label
                className="mt-3.5 flex cursor-pointer items-start gap-3 rounded-xl border border-[#101F30]/10 bg-[#FAF8F5] p-3.5 transition hover:border-[#C6A56B]"
                htmlFor={checkboxId}
            >
                <input
                    {...checkboxInput}
                    className="mt-0.5 size-5 shrink-0 accent-[#101F30]"
                    id={checkboxId}
                    type="checkbox"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${checkboxId}-error` : undefined}
                />
                <span className="text-sm font-semibold leading-6 text-[#101F30]">
                    {checkboxLabel}
                </span>
            </label>
            {error ? (
                <p
                    className="mt-2 text-sm font-semibold text-[#A93636]"
                    id={`${checkboxId}-error`}
                    role="alert"
                >
                    {error}
                </p>
            ) : null}
        </div>
    );
}

type RegistrationPolicySectionProps = {
    roleLabel: "Customer" | "Service Provider";
    policies: RoleLegalPolicySet;
    termsCheckbox: {
        id: string;
        label: string;
        input: UseFormRegisterReturn;
        error?: string;
    };
    privacyCheckbox: {
        id: string;
        label: string;
        input: UseFormRegisterReturn;
        error?: string;
    };
    onViewPolicy: (type: PolicyKind) => void;
};

export function RegistrationPolicySection({
    roleLabel,
    policies,
    termsCheckbox,
    privacyCheckbox,
    onViewPolicy,
}: RegistrationPolicySectionProps) {
    return (
        <div className="mt-4">
            <PolicyConsentCard
                title={`${roleLabel} Terms & Conditions`}
                viewFullLabel="View full Terms & Conditions"
                points={policies.termsAndConditions}
                checkboxId={termsCheckbox.id}
                checkboxLabel={termsCheckbox.label}
                checkboxInput={termsCheckbox.input}
                error={termsCheckbox.error}
                icon="terms"
                onViewFull={() => onViewPolicy("terms")}
            />
            <PolicyConsentCard
                title={`${roleLabel} Privacy Policy`}
                viewFullLabel="View full Privacy Policy"
                points={policies.privacyPolicy}
                checkboxId={privacyCheckbox.id}
                checkboxLabel={privacyCheckbox.label}
                checkboxInput={privacyCheckbox.input}
                error={privacyCheckbox.error}
                icon="privacy"
                onViewFull={() => onViewPolicy("privacy")}
            />
        </div>
    );
}

type PolicyFullModalProps = {
    isOpen: boolean;
    roleLabel: "Customer" | "Service Provider";
    policyType: PolicyKind;
    points: string[];
    updatedAt?: string | null;
    onClose: () => void;
};

export function PolicyFullModal({
    isOpen,
    roleLabel,
    policyType,
    points,
    updatedAt,
    onClose,
}: PolicyFullModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const title =
        policyType === "terms"
            ? `${roleLabel} Terms & Conditions`
            : `${roleLabel} Privacy Policy`;
    const Icon = policyType === "terms" ? FileText : Shield;

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (isOpen) {
            if (!dialog.open) {
                if (typeof dialog.showModal === "function") {
                    dialog.showModal();
                } else {
                    dialog.setAttribute("open", "");
                }
            }
        } else if (dialog.open) {
            if (typeof dialog.close === "function") {
                dialog.close();
            } else {
                dialog.removeAttribute("open");
            }
        }
    }, [isOpen]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        const handleClose = () => {
            onClose();
        };

        dialog.addEventListener("close", handleClose);

        // Light-dismiss fallback for browsers without <dialog closedby="any">
        let pressedOutside = false;
        const isOutside = (e: PointerEvent) => {
            const rect = dialog.getBoundingClientRect();
            return (
                e.clientX < rect.left ||
                e.clientX > rect.right ||
                e.clientY < rect.top ||
                e.clientY > rect.bottom
            );
        };
        const handlePointerDown = (e: PointerEvent) => {
            pressedOutside = isOutside(e);
        };
        const handlePointerUp = (e: PointerEvent) => {
            if (
                !("closedBy" in HTMLDialogElement.prototype) &&
                pressedOutside &&
                isOutside(e)
            ) {
                if (typeof dialog.close === "function") {
                    dialog.close();
                } else {
                    onClose();
                }
            }
        };

        dialog.addEventListener("pointerdown", handlePointerDown);
        dialog.addEventListener("pointerup", handlePointerUp);

        return () => {
            dialog.removeEventListener("close", handleClose);
            dialog.removeEventListener("pointerdown", handlePointerDown);
            dialog.removeEventListener("pointerup", handlePointerUp);
        };
    }, [onClose]);

    if (!isOpen) {
        return null;
    }

    const formattedDate = updatedAt
        ? new Intl.DateTimeFormat("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
          }).format(new Date(updatedAt))
        : null;

    return (
        <dialog
            ref={dialogRef}
            {...({ closedby: "any" } as Record<string, unknown>)}
            aria-labelledby={titleId}
            className="m-auto w-[min(92vw,42rem)] max-h-[85vh] overflow-hidden rounded-[1.75rem] border border-[#C6A56B]/30 bg-[#F8F6F1] p-0 text-[#101F30] shadow-[0_30px_70px_rgba(10,20,32,0.35)]"
        >
            <div className="flex max-h-[85vh] flex-col">
                <div className="flex items-start justify-between gap-4 border-b border-[#E9E5DD] bg-white px-6 py-5 sm:px-7">
                    <div className="flex items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#C6A56B]/15 text-[#9E7F46]">
                            <Icon aria-hidden="true" size={20} />
                        </span>
                        <div>
                            <p className="text-[0.6875rem] font-extrabold uppercase tracking-[0.18em] text-[#9E7F46]">
                                {roleLabel} Policy Document
                            </p>
                            <h1
                                id={titleId}
                                className="mt-1 font-['Cormorant_Garamond',Georgia,serif] text-2xl sm:text-3xl font-semibold leading-tight text-[#101F30]"
                            >
                                {title}
                            </h1>
                            <p className="mt-1 text-xs text-[#697B76]">
                                {points.length}{" "}
                                {points.length === 1 ? "point" : "points"}
                                {formattedDate ? ` · Updated ${formattedDate}` : ""}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={`Close ${title}`}
                        className="grid size-9 shrink-0 place-items-center rounded-full border border-[#E9E5DD] text-[#576561] transition hover:border-[#C6A56B] hover:text-[#101F30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                    >
                        <X aria-hidden="true" size={18} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-7">
                    {points.length === 0 ? (
                        <p className="rounded-xl border border-[#E9E5DD] bg-white p-5 text-sm text-[#697B76]">
                            No points have been published for this policy yet.
                        </p>
                    ) : (
                        <ol className="space-y-3">
                            {points.map((point, index) => (
                                <li
                                    key={index}
                                    className="flex items-start gap-3 rounded-2xl border border-[#101F30]/10 bg-white p-4 text-sm leading-6 text-[#101F30]"
                                >
                                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#101F30] text-xs font-bold text-white">
                                        {index + 1}
                                    </span>
                                    <span>{point}</span>
                                </li>
                            ))}
                        </ol>
                    )}
                </div>

                <div className="flex justify-end border-t border-[#E9E5DD] bg-white px-6 py-4 sm:px-7">
                    <button
                        type="button"
                        autoFocus
                        onClick={onClose}
                        className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#101F30] px-6 text-sm font-extrabold text-white transition hover:bg-[#182C43] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                    >
                        Close
                    </button>
                </div>
            </div>
        </dialog>
    );
}
