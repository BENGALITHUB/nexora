import { zodResolver } from "@hookform/resolvers/zod";
import {
    BriefcaseBusiness,
    Check,
    Clock3,
    IndianRupee,
    MapPin,
    Plus,
    ShieldCheck,
    Wrench,
    X,
} from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import GoogleMapsLocationPicker, {
    type ConfirmedGoogleLocation,
} from "../../components/customer/GoogleMapsLocationPicker";
import {
    AuthApiError,
    registerProvider,
    type RoleLegalPolicySet,
} from "../auth/authApi";
import { fetchPublicCatalogue } from "../categories/publicCatalogueApi";
import {
    DEFAULT_REGISTRATION_POLICIES,
    PolicyFullModal,
    RegistrationPolicySection,
    type PolicyKind,
} from "./RegistrationPolicies";
import { RegistrationEmailVerifier } from "./RegistrationEmailVerifier";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { ConsentField, StepActions, StepHeading } from "./CustomerRegistration";
import {
    FieldShell,
    FileUploadField,
    inputClass,
    RegistrationStepper,
    ReviewSection,
    SecurePreviewNotice,
    selectClass,
    SelectChevron,
} from "./registrationComponents";
import {
    identityDocumentValues,
    providerRegistrationSchema,
    serviceCategoryValues,
    type ProviderRegistrationValues,
} from "./registrationSchemas";
import {
    bindManualPostalEdit,
    buildPostalReviewItem,
    PinCodeField,
    PostalMetadataFields,
} from "./PostalLocationFields";
import { usePinCodeLookup } from "./usePinCodeLookup";

const steps = ["Organization", "Services & Area", "Documents", "Review"] as const;

const stepFields: readonly (readonly FieldPath<ProviderRegistrationValues>[])[] =
    [
        [
            "organizationName",
            "authorizedContactPerson",
            "mobile",
            "email",
            "profilePhoto",
            "address",
            "state",
            "district",
            "city",
            "pinCode",
            "postOffice",
            "block",
            "division",
            "region",
        ],
        [
            "serviceCategoryIds",
            "skills",
            "yearsExperience",
            "serviceArea",
            "travelRadiusKm",
            "workingStart",
            "workingEnd",
            "expectedCharges",
            "availability",
        ],
        [
            "identityDocumentType",
            "identityDocument",
            "panNumber",
            "professionalCertificate",
            "bankAccountName",
            "bankAccountNumber",
            "bankIfsc",
        ],
        ["termsAccepted", "privacyAcknowledged", "kycConsent"],
    ];

type ProviderRegistrationProps = {
    onStatus: (message: string) => void;
    policies?: RoleLegalPolicySet;
    onViewPolicy?: (type: PolicyKind) => void;
};

