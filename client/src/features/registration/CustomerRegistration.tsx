import { zodResolver } from "@hookform/resolvers/zod";
import { Check, CheckCircle2, LoaderCircle, MapPin, PartyPopper } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import GoogleMapsLocationPicker, {
    type ConfirmedGoogleLocation,
} from "../../components/customer/GoogleMapsLocationPicker";
import {
    AuthApiError,
    registerCustomer,
    type RoleLegalPolicySet,
} from "../auth/authApi";
import {
    DEFAULT_REGISTRATION_POLICIES,
    PolicyFullModal,
    RegistrationPolicySection,
    type PolicyKind,
} from "./RegistrationPolicies";
import { RegistrationEmailVerifier } from "./RegistrationEmailVerifier";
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
    RegistrationStepper,
    ReviewSection,
} from "./registrationComponents";
import {
    customerRegistrationSchema,
    type CustomerRegistrationValues,
} from "./registrationSchemas";
import {
    bindManualPostalEdit,
    buildPostalReviewItem,
    PinCodeField,
    PostalMetadataFields,
} from "./PostalLocationFields";
import { usePinCodeLookup } from "./usePinCodeLookup";

const steps = ["Personal", "Location", "Review"] as const;

const stepFields: readonly (readonly FieldPath<CustomerRegistrationValues>[])[] =
    [
        ["fullName", "mobile", "email", "profilePhoto"],
        [
            "state",
            "district",
            "city",
            "pinCode",
            "postOffice",
            "block",
            "division",
            "region",
            "address",
        ],
        ["termsAccepted", "privacyAcknowledged"],
    ];

type CustomerRegistrationProps = {
    onStatus: (message: string) => void;
    policies?: RoleLegalPolicySet;
    onViewPolicy?: (type: PolicyKind) => void;
};

