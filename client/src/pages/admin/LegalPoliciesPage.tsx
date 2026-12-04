import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    AlertCircle,
    ArrowDown,
    ArrowUp,
    CheckCircle2,
    FileText,
    HardHat,
    Loader2,
    Plus,
    RefreshCw,
    Save,
    Shield,
    Trash2,
    Users,
} from "lucide-react";
import {
    getPlatformPreferences,
    updatePlatformPreferences,
} from "../../features/admin/adminManagementApi";

export type PolicyDocumentType = "terms" | "privacy";
type AudienceRole = "customer" | "provider";

const POLICY_META: Record<
    PolicyDocumentType,
    {
        title: string;
        subtitle: string;
        fieldKey: "termsAndConditions" | "privacyPolicy";
        addPlaceholder: string;
        emptyNotice: string;
    }
> = {
    terms: {
        title: "Terms & Conditions",
        subtitle:
            "Author point-by-point Terms & Conditions separately for Customers and Service Providers. The first two points appear on registration, with full details viewable via modal.",
        fieldKey: "termsAndConditions",
        addPlaceholder: "Enter a new Terms & Conditions point...",
        emptyNotice:
            "No Terms & Conditions points added yet for this role. Add points one by one below.",
    },
    privacy: {
        title: "Privacy Policy",
        subtitle:
            "Author point-by-point Privacy Policy statements separately for Customers and Service Providers. The first two points appear on registration, with full details viewable via modal.",
        fieldKey: "privacyPolicy",
        addPlaceholder: "Enter a new Privacy Policy point...",
        emptyNotice:
            "No Privacy Policy points added yet for this role. Add points one by one below.",
    },
};