export function ProviderRegistration({
    onStatus,
    policies = DEFAULT_REGISTRATION_POLICIES.provider,
    onViewPolicy,
}: ProviderRegistrationProps) {
    const [standalonePolicyModal, setStandalonePolicyModal] =
        useState<PolicyKind | null>(null);
    const [currentStep, setCurrentStep] = useState(0);
    const [skillDraft, setSkillDraft] = useState("");
    const [isPreviewComplete, setIsPreviewComplete] = useState(false);
    const [verifiedChallengeId, setVerifiedChallengeId] = useState<string | null>(null);
    const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
    const [isEmailVerified, setIsEmailVerified] = useState(false);
    const [emailVerificationError, setEmailVerificationError] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [isRegistering, setIsRegistering] = useState(false);

    const {
        register,
        control,
        setValue,
        trigger,
        handleSubmit,
        formState: { errors },
    } = useForm<ProviderRegistrationValues>({
        resolver: zodResolver(providerRegistrationSchema),
        mode: "onTouched",
        defaultValues: {
            organizationName: "",
            authorizedContactPerson: "",
            mobile: "",
            email: "",
            profilePhoto: undefined,
            address: "",
            state: "West Bengal",
            district: "",
            city: "",
            pinCode: "",
            postOffice: "",
            block: "",
            division: "",
            region: "",
            serviceCategoryIds: [],
            mainCategory: undefined,
            additionalCategories: [],
            workingAddress: "",
            workingPlaceId: "",
            latitude: undefined,
            longitude: undefined,
            travelRadiusKm: 15,
            skills: [],
            yearsExperience: undefined,
            serviceArea: "",
            workingStart: "09:00",
            workingEnd: "18:00",
            expectedCharges: undefined,
            availability: "available",
            identityDocumentType: undefined,
            identityDocument: undefined,
            panNumber: "",
            professionalCertificate: undefined,
            bankAccountName: "",
            bankAccountNumber: "",
            bankIfsc: "",
            termsAccepted: false,
            privacyAcknowledged: false,
            kycConsent: false,
        },
    });

    const values = useWatch({ control });
    const skills = values.skills ?? [];
    const selectedCategoryIds = values.serviceCategoryIds ?? [];
    const additionalCategories = values.additionalCategories ?? [];
    const [showMapPicker, setShowMapPicker] = useState(false);
    const pinLookup = usePinCodeLookup({
        pinCode: values.pinCode ?? "",
        setValue,
        onStatus,
    });

    const [availableCategories, setAvailableCategories] = useState<
        Array<{ id: string; name: string }>
    >(() =>
        serviceCategoryValues.map((name) => ({
            id: `cat-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            name,
        }))
    );

    useEffect(() => {
        let mounted = true;
        fetchPublicCatalogue()
            .then((items) => {
                if (!mounted) return;
                const activeCats = items
                    .filter((cat) => cat.active !== false)
                    .map((cat) => ({ id: cat.id, name: cat.name }));
                if (activeCats.length > 0) {
                    setAvailableCategories(activeCats);
                }
            })
            .catch(() => {
                // Keep initial approved categories if catalogue API is unreachable
            });
        return () => {
            mounted = false;
        };
    }, []);

    const toggleServiceCategory = (category: { id: string; name: string }) => {
        const exists = selectedCategoryIds.includes(category.id);
        const nextIds = exists
            ? selectedCategoryIds.filter((id) => id !== category.id)
            : [...selectedCategoryIds, category.id];
        const nextNames = availableCategories
            .filter((cat) => nextIds.includes(cat.id))
            .map((cat) => cat.name);
        setValue("serviceCategoryIds", nextIds, {
            shouldValidate: true,
            shouldDirty: true,
        });
        setValue("mainCategory", nextNames[0], { shouldDirty: true });
        setValue("additionalCategories", nextNames.slice(1), { shouldDirty: true });
    };

    const handleConfirmGoogleLocation = (loc: ConfirmedGoogleLocation) => {
        setValue("workingAddress", loc.formattedAddress || loc.addressLine, {
            shouldDirty: true,
        });
        setValue("workingPlaceId", loc.placeId || "", { shouldDirty: true });
        setValue("latitude", loc.latitude, { shouldDirty: true });
        setValue("longitude", loc.longitude, { shouldDirty: true });
        if (!values.serviceArea?.trim() && loc.city) {
            setValue("serviceArea", loc.city, {
                shouldValidate: true,
                shouldDirty: true,
            });
        }
        setShowMapPicker(false);
        onStatus("Organization working location and service coverage coordinates confirmed.");
    };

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
                onStatus("Email verification is mandatory before proceeding to professional details.");
                return;
            }
        }

        setCurrentStep((step) => Math.min(step + 1, steps.length - 1));
        onStatus(`${steps[currentStep]} details saved for this session.`);
    };

    const addSkill = () => {
        const skill = skillDraft.trim();
        if (
            !skill ||
            skills.some((item) => item.toLowerCase() === skill.toLowerCase()) ||
            skills.length >= 12
        )
            return;
        setValue("skills", [...skills, skill], {
            shouldValidate: true,
            shouldDirty: true,
        });
        setSkillDraft("");
    };

    const handleSkillKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            addSkill();
        }
    };

    const finalizeRegistration = async (
        registrationValues: ProviderRegistrationValues
    ) => {
        const currentEmail = registrationValues.email.toLowerCase().trim();
        if (!isEmailVerified || !verifiedChallengeId || verifiedEmail !== currentEmail) {
            setCurrentStep(0);
            setEmailVerificationError(
                "Please verify your email address before submitting registration."
            );
            onStatus("Email verification is mandatory before submitting registration.");
            return;
        }

        setIsRegistering(true);
        setSubmitError(null);
        onStatus("Submitting your service provider registration…");
        try {
            const payload: Record<string, unknown> = {
                ...registrationValues,
                fullName: registrationValues.organizationName,
                travelRadiusKm:
                    typeof registrationValues.travelRadiusKm === "number" &&
                    Number.isFinite(registrationValues.travelRadiusKm)
                        ? registrationValues.travelRadiusKm
                        : 15,
                latitude:
                    typeof registrationValues.latitude === "number" &&
                    Number.isFinite(registrationValues.latitude)
                        ? registrationValues.latitude
                        : undefined,
                longitude:
                    typeof registrationValues.longitude === "number" &&
                    Number.isFinite(registrationValues.longitude)
                        ? registrationValues.longitude
                        : undefined,
            };
            await registerProvider(
                payload,
                verifiedChallengeId
            );
            setIsPreviewComplete(true);
            onStatus(
                "Your NEXORA service provider registration has been submitted successfully. Your account is pending verification and approval."
            );
        } catch (error) {
            const message =
                error instanceof AuthApiError
                    ? error.message
                    : "Registration could not be completed.";
            setSubmitError(message);
            onStatus(message);
            if (
                error instanceof AuthApiError &&
                error.code === "REGISTRATION_VERIFICATION_REQUIRED"
            ) {
                setIsEmailVerified(false);
                setVerifiedChallengeId(null);
                setVerifiedEmail(null);
                setEmailVerificationError(message);
                setCurrentStep(0);
            }
        } finally {
            setIsRegistering(false);
        }
    };

    if (isPreviewComplete) {
        return (
            <ProviderPreviewComplete
                onReview={() => setIsPreviewComplete(false)}
            />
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
                    <section aria-labelledby="provider-personal-title">
                        <StepHeading
                            eyebrow="Step 01"
                            title="Register your service organization."
                            description="Provide your company or agency details and authorized contact person. Only verified organizations can register as NEXORA Service Providers."
                            id="provider-personal-title"
                        />
                        <div className="mt-7 grid gap-5 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                                <FieldShell
                                    id="provider-organization-name"
                                    label="Company / Organization Name"
                                    required
                                    error={errors.organizationName?.message}
                                >
                                    <input
                                        {...register("organizationName")}
                                        className={inputClass}
                                        id="provider-organization-name"
                                        type="text"
                                        autoComplete="organization"
                                        placeholder="e.g. ABC Home Services"
                                        aria-invalid={Boolean(errors.organizationName)}
                                        aria-describedby="provider-organization-name-description"
                                    />
                                </FieldShell>
                            </div>
                            <div className="sm:col-span-2">
                                <FieldShell
                                    id="provider-authorized-contact"
                                    label="Authorized Contact Person"
                                    required
                                    error={errors.authorizedContactPerson?.message}
                                    hint="Person responsible for managing this organization's NEXORA account (visible to Admin, not shown as your public business name)."
                                >
                                    <input
                                        {...register("authorizedContactPerson")}
                                        className={inputClass}
                                        id="provider-authorized-contact"
                                        type="text"
                                        autoComplete="name"
                                        placeholder="Full name of authorized representative"
                                        aria-invalid={Boolean(errors.authorizedContactPerson)}
                                        aria-describedby="provider-authorized-contact-description"
                                    />
                                </FieldShell>
                            </div>
                            <FieldShell
                                id="provider-mobile"
                                label="Mobile Number"
                                required
                                error={errors.mobile?.message}
                                hint="OTP verification is not connected yet."
                            >
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 border-r border-[#E9E5DD] pr-3 text-sm font-extrabold text-[#101F30]">
                                        +91
                                    </span>
                                    <input
                                        {...register("mobile")}
                                        className={`${inputClass} pl-[4.4rem]`}
                                        id="provider-mobile"
                                        type="tel"
                                        inputMode="numeric"
                                        autoComplete="tel-national"
                                        maxLength={10}
                                        placeholder="98765 43210"
                                        aria-invalid={Boolean(errors.mobile)}
                                        aria-describedby="provider-mobile-description"
                                    />
                                </div>
                            </FieldShell>
                            <FieldShell
                                id="provider-email"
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
                                    id="provider-photo"
                                    label="Profile Photograph"
                                    description="JPG, PNG or WebP, up to 5 MB."
                                    accept="image/jpeg,image/png,image/webp"
                                    required
                                    value={values.profilePhoto}
                                    error={errors.profilePhoto?.message}
                                    onChange={(file) =>
                                        setValue("profilePhoto", file as File, {
                                            shouldValidate: true,
                                            shouldDirty: true,
                                        })
                                    }
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <FieldShell
                                    id="provider-address"
                                    label="Full Address"
                                    required
                                    error={errors.address?.message}
                                >
                                    <textarea
                                        {...register("address")}
                                        className={`${inputClass} min-h-28 resize-y py-3`}
                                        id="provider-address"
                                        autoComplete="street-address"
                                        placeholder="House number, road, landmark and locality"
                                        aria-invalid={Boolean(errors.address)}
                                        aria-describedby="provider-address-description"
                                    />
                                </FieldShell>
                            </div>
                            <FieldShell
                                id="provider-state"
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
                                    id="provider-state"
                                    type="text"
                                    autoComplete="address-level1"
                                    aria-invalid={Boolean(errors.state)}
                                    aria-describedby="provider-state-description"
                                />
                            </FieldShell>
                            <FieldShell
                                id="provider-district"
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
                                    id="provider-district"
                                    type="text"
                                    autoComplete="address-level2"
                                    placeholder="e.g. Cooch Behar"
                                    aria-invalid={Boolean(errors.district)}
                                    aria-describedby="provider-district-description"
                                />
                            </FieldShell>
                            <FieldShell
                                id="provider-city"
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
                                    id="provider-city"
                                    type="text"
                                    autoComplete="address-level2"
                                    placeholder="e.g. Dinhata"
                                    aria-invalid={Boolean(errors.city)}
                                    aria-describedby="provider-city-description"
                                />
                            </FieldShell>
                            <PinCodeField
                                id="provider-pin"
                                register={register}
                                setValue={setValue}
                                errors={errors}
                                lookupStatus={pinLookup.lookupStatus}
                                lookupMessage={pinLookup.lookupMessage}
                                onRetry={pinLookup.retryLookup}
                            />
                            <PostalMetadataFields
                                prefix="provider"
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
                        </div>
                    </section>
                ) : null}

                {currentStep === 1 ? (
                    <section aria-labelledby="provider-professional-title">
                        <StepHeading
                            eyebrow="Step 02"
                            title="Services offered & coverage area."
                            description="Select all service categories your organization provides and configure your working location and service radius."
                            id="provider-professional-title"
                        />

                        <fieldset className="mt-7">
                            <legend className="text-sm font-extrabold text-[#101F30]">
                                Services Offered{" "}
                                <span className="text-[#C94A4A]">*</span>
                            </legend>
                            <p className="mt-1 text-xs leading-5 text-[#697B76]">
                                Select one or multiple categories from the NEXORA Service Catalogue.
                            </p>
                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                {availableCategories.map((category) => {
                                    const selected = selectedCategoryIds.includes(category.id);
                                    return (
                                        <label
                                            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C6A56B] ${selected ? "border-[#C6A56B] bg-[#C6A56B]/10" : "border-[#101F30]/10 bg-white hover:border-[#C6A56B]/60"}`}
                                            key={category.id}
                                        >
                                            <input
                                                className="sr-only"
                                                type="checkbox"
                                                checked={selected}
                                                onChange={() => toggleServiceCategory(category)}
                                            />
                                            <span
                                                className={`grid size-9 shrink-0 place-items-center rounded-full ${selected ? "bg-[#101F30] text-[#C6A56B]" : "bg-[#F2EFE9] text-[#697B76]"}`}
                                            >
                                                <Wrench
                                                    aria-hidden="true"
                                                    size={17}
                                                />
                                            </span>
                                            <span className="text-sm font-bold text-[#101F30]">
                                                {category.name}
                                            </span>
                                            {selected ? (
                                                <Check
                                                    className="ml-auto text-[#9E7F46]"
                                                    aria-hidden="true"
                                                    size={18}
                                                />
                                            ) : null}
                                        </label>
                                    );
                                })}
                            </div>
                            {errors.serviceCategoryIds?.message ? (
                                <p
                                    className="mt-2 text-sm font-semibold text-[#A93636]"
                                    role="alert"
                                >
                                    {errors.serviceCategoryIds.message}
                                </p>
                            ) : null}
                        </fieldset>

                        <div className="mt-6 rounded-2xl border border-[#101F30]/10 bg-white p-4 sm:p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-extrabold text-[#101F30]">
                                        Working Location &amp; Service Coverage Radius
                                    </h3>
                                    <p className="text-xs text-[#697B76]">
                                        Pin your organization&apos;s operating hub and set your service radius for customer matching.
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
                                              ? "Change Map Location"
                                              : "Pick Location on Google Maps"}
                                    </span>
                                </button>
                            </div>

                            {values.workingAddress || typeof values.latitude === "number" ? (
                                <div className="rounded-xl bg-[#FAF8F4] border border-[#EAE6DC] px-3.5 py-2.5 text-xs text-[#101F30] flex flex-wrap items-center justify-between gap-2">
                                    <span>
                                        <strong>Pinned Hub:</strong>{" "}
                                        {values.workingAddress || `${values.latitude?.toFixed(4)}, ${values.longitude?.toFixed(4)}`}
                                    </span>
                                    <span className="font-mono font-bold text-[#9E7F46]">
                                        Radius: {values.travelRadiusKm ?? 15} km
                                    </span>
                                </div>
                            ) : null}

                            <div className="grid gap-4 sm:grid-cols-2 items-center">
                                <FieldShell
                                    id="provider-travel-radius"
                                    label="Service Coverage Radius (km)"
                                    error={errors.travelRadiusKm?.message}
                                    hint="Customers within this radius can discover and book your organization."
                                >
                                    <input
                                        {...register("travelRadiusKm", {
                                            valueAsNumber: true,
                                        })}
                                        className={inputClass}
                                        id="provider-travel-radius"
                                        type="number"
                                        min={1}
                                        max={200}
                                        placeholder="15"
                                    />
                                </FieldShell>
                            </div>

                            {showMapPicker ? (
                                <GoogleMapsLocationPicker
                                    initialLatitude={values.latitude}
                                    initialLongitude={values.longitude}
                                    initialAddress={values.workingAddress || values.address}
                                    initialCity={values.city}
                                    initialPinCode={values.pinCode}
                                    initialPlaceId={values.workingPlaceId}
                                    coverageRadiusKm={values.travelRadiusKm ?? 15}
                                    title="Select Organization Working Location"
                                    subtitle="Search or click on the map to pin your organization's service center."
                                    confirmLabel="Use This Working Location"
                                    onConfirmLocation={handleConfirmGoogleLocation}
                                    onClose={() => setShowMapPicker(false)}
                                />
                            ) : null}
                        </div>

                        <div className="mt-6">
                            <FieldShell
                                id="provider-skill"
                                label="Professional Skills"
                                required
                                error={errors.skills?.message}
                                hint="Add practical skills such as house wiring, leak repair or deep cleaning."
                            >
                                <div className="flex gap-2">
                                    <input
                                        className={inputClass}
                                        id="provider-skill"
                                        type="text"
                                        value={skillDraft}
                                        onChange={(event) =>
                                            setSkillDraft(event.target.value)
                                        }
                                        onKeyDown={handleSkillKeyDown}
                                        placeholder="Type a skill and press Enter"
                                        maxLength={40}
                                        aria-invalid={Boolean(errors.skills)}
                                        aria-describedby="provider-skill-description"
                                    />
                                    <button
                                        className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#101F30] text-white transition hover:bg-[#182C43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                        type="button"
                                        onClick={addSkill}
                                        aria-label="Add skill"
                                    >
                                        <Plus aria-hidden="true" size={20} />
                                    </button>
                                </div>
                            </FieldShell>
                            {skills.length ? (
                                <ul
                                    className="mt-3 flex flex-wrap gap-2"
                                    aria-label="Added skills"
                                >
                                    {skills.map((skill) => (
                                        <li
                                            className="inline-flex items-center gap-2 rounded-full bg-[#C6A56B]/14 py-2 pl-3 pr-2 text-sm font-bold text-[#101F30]"
                                            key={skill}
                                        >
                                            {skill}
                                            <button
                                                className="grid size-6 place-items-center rounded-full text-[#697B76] hover:bg-white hover:text-[#C94A4A] focus-visible:outline-2 focus-visible:outline-[#C6A56B]"
                                                type="button"
                                                onClick={() =>
                                                    setValue(
                                                        "skills",
                                                        skills.filter(
                                                            (item) =>
                                                                item !== skill
                                                        ),
                                                        {
                                                            shouldValidate: true,
                                                            shouldDirty: true,
                                                        }
                                                    )
                                                }
                                                aria-label={`Remove ${skill}`}
                                            >
                                                <X
                                                    aria-hidden="true"
                                                    size={14}
                                                />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </div>

                        <div className="mt-6 grid gap-5 sm:grid-cols-2">
                            <FieldShell
                                id="provider-experience"
                                label="Years of Experience"
                                required
                                error={errors.yearsExperience?.message}
                            >
                                <input
                                    {...register("yearsExperience", {
                                        valueAsNumber: true,
                                    })}
                                    className={inputClass}
                                    id="provider-experience"
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    max={60}
                                    placeholder="5"
                                    aria-invalid={Boolean(
                                        errors.yearsExperience
                                    )}
                                    aria-describedby="provider-experience-description"
                                />
                            </FieldShell>
                            <FieldShell
                                id="provider-charge"
                                label="Expected Service Charges"
                                required
                                error={errors.expectedCharges?.message}
                                hint="Indicative starting charge in INR; final pricing is not guaranteed."
                            >
                                <div className="relative">
                                    <IndianRupee
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-[#697B76]"
                                        aria-hidden="true"
                                        size={17}
                                    />
                                    <input
                                        {...register("expectedCharges", {
                                            valueAsNumber: true,
                                        })}
                                        className={`${inputClass} pl-11`}
                                        id="provider-charge"
                                        type="number"
                                        inputMode="decimal"
                                        min={0}
                                        step="1"
                                        placeholder="500"
                                        aria-invalid={Boolean(
                                            errors.expectedCharges
                                        )}
                                        aria-describedby="provider-charge-description"
                                    />
                                </div>
                            </FieldShell>
                            <div className="sm:col-span-2">
                                <FieldShell
                                    id="provider-service-area"
                                    label="Service Area"
                                    required
                                    error={errors.serviceArea?.message}
                                    hint="List towns, localities or an approximate service radius. This does not enable GPS tracking."
                                >
                                    <input
                                        {...register("serviceArea")}
                                        className={inputClass}
                                        id="provider-service-area"
                                        type="text"
                                        placeholder="Dinhata town and nearby areas within 10 km"
                                        aria-invalid={Boolean(
                                            errors.serviceArea
                                        )}
                                        aria-describedby="provider-service-area-description"
                                    />
                                </FieldShell>
                            </div>
                            <FieldShell
                                id="provider-start-time"
                                label="Working From"
                                required
                                error={errors.workingStart?.message}
                            >
                                <div className="relative">
                                    <Clock3
                                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#697B76]"
                                        aria-hidden="true"
                                        size={17}
                                    />
                                    <input
                                        {...register("workingStart")}
                                        className={`${inputClass} pl-11`}
                                        id="provider-start-time"
                                        type="time"
                                        aria-invalid={Boolean(
                                            errors.workingStart
                                        )}
                                        aria-describedby="provider-start-time-description"
                                    />
                                </div>
                            </FieldShell>
                            <FieldShell
                                id="provider-end-time"
                                label="Working Until"
                                required
                                error={errors.workingEnd?.message}
                            >
                                <div className="relative">
                                    <Clock3
                                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#697B76]"
                                        aria-hidden="true"
                                        size={17}
                                    />
                                    <input
                                        {...register("workingEnd")}
                                        className={`${inputClass} pl-11`}
                                        id="provider-end-time"
                                        type="time"
                                        aria-invalid={Boolean(
                                            errors.workingEnd
                                        )}
                                        aria-describedby="provider-end-time-description"
                                    />
                                </div>
                            </FieldShell>
                        </div>

                        <fieldset className="mt-6">
                            <legend className="text-sm font-extrabold text-[#101F30]">
                                Current Availability Preference{" "}
                                <span className="text-[#C94A4A]">*</span>
                            </legend>
                            <div className="mt-3 grid gap-2 sm:grid-cols-3">
                                {[
                                    ["available", "Available now"],
                                    ["scheduled", "Scheduled only"],
                                    ["unavailable", "Currently paused"],
                                ].map(([value, label]) => (
                                    <label
                                        className={`cursor-pointer rounded-xl border p-3 text-center text-sm font-bold transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C6A56B] ${values.availability === value ? "border-[#C6A56B] bg-[#C6A56B]/10 text-[#101F30]" : "border-[#101F30]/10 bg-white text-[#697B76]"}`}
                                        key={value}
                                    >
                                        <input
                                            {...register("availability")}
                                            className="sr-only"
                                            type="radio"
                                            value={value}
                                        />
                                        {label}
                                    </label>
                                ))}
                            </div>
                            {errors.availability?.message ? (
                                <p
                                    className="mt-2 text-sm font-semibold text-[#A93636]"
                                    role="alert"
                                >
                                    {errors.availability.message}
                                </p>
                            ) : null}
                        </fieldset>
                    </section>
                ) : null}

                {currentStep === 2 ? (
                    <section aria-labelledby="provider-documents-title">
                        <StepHeading
                            eyebrow="Step 03"
                            title="Prepare verification documents."
                            description="Choose the files you intend to submit securely later. No KYC or bank data leaves this page in preview mode."
                            id="provider-documents-title"
                        />
                        <div className="mt-6">
                            <SecurePreviewNotice />
                        </div>
                        <div className="mt-6 grid gap-5">
                            <FieldShell
                                id="provider-document-type"
                                label="Identity Document Type"
                                required
                                error={errors.identityDocumentType?.message}
                            >
                                <div className="relative">
                                    <select
                                        {...register("identityDocumentType")}
                                        className={selectClass}
                                        id="provider-document-type"
                                        defaultValue=""
                                        aria-invalid={Boolean(
                                            errors.identityDocumentType
                                        )}
                                        aria-describedby="provider-document-type-description"
                                    >
                                        <option value="" disabled>
                                            Select a document type
                                        </option>
                                        {identityDocumentValues.map((type) => (
                                            <option value={type} key={type}>
                                                {type}
                                            </option>
                                        ))}
                                    </select>
                                    <SelectChevron />
                                </div>
                            </FieldShell>
                            <FileUploadField
                                id="provider-identity-document"
                                label="Identity Document"
                                description="JPG, PNG, WebP or PDF, up to 10 MB."
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                required
                                value={values.identityDocument}
                                error={errors.identityDocument?.message}
                                onChange={(file) =>
                                    setValue("identityDocument", file as File, {
                                        shouldValidate: true,
                                        shouldDirty: true,
                                    })
                                }
                            />
                            <FieldShell
                                id="provider-pan"
                                label="PAN Number"
                                error={errors.panNumber?.message}
                                hint="Add only where applicable. Example format: ABCDE1234F."
                            >
                                <input
                                    {...register("panNumber")}
                                    className={`${inputClass} uppercase`}
                                    id="provider-pan"
                                    type="text"
                                    autoComplete="off"
                                    maxLength={10}
                                    placeholder="ABCDE1234F"
                                    aria-invalid={Boolean(errors.panNumber)}
                                    aria-describedby="provider-pan-description"
                                />
                            </FieldShell>
                            <FileUploadField
                                id="provider-certificate"
                                label="Professional Certificate"
                                description="Optional supporting certificate, up to 10 MB."
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                value={values.professionalCertificate}
                                error={errors.professionalCertificate?.message}
                                onChange={(file) =>
                                    setValue("professionalCertificate", file, {
                                        shouldValidate: true,
                                        shouldDirty: true,
                                    })
                                }
                            />
                        </div>

                        <div className="mt-7 rounded-[1.4rem] border border-[#101F30]/10 bg-white p-5 sm:p-6">
                            <div className="flex items-start gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#F2EFE9] text-[#697B76]">
                                    <BriefcaseBusiness
                                        aria-hidden="true"
                                        size={19}
                                    />
                                </span>
                                <div>
                                    <h3 className="text-base font-extrabold text-[#101F30]">
                                        Bank details{" "}
                                        <span className="ml-1 text-xs font-semibold text-[#83918D]">
                                            Optional preparation
                                        </span>
                                    </h3>
                                    <p className="mt-1 text-xs leading-5 text-[#697B76]">
                                        Enter only if applicable. These values
                                        remain in memory and are never submitted
                                        in this preview.
                                    </p>
                                </div>
                            </div>
                            <div className="mt-5 grid gap-5 sm:grid-cols-2">
                                <div className="sm:col-span-2">
                                    <FieldShell
                                        id="provider-account-name"
                                        label="Account Holder Name"
                                        error={errors.bankAccountName?.message}
                                    >
                                        <input
                                            {...register("bankAccountName")}
                                            className={inputClass}
                                            id="provider-account-name"
                                            type="text"
                                            autoComplete="off"
                                            placeholder="Name as shown on bank account"
                                            aria-invalid={Boolean(
                                                errors.bankAccountName
                                            )}
                                            aria-describedby="provider-account-name-description"
                                        />
                                    </FieldShell>
                                </div>
                                <FieldShell
                                    id="provider-account-number"
                                    label="Account Number"
                                    error={errors.bankAccountNumber?.message}
                                >
                                    <input
                                        {...register("bankAccountNumber")}
                                        className={inputClass}
                                        id="provider-account-number"
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="off"
                                        maxLength={18}
                                        placeholder="••••••••••••"
                                        aria-invalid={Boolean(
                                            errors.bankAccountNumber
                                        )}
                                        aria-describedby="provider-account-number-description"
                                    />
                                </FieldShell>
                                <FieldShell
                                    id="provider-ifsc"
                                    label="IFSC Code"
                                    error={errors.bankIfsc?.message}
                                >
                                    <input
                                        {...register("bankIfsc")}
                                        className={`${inputClass} uppercase`}
                                        id="provider-ifsc"
                                        type="text"
                                        autoComplete="off"
                                        maxLength={11}
                                        placeholder="SBIN0000001"
                                        aria-invalid={Boolean(errors.bankIfsc)}
                                        aria-describedby="provider-ifsc-description"
                                    />
                                </FieldShell>
                            </div>
                        </div>
                    </section>
                ) : null}

                {currentStep === 3 ? (
                    <section aria-labelledby="provider-review-title">
                        <StepHeading
                            eyebrow="Step 04"
                            title="Review your application."
                            description="Check the information prepared for the future verification workflow. Nothing will be uploaded or saved today."
                            id="provider-review-title"
                        />
                        <div className="mt-7 space-y-4">
                            <ReviewSection
                                title="Organization information"
                                items={[
                                    {
                                        label: "Company / Organization",
                                        value: values.organizationName ?? "",
                                    },
                                    {
                                        label: "Authorized Contact",
                                        value: values.authorizedContactPerson ?? "",
                                    },
                                    {
                                        label: "Mobile",
                                        value: values.mobile
                                            ? `+91 ${values.mobile}`
                                            : "",
                                    },
                                    {
                                        label: "Business Email",
                                        value: values.email ?? "",
                                    },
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
                                ]}
                                onEdit={() => setCurrentStep(0)}
                            />
                            <ReviewSection
                                title="Services & coverage area"
                                items={[
                                    {
                                        label: "Services offered",
                                        value: [
                                            values.mainCategory,
                                            ...additionalCategories,
                                        ]
                                            .filter(Boolean)
                                            .join(", "),
                                    },
                                    {
                                        label: "Coverage radius",
                                        value: `${values.travelRadiusKm ?? 15} km`,
                                    },
                                    {
                                        label: "Working hub",
                                        value:
                                            values.workingAddress ||
                                            values.serviceArea ||
                                            "",
                                    },
                                    {
                                        label: "Skills",
                                        value: skills.join(", "),
                                    },
                                    {
                                        label: "Experience",
                                        value: Number.isFinite(
                                            values.yearsExperience
                                        )
                                            ? `${values.yearsExperience} years`
                                            : "",
                                    },
                                    {
                                        label: "Service area",
                                        value: values.serviceArea ?? "",
                                    },
                                    {
                                        label: "Working hours",
                                        value: `${values.workingStart} – ${values.workingEnd}`,
                                    },
                                    {
                                        label: "Expected charge",
                                        value: Number.isFinite(
                                            values.expectedCharges
                                        )
                                            ? `₹${values.expectedCharges}`
                                            : "",
                                    },
                                    {
                                        label: "Availability",
                                        value: values.availability ?? "",
                                    },
                                ]}
                                onEdit={() => setCurrentStep(1)}
                            />
                            <ReviewSection
                                title="Document preparation"
                                items={[
                                    {
                                        label: "Identity type",
                                        value:
                                            values.identityDocumentType ?? "",
                                    },
                                    {
                                        label: "Identity document",
                                        value:
                                            values.identityDocument?.name ??
                                            "Not selected",
                                    },
                                    {
                                        label: "PAN",
                                        value: values.panNumber
                                            ? `${values.panNumber.slice(0, 3)}••••${values.panNumber.slice(-2)}`
                                            : "Not provided",
                                    },
                                    {
                                        label: "Certificate",
                                        value:
                                            values.professionalCertificate
                                                ?.name ?? "Not selected",
                                    },
                                    {
                                        label: "Bank details",
                                        value: values.bankAccountNumber
                                            ? "Prepared locally (masked)"
                                            : "Not provided",
                                    },
                                ]}
                                onEdit={() => setCurrentStep(2)}
                            />
                        </div>
                        <RegistrationPolicySection
                            roleLabel="Service Provider"
                            policies={policies}
                            termsCheckbox={{
                                id: "provider-terms",
                                label: "I accept the Terms and Conditions required to prepare this provider registration.",
                                error: errors.termsAccepted?.message,
                                input: register("termsAccepted"),
                            }}
                            privacyCheckbox={{
                                id: "provider-privacy",
                                label: "I acknowledge that the Privacy Policy must govern any future collection and processing of my provider account information.",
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
                                roleLabel="Service Provider"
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
                        <ConsentField
                            id="provider-kyc-consent"
                            label="I understand that identity documents require secure submission and Admin review before a provider can become Verified or Active."
                            error={errors.kycConsent?.message}
                            input={register("kycConsent")}
                        />
                        <div
                            className="mt-5 flex items-start gap-3 rounded-xl border border-[#16866A]/25 bg-[#16866A]/8 p-4 text-sm leading-6 text-[#16866A]"
                            role="note"
                        >
                            <ShieldCheck
                                className="mt-0.5 shrink-0 text-[#16866A]"
                                aria-hidden="true"
                                size={19}
                            />
                            Your email is verified. Submitting registration will securely upload your credentials and submit your provider profile for administrator review.
                        </div>
                    </section>
                ) : null}
            </div>

            {submitError ? (
                <div
                    className="mt-5 rounded-xl border border-[#C0362C]/25 bg-[#C0362C]/8 p-4 text-sm font-semibold text-[#C0362C]"
                    role="alert"
                >
                    {submitError}
                </div>
            ) : null}

            <StepActions
                currentStep={currentStep}
                finalStep={steps.length - 1}
                isSubmitting={isRegistering}
                onBack={() => setCurrentStep((step) => Math.max(0, step - 1))}
                onNext={goForward}
                finalLabel="Submit Registration"
            />
        </form>
    );
}

function ProviderPreviewComplete({ onReview: _onReview }: { onReview: () => void }) {
    const workflow = ["Pending", "Under Review", "Verified", "Active"];
    return (
        <section
            className="registration-step-enter mt-8 rounded-[1.75rem] border border-[#16866A]/20 bg-white p-6 shadow-[0_22px_60px_rgba(16,31,48,0.08)] sm:p-9"
            aria-labelledby="provider-preview-title"
        >
            <span className="grid size-14 place-items-center rounded-full bg-[#16866A]/10 text-[#16866A]">
                <ShieldCheck aria-hidden="true" size={27} />
            </span>
            <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.18em] text-[#16866A]">
                Registration submitted
            </p>
            <h2
                className="mt-2 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold leading-tight text-[#101F30]"
                id="provider-preview-title"
            >
                Your profile is under review.
            </h2>
            <p className="mt-4 text-base leading-7 text-[#576561]">
                Your NEXORA service provider registration has been submitted successfully. Your account is pending verification and approval.
            </p>
            <div className="mt-7 rounded-[1.25rem] bg-[#F2EFE9] p-5">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#697B76]">
                    Approval workflow
                </p>
                <ol
                    className="mt-4 grid grid-cols-4 gap-2"
                    aria-label="Provider approval workflow"
                >
                    {workflow.map((stage, index) => (
                        <li className="relative text-center" key={stage}>
                            {index > 0 ? (
                                <span
                                    className="absolute -left-1/2 right-1/2 top-3 h-px bg-[#C6A56B]/50"
                                    aria-hidden="true"
                                />
                            ) : null}
                            <span
                                className={`relative z-10 mx-auto grid size-6 place-items-center rounded-full text-[0.65rem] font-extrabold ${index === 0 ? "bg-[#C6A56B] text-[#101F30]" : "border border-[#C6A56B]/60 bg-[#F8F6F1] text-[#697B76]"}`}
                            >
                                {index + 1}
                            </span>
                            <span className="mt-2 block text-[0.65rem] font-extrabold leading-4 text-[#101F30] sm:text-xs">
                                {stage}
                            </span>
                        </li>
                    ))}
                </ol>
                <p className="mt-4 text-xs leading-5 text-[#697B76]">
                    Your account is currently in <strong>Pending</strong> status. An administrator will review your credentials before advancing your account to Verified and Active status.
                </p>
            </div>
            <div className="mt-7">
                <Link
                    to="/login"
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#101F30] px-6 text-sm font-extrabold text-white transition hover:bg-[#182C43] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] shadow-md"
                >
                    Sign in to your account
                </Link>
            </div>
        </section>
    );
}
