import React, { useState, useEffect, useCallback } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
    Plus,
    Calendar,
    MapPin,
    Send,
    Users,
    Clock,
    CheckCircle2,
    ShieldCheck,
    Phone,
    Loader2,
    FileDown,
    Eye,
    X,
} from "lucide-react";
import {
    fetchCustomerManpowerRequirements,
    submitCustomerManpowerRequirement,
    confirmCustomerManpowerCompletion,
    cancelCustomerManpowerRequirement,
    downloadManpowerPdf,
    type ManpowerRequirementRecord,
} from "../../features/manpower/manpowerApi";
import type { CustomerProfileData } from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    showToast: (msg: string) => void;
    refreshData: () => Promise<void>;
}

const MANPOWER_CATEGORIES = [
    "General Helper / Labour",
    "Electrician",
    "Plumber",
    "Carpenter",
    "AC Technician",
    "Home Cleaning",
    "Painter",
];

const postRequirementSchema = z.object({
    workTitle: z.string().trim().min(3, "Work title must be at least 3 characters").max(160),
    category: z.string().trim().min(2, "Select a manpower category"),
    description: z.string().trim().min(10, "Describe the scope of work (min 10 characters)").max(2000),
    numWorkers: z.coerce.number().int().min(1, "At least 1 worker required").max(100),
    requiredSkillsText: z.string().optional(),
    address: z.string().trim().min(5, "Enter full work site address").max(300),
    city: z.string().trim().min(2).max(80),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
    latitude: z.string().optional(),
    longitude: z.string().optional(),
    requiredDate: z.string().trim().min(4, "Start date is required"),
    durationDays: z.coerce.number().int().min(1).max(365),
    workingHours: z.string().trim().min(2).max(80),
    dailyWagePerWorker: z.coerce.number().min(100, "Minimum daily wage is ₹100").max(50000),
    budgetEstimated: z.coerce.number().min(100, "Budget must be at least ₹100"),
    specialInstructions: z.string().max(1000).optional(),
});

type PostRequirementFormValues = z.infer<typeof postRequirementSchema>;

function statusBadgeClass(status: string): string {
    if (status === "COMPLETED" || status === "FULFILLED") {
        return "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400";
    }
    if (status === "IN_PROGRESS" || status === "ASSIGNED") {
        return "bg-blue-500/20 text-blue-600 dark:text-blue-400";
    }
    if (status === "APPROVED" || status === "SOURCING" || status === "PARTIALLY_ASSIGNED") {
        return "bg-[#FDF1EC] dark:bg-[#D4AF37]/15 text-[#D6582D] dark:text-[#E2B94B]";
    }
    if (status === "REJECTED" || status === "CANCELLED") {
        return "bg-red-500/15 text-red-600 dark:text-red-400";
    }
    return "bg-amber-500/20 text-amber-600 dark:text-amber-400";
}

