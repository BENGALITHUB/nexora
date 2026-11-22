import { zodResolver } from "@hookform/resolvers/zod";
import { Check, CircleAlert, LoaderCircle, PartyPopper } from "lucide-react";
import { useState } from "react";
import { AuthApiError, registerCustomer, sendEmailOtp } from "../auth/authApi";
import { RegistrationEmailVerification } from "../auth/RegistrationEmailVerification";
import {
    useForm,
    useWatch,
    type FieldPath,
    type UseFormRegisterReturn,
} from "react-hook-form";
import {
    FieldShell,
    FileUploadField,
    inputClass,
    LocationUnavailableCard,
    RegistrationStepper,
    ReviewSection,
} from "./registrationComponents";
import {
    customerRegistrationSchema,
    type CustomerRegistrationValues,
} from "./registrationSchemas";

const steps = ["Personal", "Location", "Review"] as const;

const stepFields: readonly (readonly FieldPath<CustomerRegistrationValues>[])[] =
    [
        ["fullName", "mobile", "email", "profilePhoto"],
        ["state", "district", "city", "pinCode", "address"],
        ["termsAccepted", "privacyAcknowledged"],
    ];

type CustomerRegistrationProps = {
    onStatus: (message: string) => void;
};

export function CustomerRegistration({ onStatus }: CustomerRegistrationProps) {
    const [currentStep, setCurrentStep] = useState(0);
    const [isPreviewComplete, setIsPreviewComplete] = useState(false);
    const [pendingRegistration, setPendingRegistration] = useState<{
        values: CustomerRegistrationValues;
        challengeId: string;
        cooldown: number;
    } | null>(null);
    const {
        register,
        control,
        setValue,
        trigger,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<CustomerRegistrationValues>({
        resolver: zodResolver(customerRegistrationSchema),
        mode: "onTouched",
        defaultValues: {
            fullName: "",
            mobile: "",
            email: "",
            profilePhoto: undefined,
            state: "West Bengal",
            district: "",
            city: "",
            pinCode: "",
            address: "",
            termsAccepted: false,
            privacyAcknowledged: false,
        },
    });

    const values = useWatch({ control });

    const goForward = async () => {
        const isValid = await trigger(stepFields[currentStep], {
            shouldFocus: true,
        });
        if (!isValid) {
            onStatus("Please review the highlighted fields before continuing.");
            return;
        }
        setCurrentStep((step) => Math.min(step + 1, steps.length - 1));
        onStatus(`${steps[currentStep]} details saved for this session.`);
    };

    const beginRegistration = async (
        registrationValues: CustomerRegistrationValues
    ) => {
        onStatus("Sending a secure verification code to your email…");
        try {
            const challenge = await sendEmailOtp(
                registrationValues.email,
                "registration"
            );
            setPendingRegistration({
                values: registrationValues,
                challengeId: challenge.challengeId,
                cooldown: challenge.resendAvailableInSeconds,
            });
            onStatus("Verification code sent. It expires in five minutes.");
        } catch (error) {
            onStatus(
                error instanceof AuthApiError
                    ? error.message
                    : "The verification email could not be sent."
            );
        }
    };

    if (isPreviewComplete) {
        return (
            <section
                className="registration-step-enter mt-8 rounded-[1.75rem] border border-[#16866A]/20 bg-white p-6 shadow-[0_22px_60px_rgba(16,31,48,0.08)] sm:p-9"
                aria-labelledby="customer-preview-title"
            >
                <span className="grid size-14 place-items-center rounded-full bg-[#16866A]/10 text-[#16866A]">
                    <PartyPopper aria-hidden="true" size={26} />
                </span>
                <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.18em] text-[#16866A]">
                    Registration complete
                </p>
                <h2
                    className="mt-2 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold leading-tight text-[#101F30]"
                    id="customer-preview-title"
                >
                    Welcome to NEXORA.
                </h2>
                <p className="mt-4 text-base leading-7 text-[#576561]">
                    Your email was verified and your customer account was
                    created securely.
                </p>
                <div className="mt-6 rounded-xl bg-[#F2EFE9] p-4 text-sm leading-6 text-[#576561]">
                    Your email is verified. Your mobile number remains
                    unverified until NEXORA completes a separate mobile OTP
                    flow.
                </div>
                <button
                    className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#101F30] px-6 text-sm font-extrabold text-white transition hover:bg-[#182C43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                    type="button"
                    onClick={() => setIsPreviewComplete(false)}
                >
                    Review my information
                </button>
            </section>
        );
    }

    if (pendingRegistration) {
        return (
            <RegistrationEmailVerification
                email={pendingRegistration.values.email}
                initialChallengeId={pendingRegistration.challengeId}
                initialCooldown={pendingRegistration.cooldown}
                onCancel={() => setPendingRegistration(null)}
                onVerified={async (challengeId) => {
                    await registerCustomer(
                        pendingRegistration.values as unknown as Record<
                            string,
                            unknown
                        >,
                        challengeId
                    );
                    setPendingRegistration(null);
                    setIsPreviewComplete(true);
                    onStatus("Customer account created successfully.");
                }}
            />
        );
    }

    return (
        <form
            className="mt-7"
            noValidate
            onSubmit={handleSubmit(beginRegistration, () =>
                onStatus(
                    "Please review the highlighted fields before continuing."
                )
            )}
        >
            <RegistrationStepper
                steps={steps}
                currentStep={currentStep}
                onStepSelect={(step) => {
                    if (step <= currentStep) setCurrentStep(step);
                }}
            />

            <div className="registration-step-enter mt-8" key={currentStep}>
                {currentStep === 0 ? (
                    <section aria-labelledby="customer-personal-title">
                        <StepHeading
                            eyebrow="Step 01"
                            title="Tell us about yourself."
                            description="We’ll use these details to prepare your customer profile. Mobile verification will be added only after secure OTP integration."
                            id="customer-personal-title"
                        />
                        <div className="mt-7 grid gap-5 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                                <FieldShell
                                    id="customer-full-name"
                                    label="Full Name"
                                    required
                                    error={errors.fullName?.message}
                                >
                                    <input
                                        {...register("fullName")}
                                        className={inputClass}
                                        id="customer-full-name"
                                        type="text"
                                        autoComplete="name"
                                        placeholder="Your full name"
                                        aria-invalid={Boolean(errors.fullName)}
                                        aria-describedby="customer-full-name-description"
                                    />
                                </FieldShell>
                            </div>
                            <FieldShell
                                id="customer-mobile"
                                label="Mobile Number"
                                required
                                error={errors.mobile?.message}
                                hint="Your number will remain unverified until OTP is configured."
                            >
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 border-r border-[#E9E5DD] pr-3 text-sm font-extrabold text-[#101F30]">
                                        +91
                                    </span>
                                    <input
                                        {...register("mobile")}
                                        className={`${inputClass} pl-[4.4rem]`}
                                        id="customer-mobile"
                                        type="tel"
                                        inputMode="numeric"
                                        autoComplete="tel-national"
                                        maxLength={10}
                                        placeholder="98765 43210"
                                        aria-invalid={Boolean(errors.mobile)}
                                        aria-describedby="customer-mobile-description"
                                    />
                                </div>
                            </FieldShell>
                            <FieldShell
                                id="customer-email"
                                label="Email Address"
                                error={errors.email?.message}
                            >
                                <input
                                    {...register("email")}
                                    className={inputClass}
                                    id="customer-email"
                                    type="email"
                                    inputMode="email"
                                    autoComplete="email"
                                    placeholder="you@example.com"
                                    aria-invalid={Boolean(errors.email)}
                                    aria-describedby="customer-email-description"
                                />
                            </FieldShell>
                            <div className="sm:col-span-2">
                                <FileUploadField
                                    id="customer-photo"
                                    label="Profile Photograph"
                                    description="JPG, PNG or WebP, up to 5 MB. Optional."
                                    accept="image/jpeg,image/png,image/webp"
                                    value={values.profilePhoto}
                                    error={errors.profilePhoto?.message}
                                    onChange={(file) =>
                                        setValue("profilePhoto", file, {
                                            shouldValidate: true,
                                            shouldDirty: true,
                                        })
                                    }
                                />
                            </div>
                        </div>
                    </section>
                ) : null}

                {currentStep === 1 ? (
                    <section aria-labelledby="customer-location-title">
                        <StepHeading
                            eyebrow="Step 02"
                            title="Where do you need help?"
                            description="Your location helps NEXORA prepare nearby service discovery once the marketplace API is connected."
                            id="customer-location-title"
                        />
                        <div className="mt-6">
                            <LocationUnavailableCard />
                        </div>
                        <div className="mt-6 grid gap-5 sm:grid-cols-2">
                            <FieldShell
                                id="customer-state"
                                label="State"
                                required
                                error={errors.state?.message}
                            >
                                <input
                                    {...register("state")}
                                    className={inputClass}
                                    id="customer-state"
                                    type="text"
                                    autoComplete="address-level1"
                                    aria-invalid={Boolean(errors.state)}
                                    aria-describedby="customer-state-description"
                                />
                            </FieldShell>
                            <FieldShell
                                id="customer-district"
                                label="District"
                                required
                                error={errors.district?.message}
                            >
                                <input
                                    {...register("district")}
                                    className={inputClass}
                                    id="customer-district"
                                    type="text"
                                    autoComplete="address-level2"
                                    placeholder="e.g. Cooch Behar"
                                    aria-invalid={Boolean(errors.district)}
                                    aria-describedby="customer-district-description"
                                />
                            </FieldShell>
                            <FieldShell
                                id="customer-city"
                                label="City / Town"
                                required
                                error={errors.city?.message}
                            >
                                <input
                                    {...register("city")}
                                    className={inputClass}
                                    id="customer-city"
                                    type="text"
                                    autoComplete="address-level2"
                                    placeholder="e.g. Dinhata"
                                    aria-invalid={Boolean(errors.city)}
                                    aria-describedby="customer-city-description"
                                />
                            </FieldShell>
                            <FieldShell
                                id="customer-pin"
                                label="PIN Code"
                                required
                                error={errors.pinCode?.message}
                            >
                                <input
                                    {...register("pinCode")}
                                    className={inputClass}
                                    id="customer-pin"
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="postal-code"
                                    maxLength={6}
                                    placeholder="736135"
                                    aria-invalid={Boolean(errors.pinCode)}
                                    aria-describedby="customer-pin-description"
                                />
                            </FieldShell>
                            <div className="sm:col-span-2">
                                <FieldShell
                                    id="customer-address"
                                    label="Full Address"
                                    required
                                    error={errors.address?.message}
                                >
                                    <textarea
                                        {...register("address")}
                                        className={`${inputClass} min-h-28 resize-y py-3`}
                                        id="customer-address"
                                        autoComplete="street-address"
                                        placeholder="House number, road, landmark and locality"
                                        aria-invalid={Boolean(errors.address)}
                                        aria-describedby="customer-address-description"
                                    />
                                </FieldShell>
                            </div>
                        </div>
                    </section>
                ) : null}

                {currentStep === 2 ? (
                    <section aria-labelledby="customer-review-title">
                        <StepHeading
                            eyebrow="Step 03"
                            title="Review your details."
                            description="Make sure everything is accurate before validating this registration preview."
                            id="customer-review-title"
                        />
                        <div className="mt-7 space-y-4">
                            <ReviewSection
                                title="Personal information"
                                items={[
                                    {
                                        label: "Full name",
                                        value: values.fullName ?? "",
                                    },
                                    {
                                        label: "Mobile",
                                        value: values.mobile
                                            ? `+91 ${values.mobile}`
                                            : "",
                                    },
                                    {
                                        label: "Email",
                                        value: values.email ?? "",
                                    },
                                    {
                                        label: "Photograph",
                                        value:
                                            values.profilePhoto?.name ??
                                            "Not selected",
                                    },
                                ]}
                                onEdit={() => setCurrentStep(0)}
                            />
                            <ReviewSection
                                title="Location information"
                                items={[
                                    {
                                        label: "Location",
                                        value: [
                                            values.city,
                                            values.district,
                                            values.state,
                                            values.pinCode,
                                        ]
                                            .filter(Boolean)
                                            .join(", "),
                                    },
                                    {
                                        label: "Address",
                                        value: values.address ?? "",
                                    },
                                ]}
                                onEdit={() => setCurrentStep(1)}
                            />
                        </div>
                        <ConsentField
                            id="customer-terms"
                            label="I accept the Terms and Conditions required to prepare this registration."
                            error={errors.termsAccepted?.message}
                            input={register("termsAccepted")}
                        />
                        <ConsentField
                            id="customer-privacy"
                            label="I acknowledge that the Privacy Policy must govern any future collection and processing of my account information."
                            error={errors.privacyAcknowledged?.message}
                            input={register("privacyAcknowledged")}
                        />
                        <div
                            className="mt-5 flex items-start gap-3 rounded-xl border border-[#D58C27]/25 bg-[#D58C27]/8 p-4 text-sm leading-6 text-[#66522E]"
                            role="note"
                        >
                            <CircleAlert
                                className="mt-0.5 shrink-0 text-[#D58C27]"
                                aria-hidden="true"
                                size={19}
                            />
                            This action validates the preview only. It does not
                            create an account or verify your phone number.
                        </div>
                    </section>
                ) : null}
            </div>

            <StepActions
                currentStep={currentStep}
                finalStep={steps.length - 1}
                isSubmitting={isSubmitting}
                onBack={() => setCurrentStep((step) => Math.max(0, step - 1))}
                onNext={goForward}
                finalLabel="Verify email & create account"
            />
        </form>
    );
}

type StepHeadingProps = {
    eyebrow: string;
    title: string;
    description: string;
    id: string;
};

export function StepHeading({
    eyebrow,
    title,
    description,
    id,
}: StepHeadingProps) {
    return (
        <header>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#9E7F46]">
                {eyebrow}
            </p>
            <h2
                className="mt-2 font-['Cormorant_Garamond',Georgia,serif] text-3xl font-semibold leading-tight text-[#101F30] sm:text-4xl"
                id={id}
            >
                {title}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#697B76] sm:text-base sm:leading-7">
                {description}
            </p>
        </header>
    );
}

type ConsentFieldProps = {
    id: string;
    label: string;
    error?: string;
    input: UseFormRegisterReturn;
};

export function ConsentField({ id, label, error, input }: ConsentFieldProps) {
    return (
        <div className="mt-4">
            <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-4 transition ${error ? "border-[#C94A4A]" : "border-[#101F30]/10 hover:border-[#C6A56B]"}`}
                htmlFor={id}
            >
                <input
                    {...input}
                    className="mt-0.5 size-5 shrink-0 accent-[#101F30]"
                    id={id}
                    type="checkbox"
                    aria-invalid={Boolean(error)}
                    aria-describedby={`${id}-error`}
                />
                <span className="text-sm font-semibold leading-6 text-[#101F30]">
                    {label}
                </span>
            </label>
            {error ? (
                <p
                    className="mt-2 text-sm font-semibold text-[#A93636]"
                    id={`${id}-error`}
                    role="alert"
                >
                    {error}
                </p>
            ) : null}
        </div>
    );
}

type StepActionsProps = {
    currentStep: number;
    finalStep: number;
    isSubmitting: boolean;
    onBack: () => void;
    onNext: () => void;
    finalLabel: string;
};

export function StepActions({
    currentStep,
    finalStep,
    isSubmitting,
    onBack,
    onNext,
    finalLabel,
}: StepActionsProps) {
    return (
        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[#101F30]/10 pt-6 sm:flex-row sm:justify-between">
            <button
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#101F30]/20 bg-transparent px-6 text-sm font-extrabold text-[#101F30] transition hover:border-[#C6A56B] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] disabled:cursor-not-allowed disabled:opacity-40"
                type="button"
                onClick={onBack}
                disabled={currentStep === 0}
            >
                Back
            </button>
            {currentStep < finalStep ? (
                <button
                    className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#101F30] px-7 text-sm font-extrabold text-white shadow-[0_12px_30px_rgba(16,31,48,0.16)] transition hover:-translate-y-0.5 hover:bg-[#182C43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                    type="button"
                    onClick={onNext}
                >
                    Continue
                </button>
            ) : (
                <button
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#C6A56B] px-7 text-sm font-extrabold text-[#101F30] shadow-[0_12px_30px_rgba(198,165,107,0.24)] transition hover:-translate-y-0.5 hover:bg-[#E0C797] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101F30] disabled:cursor-wait disabled:opacity-70"
                    type="submit"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? (
                        <LoaderCircle
                            className="animate-spin"
                            aria-hidden="true"
                            size={18}
                        />
                    ) : (
                        <Check aria-hidden="true" size={18} />
                    )}
                    {isSubmitting ? "Validating…" : finalLabel}
                </button>
            )}
        </div>
    );
}