export function CustomerRegistration({
    onStatus,
    policies = DEFAULT_REGISTRATION_POLICIES.customer,
    onViewPolicy,
}: CustomerRegistrationProps) {
    const [standalonePolicyModal, setStandalonePolicyModal] =
        useState<PolicyKind | null>(null);
    const [currentStep, setCurrentStep] = useState(0);
    const [showMapPicker, setShowMapPicker] = useState(false);
    const [isPreviewComplete, setIsPreviewComplete] = useState(false);
    const [verifiedChallengeId, setVerifiedChallengeId] = useState<string | null>(null);
    const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
    const [isEmailVerified, setIsEmailVerified] = useState(false);
    const [emailVerificationError, setEmailVerificationError] = useState<string | null>(null);
    const [isRegistering, setIsRegistering] = useState(false);

    const {
        register,
        control,
        setValue,
        trigger,
        handleSubmit,
        formState: { errors },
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
            postOffice: "",
            block: "",
            division: "",
            region: "",
            address: "",
            latitude: undefined,
            longitude: undefined,
            termsAccepted: false,
            privacyAcknowledged: false,
        },
    });

    const values = useWatch({ control });
    const pinLookup = usePinCodeLookup({
        pinCode: values.pinCode ?? "",
        setValue,
        onStatus,
    });

    const goForward = async () => {
        const isValid = await trigger(stepFields[currentStep], {
            shouldFocus: true,
        });
        if (!isValid) {
            onStatus("Please review the highlighted fields before continuing.");
            return;
        }

        // Email verification is strictly mandatory before leaving Step 0 (Personal Details)
        if (currentStep === 0) {
            const currentEmail = values.email?.toLowerCase().trim();
            if (!isEmailVerified || !verifiedChallengeId || verifiedEmail !== currentEmail) {
                setEmailVerificationError(
                    "Please click 'Verify Email' and complete verification before continuing."
                );
                onStatus("Email verification is mandatory before proceeding to location details.");
                return;
            }
        }

        setCurrentStep((step) => Math.min(step + 1, steps.length - 1));
        onStatus(`${steps[currentStep]} details saved for this session.`);
    };

    const finalizeRegistration = async (
        registrationValues: CustomerRegistrationValues
    ) => {
        const currentEmail = registrationValues.email.toLowerCase().trim();
        if (!isEmailVerified || !verifiedChallengeId || verifiedEmail !== currentEmail) {
            setCurrentStep(0);
            setEmailVerificationError(
                "Please verify your email address before creating your account."
            );
            onStatus("Email verification is mandatory before creating your account.");
            return;
        }

        setIsRegistering(true);
        onStatus("Creating your NEXORA customer account…");
        try {
            await registerCustomer(
                registrationValues as unknown as Record<string, unknown>,
                verifiedChallengeId
            );
            setIsPreviewComplete(true);
            onStatus("Your NEXORA account has been created successfully. You can now sign in.");
        } catch (error) {
            onStatus(
                error instanceof AuthApiError
                    ? error.message
                    : "Registration could not be completed."
            );
        } finally {
            setIsRegistering(false);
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
                    Your NEXORA customer account is now active! Your login details and temporary password have been sent to your verified email address. You can sign in immediately (you will be prompted to set a new password on your first login).
                </p>
                <div className="mt-6 rounded-xl bg-[#F2EFE9] p-4 text-sm leading-6 text-[#576561]">
                    ✓ Your email is verified. Your mobile number remains
                    unverified until NEXORA completes a separate mobile OTP
                    flow.
                </div>
                <div className="mt-7">
                    <Link
                        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#101F30] px-6 text-sm font-extrabold text-white transition hover:bg-[#182C43] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] shadow-md"
                        to="/login?intent=booking"
                    >
                        Sign in to your account
                    </Link>
                </div>
            </section>
        );
    }

    return (
        <form
            className="mt-7"
            noValidate
            onSubmit={handleSubmit(finalizeRegistration, () =>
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
                            description="We’ll use these details to prepare your customer profile. Mandatory email verification protects your account identity."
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
                                hint="Your number will remain unverified until mobile OTP is configured."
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
                                required
                                error={emailVerificationError || errors.email?.message}
                                hint={
                                    isEmailVerified
                                        ? "Verified via secure Email OTP."
                                        : "Mandatory verification code will be sent to this email."
                                }
                            >
                                <RegistrationEmailVerifier
                                    email={values.email || ""}
                                    onChange={(newVal) => {
                                        setValue("email", newVal, {
                                            shouldValidate: true,
                                            shouldDirty: true,
                                        });
                                        if (emailVerificationError) setEmailVerificationError(null);
                                    }}
                                    isVerified={isEmailVerified}
                                    verifiedChallengeId={verifiedChallengeId}
                                    verifiedEmail={verifiedEmail}
                                    onVerified={(challengeId, verifiedEmailAddr) => {
                                        setVerifiedChallengeId(challengeId);
                                        setVerifiedEmail(verifiedEmailAddr);
                                        setIsEmailVerified(true);
                                        setEmailVerificationError(null);
                                    }}
                                    onInvalidate={() => {
                                        setVerifiedChallengeId(null);
                                        setVerifiedEmail(null);
                                        setIsEmailVerified(false);
                                    }}
                                    error={emailVerificationError || errors.email?.message}
                                    onStatus={onStatus}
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
                            title="Where should we serve you?"
                            description="Confirm your location details so NEXORA can match qualified professionals in your area."
                            id="customer-location-title"
                        />
                        <div className="mt-7 grid gap-5 sm:grid-cols-2">
                            <FieldShell
                                id="customer-state"
                                label="State"
                                required
                                error={errors.state?.message}
                            >
                                <input
                                    {...bindManualPostalEdit(
                                        register("state"),
                                        "state",
                                        pinLookup.markFieldManuallyEdited
                                    )}
                                    className={inputClass}
                                    id="customer-state"
                                    type="text"
                                    autoComplete="address-level1"
                                    placeholder="West Bengal"
                                    aria-invalid={Boolean(errors.state)}
                                    aria-describedby={
                                        errors.state
                                            ? "customer-state-description"
                                            : undefined
                                    }
                                />
                            </FieldShell>
                            <FieldShell
                                id="customer-district"
                                label="District"
                                required
                                error={errors.district?.message}
                            >
                                <input
                                    {...bindManualPostalEdit(
                                        register("district"),
                                        "district",
                                        pinLookup.markFieldManuallyEdited
                                    )}
                                    className={inputClass}
                                    id="customer-district"
                                    type="text"
                                    autoComplete="address-level2"
                                    placeholder="Cooch Behar"
                                    aria-invalid={Boolean(errors.district)}
                                    aria-describedby={
                                        errors.district
                                            ? "customer-district-description"
                                            : undefined
                                    }
                                />
                            </FieldShell>
                            <FieldShell
                                id="customer-city"
                                label="City / Town"
                                required
                                error={errors.city?.message}
                            >
                                <input
                                    {...bindManualPostalEdit(
                                        register("city"),
                                        "city",
                                        pinLookup.markFieldManuallyEdited
                                    )}
                                    className={inputClass}
                                    id="customer-city"
                                    type="text"
                                    autoComplete="address-level2"
                                    placeholder="Dinhata"
                                    aria-invalid={Boolean(errors.city)}
                                    aria-describedby={
                                        errors.city
                                            ? "customer-city-description"
                                            : undefined
                                    }
                                />
                            </FieldShell>
                            <PinCodeField
                                id="customer-pincode"
                                register={register}
                                setValue={setValue}
                                errors={errors}
                                lookupStatus={pinLookup.lookupStatus}
                                lookupMessage={pinLookup.lookupMessage}
                                onRetry={pinLookup.retryLookup}
                            />
                            <PostalMetadataFields
                                prefix="customer"
                                register={register}
                                errors={errors}
                                postOffices={pinLookup.postOffices}
                                selectedPostOfficeName={
                                    pinLookup.selectedPostOfficeName
                                }
                                isManualPostOffice={
                                    pinLookup.isManualPostOffice
                                }
                                onPostOfficeSelect={
                                    pinLookup.handlePostOfficeSelect
                                }
                                onSwitchToDropdown={
                                    pinLookup.switchToPostOfficeDropdown
                                }
                                onFieldManualEdit={
                                    pinLookup.markFieldManuallyEdited
                                }
                            />
                            <div className="sm:col-span-2">
                                <FieldShell
                                    id="customer-address"
                                    label="Full Address"
                                    required
                                    error={errors.address?.message}
                                >
                                    <textarea
                                        {...register("address")}
                                        className={`${inputClass} min-h-24 resize-y py-3`}
                                        id="customer-address"
                                        rows={3}
                                        autoComplete="street-address"
                                        placeholder="Flat, building, street, or landmark"
                                        aria-invalid={Boolean(errors.address)}
                                        aria-describedby={
                                            errors.address
                                                ? "customer-address-description"
                                                : undefined
                                        }
                                    />
                                </FieldShell>
                            </div>
                        </div>
                        <div className="mt-5 rounded-2xl border border-[#101F30]/10 bg-white p-4 sm:p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-extrabold text-[#101F30]">
                                        Pin Location on Map
                                    </h3>
                                    <p className="text-xs text-[#697B76]">
                                        Optionally pin your exact service address on Google Maps for accurate provider matching.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowMapPicker((prev) => !prev)}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#101F30] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#182C43]"
                                >
                                    <MapPin size={14} />
                                    <span>
                                        {showMapPicker
                                            ? "Hide Map Picker"
                                            : typeof values.latitude === "number"
                                              ? "Change Map Pin"
                                              : "Pin Location on Google Maps"}
                                    </span>
                                </button>
                            </div>

                            {typeof values.latitude === "number" &&
                            typeof values.longitude === "number" ? (
                                <div className="rounded-xl bg-[#FAF8F4] border border-[#EAE6DC] px-3.5 py-2 text-xs text-[#101F30] flex flex-wrap items-center justify-between gap-2">
                                    <span>
                                        <strong>Pinned Coordinates:</strong>{" "}
                                        {values.latitude.toFixed(5)}, {values.longitude.toFixed(5)}
                                    </span>
                                    <span className="text-[11px] font-semibold text-[#16866A]">
                                        Map pin connected
                                    </span>
                                </div>
                            ) : null}

                            {showMapPicker ? (
                                <GoogleMapsLocationPicker
                                    initialLatitude={values.latitude}
                                    initialLongitude={values.longitude}
                                    initialAddress={values.address}
                                    initialCity={values.city}
                                    initialPinCode={values.pinCode}
                                    title="Pin Your Service Location"
                                    subtitle="Search or click on the map to set your exact address coordinates."
                                    confirmLabel="Use This Map Pin"
                                    onConfirmLocation={(loc: ConfirmedGoogleLocation) => {
                                        setValue("latitude", loc.latitude, {
                                            shouldDirty: true,
                                        });
                                        setValue("longitude", loc.longitude, {
                                            shouldDirty: true,
                                        });
                                        if (!values.address?.trim() && (loc.formattedAddress || loc.addressLine)) {
                                            setValue("address", loc.formattedAddress || loc.addressLine, {
                                                shouldValidate: true,
                                                shouldDirty: true,
                                            });
                                        }
                                        if (!values.city?.trim() && loc.city) {
                                            setValue("city", loc.city, {
                                                shouldValidate: true,
                                                shouldDirty: true,
                                            });
                                        }
                                        if (!values.pinCode?.trim() && loc.pinCode) {
                                            setValue("pinCode", loc.pinCode, {
                                                shouldValidate: true,
                                                shouldDirty: true,
                                            });
                                        }
                                        setShowMapPicker(false);
                                        onStatus("Map pin location confirmed.");
                                    }}
                                    onClose={() => setShowMapPicker(false)}
                                />
                            ) : null}
                        </div>
                    </section>
                ) : null}

                {currentStep === 2 ? (
                    <section aria-labelledby="customer-review-title">
                        <StepHeading
                            eyebrow="Step 03"
                            title="Review your customer information."
                            description="Confirm your details and acknowledge our policies before your account is created."
                            id="customer-review-title"
                        />
                        <div className="mt-7 grid gap-6">
                            <ReviewSection
                                title="Personal information"
                                items={[
                                    {
                                        label: "Full Name",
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
                                        value: values.email
                                            ? `${values.email} (Verified)`
                                            : "",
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
                                    ...buildPostalReviewItem(values),
                                    {
                                        label: "Address",
                                        value: values.address ?? "",
                                    },
                                ]}
                                onEdit={() => setCurrentStep(1)}
                            />
                        </div>
                        <RegistrationPolicySection
                            roleLabel="Customer"
                            policies={policies}
                            termsCheckbox={{
                                id: "customer-terms",
                                label: "I accept the Terms and Conditions required to prepare this registration.",
                                error: errors.termsAccepted?.message,
                                input: register("termsAccepted"),
                            }}
                            privacyCheckbox={{
                                id: "customer-privacy",
                                label: "I acknowledge that the Privacy Policy must govern any future collection and processing of my account information.",
                                error: errors.privacyAcknowledged?.message,
                                input: register("privacyAcknowledged"),
                            }}
                            onViewPolicy={(type) => {
                                if (onViewPolicy) {
                                    onViewPolicy(type);
                                } else {
                                    setStandalonePolicyModal(type);
                                }
                            }}
                        />
                        {!onViewPolicy ? (
                            <PolicyFullModal
                                isOpen={Boolean(standalonePolicyModal)}
                                roleLabel="Customer"
                                policyType={standalonePolicyModal ?? "terms"}
                                points={
                                    standalonePolicyModal === "privacy"
                                        ? policies.privacyPolicy
                                        : policies.termsAndConditions
                                }
                                updatedAt={policies.updatedAt}
                                onClose={() => setStandalonePolicyModal(null)}
                            />
                        ) : null}
                        <div
                            className="mt-5 flex items-start gap-3 rounded-xl border border-[#16866A]/25 bg-[#16866A]/8 p-4 text-sm leading-6 text-[#16866A]"
                            role="note"
                        >
                            <CheckCircle2
                                className="mt-0.5 shrink-0 text-[#16866A]"
                                aria-hidden="true"
                                size={19}
                            />
                            Your email is verified. Submitting will save your customer account securely in MongoDB.
                        </div>
                    </section>
                ) : null}
            </div>

            <StepActions
                currentStep={currentStep}
                finalStep={steps.length - 1}
                isSubmitting={isRegistering}
                onBack={() => setCurrentStep((step) => Math.max(0, step - 1))}
                onNext={goForward}
                finalLabel="Create Account"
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
                    {isSubmitting ? "Creating Account…" : finalLabel}
                </button>
            )}
        </div>
    );
}
