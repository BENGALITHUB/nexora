import {
    AlertCircle,
    CheckCircle2,
    LoaderCircle,
    RotateCcw,
} from "lucide-react";
import type { ChangeEvent } from "react";
import type {
    FieldErrors,
    Path,
    PathValue,
    UseFormRegister,
    UseFormRegisterReturn,
    UseFormSetValue,
} from "react-hook-form";
import { sanitizePinCodeInput, type PostalPostOffice } from "./postalPinCodeApi";
import {
    FieldShell,
    inputClass,
    selectClass,
    SelectChevron,
} from "./registrationComponents";
import type {
    PinLookupStatus,
    PostalAddressFields,
    PostalFieldKey,
} from "./usePinCodeLookup";

export function buildPostalReviewItem(values: {
    postOffice?: string;
    block?: string;
    division?: string;
    region?: string;
}) {
    if (!values.postOffice && !values.block && !values.division && !values.region) {
        return [];
    }
    return [
        {
            label: "Postal details",
            value: [
                values.postOffice ? `PO: ${values.postOffice}` : "",
                values.block ? `Block: ${values.block}` : "",
                values.division ? `Division: ${values.division}` : "",
                values.region ? `Region: ${values.region}` : "",
            ]
                .filter(Boolean)
                .join(" · "),
        },
    ];
}

export function bindManualPostalEdit(
    reg: UseFormRegisterReturn,
    field: PostalFieldKey,
    onManualEdit: (field: PostalFieldKey, value: string) => void
) {
    return {
        ...reg,
        onChange: (event: ChangeEvent<HTMLInputElement>) => {
            void reg.onChange(event);
            onManualEdit(field, event.target.value);
        },
    };
}

type PinCodeFieldProps<TFieldValues extends PostalAddressFields> = {
    id: string;
    register: UseFormRegister<TFieldValues>;
    setValue: UseFormSetValue<TFieldValues>;
    errors: FieldErrors<TFieldValues>;
    lookupStatus: PinLookupStatus;
    lookupMessage: string | null;
    onRetry: () => void;
};

export function PinCodeField<TFieldValues extends PostalAddressFields>({
    id,
    register,
    setValue,
    errors,
    lookupStatus,
    lookupMessage,
    onRetry,
}: PinCodeFieldProps<TFieldValues>) {
    const pinCodePath = "pinCode" as Path<TFieldValues>;
    const fieldRegistration = register(pinCodePath);
    const schemaError = errors.pinCode?.message as string | undefined;
    const effectiveError =
        schemaError ??
        (lookupStatus === "invalid" ? (lookupMessage ?? undefined) : undefined);

    const handlePinChange = (event: ChangeEvent<HTMLInputElement>) => {
        const sanitized = sanitizePinCodeInput(event.target.value);
        if (event.target.value !== sanitized) {
            event.target.value = sanitized;
        }
        setValue(
            pinCodePath,
            sanitized as PathValue<TFieldValues, Path<TFieldValues>>,
            {
                shouldValidate: sanitized.length === 6 || Boolean(schemaError),
                shouldDirty: true,
            }
        );
    };

    const showStatusIcon = lookupStatus !== "idle";

    return (
        <FieldShell
            id={id}
            label="PIN Code"
            required
            error={effectiveError}
        >
            <div className="relative">
                <input
                    {...fieldRegistration}
                    onChange={handlePinChange}
                    className={`${inputClass} ${showStatusIcon ? "pr-11" : ""} ${
                        lookupStatus === "success" && !effectiveError
                            ? "border-[#16866A] focus:border-[#16866A] focus:ring-[#16866A]/10"
                            : ""
                    }`}
                    id={id}
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={6}
                    placeholder="700152"
                    aria-invalid={Boolean(effectiveError)}
                    aria-describedby={
                        effectiveError ? `${id}-description` : `${id}-status`
                    }
                />
                {lookupStatus === "loading" ? (
                    <span
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9E7F46]"
                        aria-hidden="true"
                    >
                        <LoaderCircle className="animate-spin" size={18} />
                    </span>
                ) : null}
                {lookupStatus === "success" && !effectiveError ? (
                    <span
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#16866A]"
                        aria-hidden="true"
                    >
                        <CheckCircle2 size={18} />
                    </span>
                ) : null}
                {(lookupStatus === "invalid" || lookupStatus === "network_error") ? (
                    <span
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#C94A4A]"
                        aria-hidden="true"
                    >
                        <AlertCircle size={18} />
                    </span>
                ) : null}
            </div>

            {lookupStatus === "loading" ? (
                <p
                    className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#9E7F46]"
                    id={`${id}-status`}
                    role="status"
                    aria-live="polite"
                >
                    <LoaderCircle
                        className="shrink-0 animate-spin"
                        aria-hidden="true"
                        size={13}
                    />
                    <span>{lookupMessage ?? "Looking up postal details…"}</span>
                </p>
            ) : null}

            {lookupStatus === "success" && !effectiveError ? (
                <p
                    className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-[#16866A]"
                    id={`${id}-status`}
                    role="status"
                    aria-live="polite"
                >
                    <CheckCircle2
                        className="mt-0.5 shrink-0"
                        aria-hidden="true"
                        size={13}
                    />
                    <span>{lookupMessage}</span>
                </p>
            ) : null}

            {lookupStatus === "network_error" && !effectiveError ? (
                <div
                    className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C94A4A]/25 bg-[#C94A4A]/6 px-3 py-2 text-xs font-semibold text-[#A93636]"
                    id={`${id}-status`}
                    role="alert"
                >
                    <span className="flex items-start gap-1.5">
                        <AlertCircle
                            className="mt-0.5 shrink-0"
                            aria-hidden="true"
                            size={14}
                        />
                        <span>{lookupMessage}</span>
                    </span>
                    <button
                        className="inline-flex items-center gap-1 rounded-full border border-[#101F30]/15 bg-white px-2.5 py-1 text-[0.7rem] font-extrabold text-[#101F30] transition hover:border-[#C6A56B] hover:text-[#9E7F46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                        type="button"
                        onClick={onRetry}
                    >
                        <RotateCcw aria-hidden="true" size={12} />
                        Retry
                    </button>
                </div>
            ) : null}
        </FieldShell>
    );
}