export const LegalPoliciesPage: React.FC<{
    policyType: PolicyDocumentType;
}> = ({ policyType }) => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const meta = POLICY_META[policyType];
    const HeaderIcon = policyType === "terms" ? FileText : Shield;

    const [activeRole, setActiveRole] = useState<AudienceRole>("customer");
    const [pointsByRole, setPointsByRole] = useState<Record<AudienceRole, string[]>>({
        customer: [],
        provider: [],
    });
    const [draftPoint, setDraftPoint] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const loadPolicies = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage(null);
        setSuccessMessage(null);
        try {
            const prefs = await getPlatformPreferences();
            setPointsByRole({
                customer: [...(prefs.legalPolicies?.customer?.[meta.fieldKey] ?? [])],
                provider: [...(prefs.legalPolicies?.provider?.[meta.fieldKey] ?? [])],
            });
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : `Failed to load ${meta.title}.`;
            setErrorMessage(msg);
        } finally {
            setIsLoading(false);
        }
    }, [meta.fieldKey, meta.title]);

    useEffect(() => {
        setDraftPoint("");
        void loadPolicies();
    }, [loadPolicies]);

    const currentPoints = pointsByRole[activeRole];

    const handleAddPoint = () => {
        const trimmed = draftPoint.trim();
        if (!trimmed) return;
        setPointsByRole((prev) => ({
            ...prev,
            [activeRole]: [...prev[activeRole], trimmed],
        }));
        setDraftPoint("");
        setSuccessMessage(null);
    };

    const handleUpdatePoint = (index: number, value: string) => {
        setPointsByRole((prev) => ({
            ...prev,
            [activeRole]: prev[activeRole].map((item, idx) =>
                idx === index ? value : item
            ),
        }));
        setSuccessMessage(null);
    };

    const handleMovePoint = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= currentPoints.length) return;
        setPointsByRole((prev) => {
            const next = [...prev[activeRole]];
            [next[index], next[target]] = [next[target], next[index]];
            return { ...prev, [activeRole]: next };
        });
        setSuccessMessage(null);
    };

    const handleRemovePoint = (index: number) => {
        setPointsByRole((prev) => ({
            ...prev,
            [activeRole]: prev[activeRole].filter((_, idx) => idx !== index),
        }));
        setSuccessMessage(null);
    };

    const handleSave = async () => {
        const sanitizedCustomer = pointsByRole.customer
            .map((p) => p.trim())
            .filter(Boolean);
        const sanitizedProvider = pointsByRole.provider
            .map((p) => p.trim())
            .filter(Boolean);

        setIsSaving(true);
        setErrorMessage(null);
        setSuccessMessage(null);
        try {
            const updated = await updatePlatformPreferences({
                legalPolicies: {
                    customer: { [meta.fieldKey]: sanitizedCustomer },
                    provider: { [meta.fieldKey]: sanitizedProvider },
                },
            });
            if (!updated?.legalPolicies) {
                throw new Error(
                    "Backend server did not return legalPolicies. Please restart the backend server (npm start) so it loads the latest build."
                );
            }
            setPointsByRole({
                customer: [
                    ...(updated.legalPolicies.customer?.[meta.fieldKey] ??
                        sanitizedCustomer),
                ],
                provider: [
                    ...(updated.legalPolicies.provider?.[meta.fieldKey] ??
                        sanitizedProvider),
                ],
            });
            const msg = `${meta.title} saved for Customers and Service Providers.`;
            setSuccessMessage(msg);
            showToast(msg, "success");
        } catch (err: unknown) {
            const msg =
                err instanceof Error
                    ? err.message
                    : `Failed to save ${meta.title}.`;
            setErrorMessage(msg);
            showToast(msg, "error");
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
                <Loader2 className="w-8 h-8 text-[#C6A56B] animate-spin" />
                <span className="text-xs font-semibold text-[#576561] dark:text-[#B3C1BD]">
                    Loading {meta.title}…
                </span>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]">
                        <HeaderIcon className="w-5 h-5" />
                    </span>
                    <div>
                        <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                            {meta.title}
                        </h1>
                        <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                            {meta.subtitle}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => void loadPolicies()}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43] transition-colors"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reload</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSaving}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors disabled:opacity-60"
                    >
                        {isSaving ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Save className="w-4 h-4" />
                        )}
                        <span>{isSaving ? "Saving..." : `Save ${meta.title}`}</span>
                    </button>
                </div>
            </div>

            {errorMessage && (
                <div
                    className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-400 flex items-center gap-2"
                    role="alert"
                >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMessage}</span>
                </div>
            )}

            {successMessage && (
                <div
                    className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2"
                    role="status"
                >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMessage}</span>
                </div>
            )}

            {/* Audience Tabs (Customer vs Provider) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                <button
                    type="button"
                    onClick={() => setActiveRole("customer")}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                        activeRole === "customer"
                            ? "bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] shadow-xs"
                            : "text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43]"
                    }`}
                >
                    <Users className="w-4 h-4" />
                    <span>
                        Customer {meta.title} ({pointsByRole.customer.length})
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveRole("provider")}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                        activeRole === "provider"
                            ? "bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] shadow-xs"
                            : "text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43]"
                    }`}
                >
                    <HardHat className="w-4 h-4" />
                    <span>
                        Provider {meta.title} ({pointsByRole.provider.length})
                    </span>
                </button>
            </div>

            {/* Editor Card */}
            <div className="p-6 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-4">
                    <div>
                        <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                            {activeRole === "customer" ? "Customer" : "Service Provider"}{" "}
                            {meta.title} Points
                        </h2>
                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                            Add points one by one. Points 1 &amp; 2 are highlighted directly on registration; all points open in the full policy view.
                        </p>
                    </div>
                    <span className="inline-flex items-center self-start rounded-full bg-[#C6A56B]/15 px-3 py-1 text-[11px] font-bold text-[#9E7F46] dark:text-[#E0C797]">
                        {currentPoints.length}{" "}
                        {currentPoints.length === 1 ? "Point" : "Points"}
                    </span>
                </div>

                {/* Add Point Bar */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                        type="text"
                        value={draftPoint}
                        onChange={(e) => setDraftPoint(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddPoint();
                            }
                        }}
                        placeholder={meta.addPlaceholder}
                        aria-label={`New ${activeRole} ${meta.title} point`}
                        className="flex-1 px-3.5 py-2.5 text-xs md:text-sm rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                    />
                    <button
                        type="button"
                        onClick={handleAddPoint}
                        disabled={!draftPoint.trim()}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#C6A56B] hover:bg-[#E0C797] text-[#101F30] text-xs font-bold transition-colors disabled:opacity-50"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add Point</span>
                    </button>
                </div>

                {/* Points List */}
                {currentPoints.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-[#E9E5DD] dark:border-[#1E344F] text-center text-xs text-[#83918D]">
                        {meta.emptyNotice}
                    </div>
                ) : (
                    <ol className="space-y-3">
                        {currentPoints.map((point, index) => (
                            <li
                                key={`${activeRole}-${policyType}-${index}`}
                                className="flex items-start gap-3 p-3.5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43]/50"
                            >
                                <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] text-xs font-bold">
                                    {index + 1}
                                </span>

                                <div className="flex-1 min-w-0 space-y-1.5">
                                    <textarea
                                        rows={2}
                                        value={point}
                                        onChange={(e) =>
                                            handleUpdatePoint(index, e.target.value)
                                        }
                                        aria-label={`${activeRole} ${meta.title} point ${index + 1}`}
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden resize-y"
                                    />
                                    {index < 2 && (
                                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E0C797]">
                                            Shown in Registration Preview
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-col sm:flex-row items-center gap-1 shrink-0 pt-0.5">
                                    <button
                                        type="button"
                                        onClick={() => handleMovePoint(index, -1)}
                                        disabled={index === 0}
                                        aria-label={`Move point ${index + 1} up`}
                                        className="p-1.5 rounded-lg text-[#576561] dark:text-[#B3C1BD] hover:bg-white dark:hover:bg-[#101F30] disabled:opacity-30 transition-colors"
                                    >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleMovePoint(index, 1)}
                                        disabled={index === currentPoints.length - 1}
                                        aria-label={`Move point ${index + 1} down`}
                                        className="p-1.5 rounded-lg text-[#576561] dark:text-[#B3C1BD] hover:bg-white dark:hover:bg-[#101F30] disabled:opacity-30 transition-colors"
                                    >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleRemovePoint(index)}
                                        aria-label={`Delete point ${index + 1}`}
                                        className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </div>
    );
};