export const ManpowerRequirementsPage: React.FC = () => {
    const { profile, showToast, refreshData } = useOutletContext<OutletContextType>();
    const [activeTab, setActiveTab] = useState<"LIST" | "NEW">("LIST");
    const [requirements, setRequirements] = useState<ManpowerRequirementRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedDetail, setSelectedDetail] = useState<ManpowerRequirementRecord | null>(null);
    const [confirmingId, setConfirmingId] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<PostRequirementFormValues>({
        resolver: zodResolver(postRequirementSchema) as any,
        defaultValues: {
            workTitle: "",
            category: "General Helper / Labour",
            description: "",
            numWorkers: 4,
            requiredSkillsText: "",
            address: (profile as any)?.address || "",
            city: (profile as any)?.city || "Dinhata",
            pinCode: "736135",
            latitude: "",
            longitude: "",
            requiredDate: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
            durationDays: 1,
            workingHours: "09:00 AM - 06:00 PM",
            dailyWagePerWorker: 550,
            budgetEstimated: 2200,
            specialInstructions: "",
        },
    });

    const wWorkers = watch("numWorkers");
    const wDays = watch("durationDays");
    const wWage = watch("dailyWagePerWorker");

    useEffect(() => {
        const calc = (Number(wWorkers) || 0) * (Number(wDays) || 0) * (Number(wWage) || 0);
        if (calc > 0) {
            setValue("budgetEstimated", calc, { shouldValidate: true });
        }
    }, [wWorkers, wDays, wWage, setValue]);

    const loadRequirements = useCallback(async () => {
        setLoading(true);
        try {
            const list = await fetchCustomerManpowerRequirements();
            setRequirements(list);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to load requirements.");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        loadRequirements();
    }, [loadRequirements]);

    const handleUseCurrentLocation = () => {
        if (!navigator.geolocation) {
            showToast("Geolocation is not supported by your browser.");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setValue("latitude", pos.coords.latitude.toFixed(6));
                setValue("longitude", pos.coords.longitude.toFixed(6));
                showToast("Site coordinates captured.");
            },
            () => showToast("Unable to fetch GPS coordinates.")
        );
    };

    const onSubmit = async (values: PostRequirementFormValues) => {
        try {
            const requiredSkills = (values.requiredSkillsText || "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);

            const lat = values.latitude ? Number(values.latitude) : undefined;
            const lng = values.longitude ? Number(values.longitude) : undefined;

            const created = await submitCustomerManpowerRequirement({
                workTitle: values.workTitle,
                category: values.category,
                description: values.description,
                numWorkers: values.numWorkers,
                requiredSkills,
                address: values.address,
                city: values.city,
                pinCode: values.pinCode,
                ...(Number.isFinite(lat) && Number.isFinite(lng)
                    ? { latitude: lat, longitude: lng }
                    : {}),
                requiredDate: values.requiredDate,
                durationDays: values.durationDays,
                workingHours: values.workingHours,
                dailyWagePerWorker: values.dailyWagePerWorker,
                budgetEstimated: values.budgetEstimated,
                specialInstructions: values.specialInstructions,
            });

            showToast(
                `Requirement ${created.requirementId} saved and sent for Admin review!`
            );
            reset();
            await loadRequirements();
            await refreshData();
            setActiveTab("LIST");
        } catch (err) {
            showToast(
                err instanceof Error
                    ? err.message
                    : "Could not submit manpower requirement."
            );
        }
    };

    const handleConfirmCompletion = async (requirementId: string) => {
        setConfirmingId(requirementId);
        try {
            await confirmCustomerManpowerCompletion(
                requirementId,
                "Work verified and confirmed complete by customer."
            );
            showToast(`Completion confirmed for ${requirementId}.`);
            await loadRequirements();
            setSelectedDetail(null);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to confirm completion.");
        } finally {
            setConfirmingId(null);
        }
    };

    const handleCancel = async (requirementId: string) => {
        try {
            await cancelCustomerManpowerRequirement(requirementId, "Cancelled by customer.");
            showToast(`Requirement ${requirementId} cancelled.`);
            await loadRequirements();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Unable to cancel requirement.");
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#14231C] dark:text-[#F8FAFC]">
                        Manpower &amp; Group Labour Requirements
                    </h2>
                    <p className="text-xs text-[#64706A] dark:text-[#94A3B8] mt-0.5">
                        Book verified teams of helpers for construction, goods unloading, shifting, and commercial projects
                    </p>
                </div>

                <div className="flex items-center gap-2 p-1 rounded-full bg-white dark:bg-[#131B29] border border-[#E5E3DC] dark:border-[#1E293B]">
                    <button
                        type="button"
                        onClick={() => setActiveTab("LIST")}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                            activeTab === "LIST"
                                ? "bg-[#E06236] text-white shadow-xs"
                                : "text-[#5F6D66] dark:text-[#94A3B8] hover:text-[#14231C] dark:hover:text-white"
                        }`}
                    >
                        My Requirements ({requirements.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("NEW")}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                            activeTab === "NEW"
                                ? "bg-[#E06236] text-white shadow-xs"
                                : "text-[#5F6D66] dark:text-[#94A3B8] hover:text-[#14231C] dark:hover:text-white"
                        }`}
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Post Requirement</span>
                    </button>
                </div>
            </PortalHeaderBanner>

            {/* TAB 1: MY REQUIREMENTS */}
            {activeTab === "LIST" && (
                <div className="space-y-4">
                    {loading ? (
                        <div className="flex items-center justify-center py-14 text-xs text-[#7A857F] gap-2">
                            <Loader2 className="w-5 h-5 animate-spin text-[#E06236]" />
                            <span>Loading your manpower requirements…</span>
                        </div>
                    ) : requirements.length === 0 ? (
                        <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] p-8 text-center space-y-3">
                            <p className="text-sm font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                No manpower requirements posted yet
                            </p>
                            <p className="text-xs text-[#7A857F]">
                                Post a requirement to source verified workers and an assigned field supervisor.
                            </p>
                            <button
                                type="button"
                                onClick={() => setActiveTab("NEW")}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#113122] hover:bg-[#194530] dark:bg-[#E06236] dark:hover:bg-[#CA5329] text-white text-xs font-bold transition"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Post Requirement</span>
                            </button>
                        </div>
                    ) : (
                        requirements.map((req) => (
                            <div
                                key={req.requirementId}
                                className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7E5DE] dark:border-[#1E293B]">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#D6582D] dark:text-[#E2B94B]">
                                            {req.requirementId}
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#113122] text-white">
                                            {req.numWorkers} Workers Needed
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F4F3EF] dark:bg-[#0B111A] text-[#2E3B35] dark:text-[#CBD5E1] border border-[#E7E5DE] dark:border-[#1E293B]">
                                            Assigned: {req.assignedWorkersCount ?? 0}/{req.numWorkers}
                                        </span>
                                    </div>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${statusBadgeClass(req.status)}`}
                                    >
                                        ● {req.status}
                                    </span>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <h3 className="text-sm font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                            {req.workTitle || req.workType}
                                        </h3>
                                        {req.category && (
                                            <span className="text-[11px] font-semibold text-[#D6582D] dark:text-[#E2B94B]">
                                                {req.category}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-[#5F6D66] dark:text-[#94A3B8] mt-1.5 bg-[#FAF9F5] dark:bg-[#0B111A] p-3 rounded-xl border border-[#E7E5DE] dark:border-[#1E293B]">
                                        {req.description}
                                    </p>
                                    {req.rejectionReason && (
                                        <p className="text-xs text-red-600 dark:text-red-400 mt-2 font-semibold">
                                            Rejection Reason: {req.rejectionReason}
                                        </p>
                                    )}
                                    {req.clarificationNote && req.status === "NEEDS_CLARIFICATION" && (
                                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-2 font-semibold">
                                            Admin Clarification Request: {req.clarificationNote}
                                        </p>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#5F6D66] dark:text-[#94A3B8]">
                                    <div className="flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 text-[#E06236] shrink-0" />
                                        <span>{req.address}, {req.city}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Calendar className="w-3.5 h-3.5 text-[#7A857F] shrink-0" />
                                        <span>
                                            {req.requiredDate} ({req.durationDays} day{req.durationDays > 1 ? "s" : ""})
                                        </span>
                                    </div>
                                    <div className="sm:text-right font-extrabold text-[#14231C] dark:text-[#F8FAFC]">
                                        Budget: ₹{req.budgetEstimated?.toLocaleString("en-IN")}
                                    </div>
                                </div>

                                {/* Assigned Field Supervisor */}
                                {req.supervisor?.name && (
                                    <div className="p-3 rounded-xl bg-[#FDF1EC] dark:bg-[#E06236]/10 border border-[#F8E2D7] dark:border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <div className="flex items-center gap-2">
                                            <ShieldCheck className="w-4 h-4 text-[#E06236]" />
                                            <div>
                                                <span className="font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                                    Assigned Field Supervisor: {req.supervisor.name}
                                                </span>
                                                {req.supervisor.responsibilities && (
                                                    <span className="block text-[11px] text-[#5F6D66] dark:text-[#94A3B8]">
                                                        {req.supervisor.responsibilities}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {req.supervisor.phone && (
                                            <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#14231C] dark:text-[#F8FAFC]">
                                                <Phone className="w-3 h-3 text-[#E06236]" />
                                                {req.supervisor.phone}
                                            </span>
                                        )}
                                    </div>
                                )}

                                {/* Actions */}
                                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E5DE] dark:border-[#1E293B]">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedDetail(req)}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E5E3DC] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] hover:bg-[#FAF9F5] dark:hover:bg-[#1C273A]"
                                        >
                                            <Eye className="w-3.5 h-3.5" />
                                            <span>View Details</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                downloadManpowerPdf(req.requirementId, "agreement").catch(
                                                    (e) => showToast(e.message)
                                                )
                                            }
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E5E3DC] dark:border-[#1E293B] text-xs font-semibold text-[#D6582D] dark:text-[#E2B94B] hover:bg-[#FDF1EC] dark:hover:bg-[#E06236]/15"
                                        >
                                            <FileDown className="w-3.5 h-3.5" />
                                            <span>Agreement PDF</span>
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {["IN_PROGRESS", "ASSIGNED", "PARTIALLY_ASSIGNED"].includes(
                                            req.status
                                        ) && (
                                            <button
                                                type="button"
                                                disabled={confirmingId === req.requirementId}
                                                onClick={() =>
                                                    handleConfirmCompletion(req.requirementId)
                                                }
                                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>
                                                    {confirmingId === req.requirementId
                                                        ? "Confirming..."
                                                        : "Confirm Completion"}
                                                </span>
                                            </button>
                                        )}
                                        {!req.dispatchedAt &&
                                            !["COMPLETED", "FULFILLED", "REJECTED", "CANCELLED"].includes(
                                                req.status
                                            ) && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleCancel(req.requirementId)}
                                                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-500/10"
                                                >
                                                    Cancel
                                                </button>
                                            )}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* TAB 2: POST REQUIREMENT (React Hook Form + Zod) */}
            {activeTab === "NEW" && (
                <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-5"
                >
                    <h3 className="text-sm font-extrabold text-[#14231C] dark:text-[#F8FAFC] uppercase tracking-wider border-b border-[#E7E5DE] dark:border-[#1E293B] pb-3">
                        Post New Manpower Requirement
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Work Title *
                            </label>
                            <input
                                {...register("workTitle")}
                                placeholder="e.g. Warehouse Goods Unloading & Stacking"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                            {errors.workTitle && (
                                <p className="text-[11px] text-red-500 mt-1">{errors.workTitle.message}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Manpower Category *
                            </label>
                            <select
                                {...register("category")}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            >
                                {MANPOWER_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                            Work Description *
                        </label>
                        <textarea
                            rows={3}
                            {...register("description")}
                            placeholder="Describe the nature of work, tools/safety requirements, and site conditions..."
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs text-[#14231C] dark:text-[#F8FAFC] outline-none resize-none focus:border-[#E06236]"
                        />
                        {errors.description && (
                            <p className="text-[11px] text-red-500 mt-1">{errors.description.message}</p>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Workers Required *
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={100}
                                {...register("numWorkers")}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                            {errors.numWorkers && (
                                <p className="text-[11px] text-red-500 mt-1">{errors.numWorkers.message}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Daily Wage / Worker (₹) *
                            </label>
                            <input
                                type="number"
                                min={100}
                                {...register("dailyWagePerWorker")}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                            {errors.dailyWagePerWorker && (
                                <p className="text-[11px] text-red-500 mt-1">{errors.dailyWagePerWorker.message}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Estimated Total Budget (₹) *
                            </label>
                            <input
                                type="number"
                                min={100}
                                {...register("budgetEstimated")}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                            {errors.budgetEstimated && (
                                <p className="text-[11px] text-red-500 mt-1">{errors.budgetEstimated.message}</p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Start Date *
                            </label>
                            <input
                                type="date"
                                {...register("requiredDate")}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Duration (Days) *
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={365}
                                {...register("durationDays")}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Working Hours *
                            </label>
                            <input
                                {...register("workingHours")}
                                placeholder="09:00 AM - 06:00 PM"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Work Location / Address *
                            </label>
                            <input
                                {...register("address")}
                                placeholder="Full street / site address"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                            {errors.address && (
                                <p className="text-[11px] text-red-500 mt-1">{errors.address.message}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                PIN Code *
                            </label>
                            <input
                                {...register("pinCode")}
                                maxLength={6}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-mono font-semibold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                            {errors.pinCode && (
                                <p className="text-[11px] text-red-500 mt-1">{errors.pinCode.message}</p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                City / Area *
                            </label>
                            <input
                                {...register("city")}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-semibold text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Required Skills (comma-separated)
                            </label>
                            <input
                                {...register("requiredSkillsText")}
                                placeholder="e.g. Heavy Lifting, Concrete Mixing, Safety Gear"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Latitude (optional)
                            </label>
                            <input
                                {...register("latitude")}
                                placeholder="26.1289"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-mono text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                                Longitude (optional)
                            </label>
                            <input
                                {...register("longitude")}
                                placeholder="89.4685"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-mono text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handleUseCurrentLocation}
                            className="px-4 py-2.5 rounded-xl border border-[#E06236]/50 text-xs font-bold text-[#D6582D] dark:text-[#E2B94B] hover:bg-[#FDF1EC] dark:hover:bg-[#E06236]/15 transition"
                        >
                            Use Current Location
                        </button>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] mb-1.5">
                            Special Instructions (optional)
                        </label>
                        <input
                            {...register("specialInstructions")}
                            placeholder="Any entry gate pass, PPE, or supervisor coordination instructions"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E7E5DE] dark:border-[#1E293B] text-xs text-[#14231C] dark:text-[#F8FAFC] outline-none focus:border-[#E06236]"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-3.5 rounded-xl bg-[#113122] hover:bg-[#194530] dark:bg-[#E06236] dark:hover:bg-[#CA5329] text-white font-bold text-xs transition flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                        {isSubmitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Send className="w-4 h-4" />
                        )}
                        <span>
                            {isSubmitting
                                ? "Submitting to NEXORA Operations..."
                                : "Submit Manpower Requirement"}
                        </span>
                    </button>
                </form>
            )}

            {/* DETAIL MODAL */}
            {selectedDetail && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D14]/70 backdrop-blur-xs">
                    <div className="w-full max-w-lg rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] shadow-xl overflow-hidden max-h-[88vh] flex flex-col">
                        <div className="p-4 border-b border-[#E7E5DE] dark:border-[#1E293B] flex items-center justify-between bg-[#FAF9F5] dark:bg-[#0B111A]">
                            <div>
                                <div className="font-mono text-xs font-bold text-[#E06236]">
                                    {selectedDetail.requirementId}
                                </div>
                                <h3 className="text-sm font-extrabold text-[#14231C] dark:text-[#F8FAFC]">
                                    {selectedDetail.workTitle || selectedDetail.workType}
                                </h3>
                            </div>
                            <button
                                onClick={() => setSelectedDetail(null)}
                                className="p-1.5 rounded-lg text-[#7A857F] hover:text-[#14231C] dark:hover:text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4 text-xs">
                            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A]">
                                <div>
                                    <span className="text-[#7A857F] block">Status</span>
                                    <span className="font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                        {selectedDetail.status}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[#7A857F] block">Working Hours</span>
                                    <span className="font-bold text-[#14231C] dark:text-[#F8FAFC] inline-flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-[#E06236]" />
                                        {selectedDetail.workingHours || "09:00 AM - 06:00 PM"}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[#7A857F] block">Crew Assigned</span>
                                    <span className="font-bold text-[#14231C] dark:text-[#F8FAFC] inline-flex items-center gap-1">
                                        <Users className="w-3 h-3 text-[#E06236]" />
                                        {selectedDetail.assignedWorkersCount ?? 0}/{selectedDetail.numWorkers}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[#7A857F] block">Estimated Budget</span>
                                    <span className="font-bold text-[#D6582D] dark:text-[#E2B94B]">
                                        ₹{selectedDetail.budgetEstimated?.toLocaleString("en-IN")}
                                    </span>
                                </div>
                            </div>

                            {selectedDetail.assignments && selectedDetail.assignments.length > 0 && (
                                <div className="space-y-2">
                                    <h4 className="font-bold uppercase tracking-wider text-[11px] text-[#7A857F]">
                                        Assigned Crew ({selectedDetail.assignments.length})
                                    </h4>
                                    {selectedDetail.assignments.map((a) => (
                                        <div
                                            key={a.assignmentId}
                                            className="p-2.5 rounded-xl border border-[#E7E5DE] dark:border-[#1E293B] flex items-center justify-between"
                                        >
                                            <div>
                                                <div className="font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                                    {a.providerName}
                                                </div>
                                                <div className="text-[11px] text-[#7A857F]">
                                                    {a.category} • {a.assignmentId}
                                                </div>
                                            </div>
                                            <span className="px-2 py-0.5 rounded-full bg-[#FDF1EC] dark:bg-[#D4AF37]/15 text-[#D6582D] dark:text-[#E2B94B] font-bold text-[10px]">
                                                {a.status}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {selectedDetail.history && selectedDetail.history.length > 0 && (
                                <div className="space-y-2">
                                    <h4 className="font-bold uppercase tracking-wider text-[11px] text-[#7A857F]">
                                        Progress &amp; Status Updates
                                    </h4>
                                    <div className="space-y-1.5">
                                        {selectedDetail.history.map((h, i) => (
                                            <div
                                                key={`${h.timestamp}-${i}`}
                                                className="p-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] text-[11px]"
                                            >
                                                <div className="font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                                    {h.previousState} → {h.nextState}
                                                </div>
                                                {h.reason && (
                                                    <div className="text-[#5F6D66] dark:text-[#94A3B8]">
                                                        {h.reason}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManpowerRequirementsPage;