type PostalMetadataFieldsProps<TFieldValues extends PostalAddressFields> = {
    prefix: string;
    register: UseFormRegister<TFieldValues>;
    errors: FieldErrors<TFieldValues>;
    postOffices: PostalPostOffice[];
    selectedPostOfficeName: string;
    isManualPostOffice: boolean;
    onPostOfficeSelect: (value: string) => void;
    onSwitchToDropdown: () => void;
    onFieldManualEdit: (field: PostalFieldKey, value: string) => void;
};

export function PostalMetadataFields<TFieldValues extends PostalAddressFields>({
    prefix,
    register,
    errors,
    postOffices,
    selectedPostOfficeName,
    isManualPostOffice,
    onPostOfficeSelect,
    onSwitchToDropdown,
    onFieldManualEdit,
}: PostalMetadataFieldsProps<TFieldValues>) {
    const showDropdown = postOffices.length > 1 && !isManualPostOffice;

    const registerEditableField = (field: "postOffice" | "block" | "division" | "region") =>
        bindManualPostalEdit(
            register(field as Path<TFieldValues>),
            field,
            onFieldManualEdit
        );

    return (
        <>
            <FieldShell
                id={`${prefix}-post-office`}
                label="Post Office"
                error={errors.postOffice?.message as string | undefined}
                hint={
                    showDropdown
                        ? `${postOffices.length} post offices available for this PIN code`
                        : undefined
                }
            >
                {showDropdown ? (
                    <div className="relative">
                        <select
                            className={selectClass}
                            id={`${prefix}-post-office`}
                            value={selectedPostOfficeName}
                            onChange={(event) => onPostOfficeSelect(event.target.value)}
                            aria-invalid={Boolean(errors.postOffice)}
                            aria-describedby={`${prefix}-post-office-description`}
                        >
                            {postOffices.map((office, index) => (
                                <option
                                    key={`${office.name}-${office.branchType}-${index}`}
                                    value={office.name}
                                >
                                    {office.name}
                                    {office.branchType ? ` (${office.branchType})` : ""}
                                </option>
                            ))}
                            <option value="__manual__">
                                Other / Enter manually…
                            </option>
                        </select>
                        <SelectChevron />
                    </div>
                ) : (
                    <div>
                        <input
                            {...registerEditableField("postOffice")}
                            className={inputClass}
                            id={`${prefix}-post-office`}
                            type="text"
                            placeholder="Post office name"
                            aria-invalid={Boolean(errors.postOffice)}
                            aria-describedby={
                                errors.postOffice
                                    ? `${prefix}-post-office-description`
                                    : undefined
                            }
                        />
                        {postOffices.length > 1 && isManualPostOffice ? (
                            <button
                                className="mt-1.5 text-xs font-bold text-[#9E7F46] underline decoration-[#C6A56B]/60 underline-offset-2 transition hover:text-[#101F30] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                type="button"
                                onClick={onSwitchToDropdown}
                            >
                                Choose from {postOffices.length} fetched post offices
                            </button>
                        ) : null}
                    </div>
                )}
            </FieldShell>

            <FieldShell
                id={`${prefix}-block`}
                label="Block"
                error={errors.block?.message as string | undefined}
            >
                <input
                    {...registerEditableField("block")}
                    className={inputClass}
                    id={`${prefix}-block`}
                    type="text"
                    placeholder="Block / Taluk (if available)"
                    aria-invalid={Boolean(errors.block)}
                    aria-describedby={
                        errors.block ? `${prefix}-block-description` : undefined
                    }
                />
            </FieldShell>

            <FieldShell
                id={`${prefix}-division`}
                label="Division"
                error={errors.division?.message as string | undefined}
            >
                <input
                    {...registerEditableField("division")}
                    className={inputClass}
                    id={`${prefix}-division`}
                    type="text"
                    placeholder="Postal division (if available)"
                    aria-invalid={Boolean(errors.division)}
                    aria-describedby={
                        errors.division ? `${prefix}-division-description` : undefined
                    }
                />
            </FieldShell>

            <FieldShell
                id={`${prefix}-region`}
                label="Region"
                error={errors.region?.message as string | undefined}
            >
                <input
                    {...registerEditableField("region")}
                    className={inputClass}
                    id={`${prefix}-region`}
                    type="text"
                    placeholder="Postal region (if available)"
                    aria-invalid={Boolean(errors.region)}
                    aria-describedby={
                        errors.region ? `${prefix}-region-description` : undefined
                    }
                />
            </FieldShell>
        </>
    );
}
