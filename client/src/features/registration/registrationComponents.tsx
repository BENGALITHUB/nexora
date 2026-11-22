import {
    BriefcaseBusiness,
    Check,
    ChevronDown,
    FileCheck2,
    House,
    MapPin,
    ShieldCheck,
    UploadCloud,
    X,
} from "lucide-react";
import { useRef, useState, type DragEvent, type ReactNode } from "react";

export type RegistrationRole = "customer" | "provider";

type RoleSelectorProps = {
    value: RegistrationRole;
    onChange: (role: RegistrationRole) => void;
};

const roles = [
    {
        value: "customer" as const,
        icon: House,
        eyebrow: "Customer",
        title: "I Need a Service",
        description:
            "Discover skilled professionals and manage your service needs.",
    },
    {
        value: "provider" as const,
        icon: BriefcaseBusiness,
        eyebrow: "Professional",
        title: "I Provide Services",
        description:
            "Showcase your expertise and connect with customers nearby.",
    },
];

export function RoleSelector({ value, onChange }: RoleSelectorProps) {
    return (
        <fieldset>
            <legend className="text-sm font-extrabold text-[#101F30]">
                Choose your account type
            </legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {roles.map((role) => {
                    const Icon = role.icon;
                    const isSelected = value === role.value;

                    return (
                        <label
                            key={role.value}
                            className={`group relative cursor-pointer rounded-[1.4rem] border p-4 transition duration-300 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C6A56B] sm:p-5 ${
                                isSelected
                                    ? "border-[#C6A56B] bg-[#C6A56B]/10 shadow-[0_14px_35px_rgba(16,31,48,0.08)]"
                                    : "border-[#101F30]/10 bg-white hover:-translate-y-0.5 hover:border-[#C6A56B]/70"
                            }`}
                        >
                            <input
                                className="sr-only"
                                type="radio"
                                name="registration-role"
                                value={role.value}
                                checked={isSelected}
                                onChange={() => onChange(role.value)}
                            />
                            <span className="flex items-start gap-3.5">
                                <span
                                    className={`grid size-11 shrink-0 place-items-center rounded-full transition ${
                                        isSelected
                                            ? "bg-[#101F30] text-[#C6A56B]"
                                            : "bg-[#F2EFE9] text-[#697B76] group-hover:text-[#9E7F46]"
                                    }`}
                                >
                                    <Icon aria-hidden="true" size={20} />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[0.7rem] font-extrabold uppercase tracking-[0.16em] text-[#9E7F46]">
                                        {role.eyebrow}
                                    </span>
                                    <span className="mt-1 block text-base font-extrabold text-[#101F30]">
                                        {role.title}
                                    </span>
                                    <span className="mt-1.5 block text-sm leading-5 text-[#697B76]">
                                        {role.description}
                                    </span>
                                </span>
                            </span>
                            {isSelected ? (
                                <span className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-[#C6A56B] text-[#101F30]">
                                    <Check
                                        aria-hidden="true"
                                        size={14}
                                        strokeWidth={3}
                                    />
                                </span>
                            ) : null}
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}

type RegistrationStepperProps = {
    steps: readonly string[];
    currentStep: number;
    onStepSelect: (index: number) => void;
};

export function RegistrationStepper({
    steps,
    currentStep,
    onStepSelect,
}: RegistrationStepperProps) {
    return (
        <nav className="mt-7" aria-label="Registration progress">
            <ol className="grid grid-cols-4 gap-1 sm:gap-2">
                {steps.map((step, index) => {
                    const isComplete = index < currentStep;
                    const isCurrent = index === currentStep;
                    const canVisit = index <= currentStep;

                    return (
                        <li className="relative min-w-0" key={step}>
                            {index > 0 ? (
                                <span
                                    className={`absolute left-[-50%] right-1/2 top-4 h-px ${
                                        index <= currentStep
                                            ? "bg-[#C6A56B]"
                                            : "bg-[#D8D3C9]"
                                    }`}
                                    aria-hidden="true"
                                />
                            ) : null}
                            <button
                                className="relative z-10 flex w-full flex-col items-center text-center focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] disabled:cursor-default"
                                type="button"
                                onClick={() => onStepSelect(index)}
                                disabled={!canVisit}
                                aria-current={isCurrent ? "step" : undefined}
                                aria-label={`${step}${isComplete ? ", completed" : isCurrent ? ", current step" : ", upcoming"}`}
                            >
                                <span
                                    className={`grid size-8 place-items-center rounded-full border text-xs font-extrabold transition ${
                                        isComplete
                                            ? "border-[#C6A56B] bg-[#C6A56B] text-[#101F30]"
                                            : isCurrent
                                              ? "border-[#101F30] bg-[#101F30] text-white shadow-[0_0_0_4px_rgba(198,165,107,0.18)]"
                                              : "border-[#D8D3C9] bg-[#F8F6F1] text-[#83918D]"
                                    }`}
                                >
                                    {isComplete ? (
                                        <Check
                                            aria-hidden="true"
                                            size={14}
                                            strokeWidth={3}
                                        />
                                    ) : (
                                        index + 1
                                    )}
                                </span>
                                <span
                                    className={`mt-2 hidden max-w-[7.5rem] text-[0.7rem] font-bold leading-4 sm:block ${
                                        isCurrent
                                            ? "text-[#101F30]"
                                            : "text-[#697B76]"
                                    }`}
                                >
                                    {step}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>
            <p className="mt-3 text-center text-xs font-bold text-[#697B76] sm:hidden">
                Step {currentStep + 1} of {steps.length}: {steps[currentStep]}
            </p>
        </nav>
    );
}

type FieldShellProps = {
    id: string;
    label: string;
    error?: string;
    hint?: string;
    required?: boolean;
    children: ReactNode;
};

export function FieldShell({
    id,
    label,
    error,
    hint,
    required = false,
    children,
}: FieldShellProps) {
    const descriptionId = `${id}-description`;
    return (
        <div>
            <label
                className="mb-2 block text-sm font-extrabold text-[#101F30]"
                htmlFor={id}
            >
                {label}
                {required ? (
                    <span className="ml-1 text-[#C94A4A]" aria-hidden="true">
                        *
                    </span>
                ) : (
                    <span className="ml-1.5 text-xs font-semibold text-[#83918D]">
                        Optional
                    </span>
                )}
            </label>
            {children}
            {error ? (
                <p
                    className="mt-2 flex items-start gap-2 text-sm font-semibold text-[#A93636]"
                    id={descriptionId}
                    role="alert"
                >
                    <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-[#C94A4A]" />
                    {error}
                </p>
            ) : hint ? (
                <p
                    className="mt-2 text-xs leading-5 text-[#697B76]"
                    id={descriptionId}
                >
                    {hint}
                </p>
            ) : null}
        </div>
    );
}

export const inputClass =
    "min-h-12 w-full rounded-xl border border-[#101F30]/15 bg-white px-4 text-base text-[#101F30] outline-none transition placeholder:text-[#9AA5A1] hover:border-[#101F30]/30 focus:border-[#C6A56B] focus:ring-4 focus:ring-[#C6A56B]/12 aria-[invalid=true]:border-[#C94A4A] aria-[invalid=true]:focus:ring-[#C94A4A]/10";

export const selectClass = `${inputClass} appearance-none pr-11`;

export function SelectChevron() {
    return (
        <ChevronDown
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#697B76]"
            aria-hidden="true"
            size={17}
        />
    );
}

type FileUploadFieldProps = {
    id: string;
    label: string;
    description: string;
    accept: string;
    value?: File;
    error?: string;
    required?: boolean;
    onChange: (file: File | undefined) => void;
};

export function FileUploadField({
    id,
    label,
    description,
    accept,
    value,
    error,
    required = false,
    onChange,
}: FileUploadFieldProps) {
    const [isDragging, setIsDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const acceptDroppedFile = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);
        const file = event.dataTransfer.files.item(0) ?? undefined;
        if (file) onChange(file);
    };

    return (
        <FieldShell
            id={id}
            label={label}
            required={required}
            error={error}
            hint={!error ? description : undefined}
        >
            <div
                className={`relative rounded-[1.25rem] border border-dashed p-4 transition ${
                    isDragging
                        ? "border-[#C6A56B] bg-[#C6A56B]/10"
                        : error
                          ? "border-[#C94A4A] bg-[#C94A4A]/5"
                          : "border-[#101F30]/20 bg-white hover:border-[#C6A56B]"
                }`}
                onDragEnter={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={() => setIsDragging(false)}
                onDrop={acceptDroppedFile}
            >
                <input
                    ref={inputRef}
                    className="sr-only"
                    id={id}
                    type="file"
                    accept={accept}
                    required={required}
                    onChange={(event) =>
                        onChange(event.target.files?.item(0) ?? undefined)
                    }
                    aria-describedby={`${id}-description`}
                    aria-invalid={Boolean(error)}
                />
                {value ? (
                    <div className="flex items-center gap-3">
                        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#16866A]/10 text-[#16866A]">
                            <FileCheck2 aria-hidden="true" size={21} />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-extrabold text-[#101F30]">
                                {value.name}
                            </span>
                            <span className="mt-0.5 block text-xs text-[#697B76]">
                                {(value.size / 1024 / 1024).toFixed(2)} MB ·
                                selected locally, not uploaded
                            </span>
                        </span>
                        <button
                            className="grid size-10 shrink-0 place-items-center rounded-full border border-[#101F30]/10 text-[#697B76] transition hover:border-[#C94A4A]/40 hover:text-[#C94A4A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                            type="button"
                            onClick={() => {
                                onChange(undefined);
                                if (inputRef.current)
                                    inputRef.current.value = "";
                            }}
                            aria-label={`Remove ${value.name}`}
                        >
                            <X aria-hidden="true" size={17} />
                        </button>
                    </div>
                ) : (
                    <label
                        className="flex cursor-pointer items-center gap-3"
                        htmlFor={id}
                    >
                        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#C6A56B]/14 text-[#9E7F46]">
                            <UploadCloud aria-hidden="true" size={21} />
                        </span>
                        <span>
                            <span className="block text-sm font-extrabold text-[#101F30]">
                                Choose a file{" "}
                                <span className="font-semibold text-[#697B76]">
                                    or drag it here
                                </span>
                            </span>
                            <span className="mt-0.5 block text-xs text-[#697B76]">
                                Files remain on this device in preview mode
                            </span>
                        </span>
                    </label>
                )}
            </div>
        </FieldShell>
    );
}

type ReviewItem = { label: string; value: string };

type ReviewSectionProps = {
    title: string;
    items: ReviewItem[];
    onEdit: () => void;
};

export function ReviewSection({ title, items, onEdit }: ReviewSectionProps) {
    return (
        <section className="rounded-[1.4rem] border border-[#101F30]/10 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 border-b border-[#E9E5DD] pb-4">
                <h3 className="text-base font-extrabold text-[#101F30]">
                    {title}
                </h3>
                <button
                    className="rounded-full px-3 py-1.5 text-xs font-extrabold text-[#9E7F46] transition hover:bg-[#C6A56B]/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                    type="button"
                    onClick={onEdit}
                >
                    Edit details
                </button>
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                {items.map((item) => (
                    <div key={item.label}>
                        <dt className="text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-[#83918D]">
                            {item.label}
                        </dt>
                        <dd className="mt-1 break-words text-sm font-bold leading-6 text-[#101F30]">
                            {item.value || "Not provided"}
                        </dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

export function LocationUnavailableCard() {
    return (
        <div className="rounded-[1.25rem] border border-[#C6A56B]/25 bg-[#C6A56B]/8 p-4">
            <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#9E7F46]">
                    <MapPin aria-hidden="true" size={19} />
                </span>
                <div>
                    <p className="text-sm font-extrabold text-[#101F30]">
                        Map pin selection is not connected
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[#697B76]">
                        Enter your address manually. NEXORA will not estimate or
                        store a GPS location without a configured map service
                        and your permission.
                    </p>
                </div>
            </div>
        </div>
    );
}

export function SecurePreviewNotice() {
    return (
        <div
            className="rounded-[1.25rem] border border-[#16866A]/20 bg-[#16866A]/7 p-4"
            role="note"
        >
            <div className="flex items-start gap-3">
                <ShieldCheck
                    className="mt-0.5 shrink-0 text-[#16866A]"
                    aria-hidden="true"
                    size={20}
                />
                <div>
                    <p className="text-sm font-extrabold text-[#101F30]">
                        Private upload integration pending
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[#576561]">
                        Files are validated and held in memory only for this
                        preview. They are never sent to Cloudinary, stored in
                        browser storage, or treated as submitted.
                    </p>
                </div>
            </div>
        </div>
    );
}
