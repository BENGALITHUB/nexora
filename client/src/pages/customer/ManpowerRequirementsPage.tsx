import React, { useState, useEffect, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Plus,
    Calendar,
    MapPin,
    Send,
    HardHat,
    AlertCircle,
    RefreshCw,
} from "lucide-react";
import {
    getManpowerRequirements,
    createManpowerRequirement,
    formatDisplayDate,
    type ManpowerRequirementItem,
    type CustomerProfileData,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    showToast: (msg: string) => void;
    refreshData: () => Promise<void>;
}

function todayIsoDate(): string {
    return new Date().toISOString().split("T")[0];
}

export const ManpowerRequirementsPage: React.FC = () => {
    const { profile, showToast, refreshData } = useOutletContext<OutletContextType>();
    const [activeTab, setActiveTab] = useState<"LIST" | "NEW">("LIST");
    const [requirements, setRequirements] = useState<ManpowerRequirementItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const [workType, setWorkType] = useState("Construction Helpers (Roof / Concrete Casting)");
    const [numWorkers, setNumWorkers] = useState(4);
    const [description, setDescription] = useState("");
    const [address, setAddress] = useState(profile.location.address || "");
    const [pinCode, setPinCode] = useState(profile.location.pinCode || "");
    const [requiredDate, setRequiredDate] = useState(todayIsoDate());
    const [durationDays, setDurationDays] = useState(1);
    const [budgetEstimated, setBudgetEstimated] = useState(2400);
    const [submitting, setSubmitting] = useState(false);

    const loadRequirements = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const list = await getManpowerRequirements();
            setRequirements(list);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load manpower requirements."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadRequirements();
    }, [loadRequirements]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitError(null);
        setSubmitting(true);
        try {
            const newReq = await createManpowerRequirement({
                workType,
                numWorkers: Number(numWorkers),
                description,
                address,
                city: profile.location.city || undefined,
                pinCode,
                requiredDate,
                durationDays: Number(durationDays),
                budgetEstimated: Number(budgetEstimated),
            });
            showToast(
                `Manpower requirement ${newReq.requirementId} submitted! Admin operations will review.`
            );
            await refreshData();
            await loadRequirements();
            setActiveTab("LIST");
            setDescription("");
        } catch (err) {
            setSubmitError(
                err instanceof Error ? err.message : "Failed to submit manpower requirement."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Manpower & Group Labour Requirements
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Book teams of helpers for construction, goods unloading, house shifting, and farm work
                    </p>
                </div>

                <div className="flex items-center gap-2 p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                    <button
                        type="button"
                        onClick={() => setActiveTab("LIST")}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                            activeTab === "LIST"
                                ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                : "text-[#576561] dark:text-[#83918D]"
                        }`}
                    >
                        My Requirements ({requirements.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("NEW")}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                            activeTab === "NEW"
                                ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                : "text-[#576561] dark:text-[#83918D]"
                        }`}
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Post Requirement</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadRequirements()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {activeTab === "LIST" && (
                <div className="space-y-4">
                    {loading ? (
                        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#83918D]">
                            Loading manpower requirements…
                        </div>
                    ) : requirements.length === 0 ? (
                        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                            <HardHat className="w-10 h-10 mx-auto mb-3 text-[#C6A56B]" />
                            <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                No Manpower Requirements Yet
                            </h3>
                            <p className="text-xs text-[#83918D] mt-1 mb-4">
                                Need a team of helpers for construction, shifting, or unloading? Post your requirement.
                            </p>
                            <button
                                type="button"
                                onClick={() => setActiveTab("NEW")}
                                className="px-5 py-2.5 rounded-xl bg-[#C6A56B] text-[#0A1420] text-xs font-black"
                            >
                                Post Manpower Requirement
                            </button>
                        </div>
                    ) : (
                        requirements.map((req) => (
                            <div
                                key={req.id}
                                className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                            {req.requirementId}
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#182C43] text-[#C6A56B]">
                                            {req.numWorkers} Workers Needed
                                        </span>
                                    </div>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                            req.status === "FULFILLED"
                                                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                                : req.status === "IN_PROGRESS"
                                                ? "bg-blue-500/20 text-blue-600 dark:text-blue-400"
                                                : "bg-amber-500/20 text-amber-500"
                                        }`}
                                    >
                                        ● {req.status.replace(/_/g, " ")}
                                    </span>
                                </div>

                                <div>
                                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {req.workType}
                                    </h3>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1 bg-[#F8F6F1] dark:bg-[#0A1420] p-3 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                                        "{req.description}"
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#576561] dark:text-[#83918D]">
                                    <div className="flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                        <span className="truncate">{req.address}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Calendar className="w-3.5 h-3.5 text-[#83918D] shrink-0" />
                                        <span>
                                            Date: {formatDisplayDate(req.requiredDate)} ({req.durationDays}{" "}
                                            {req.durationDays === 1 ? "day" : "days"})
                                        </span>
                                    </div>
                                    <div className="sm:text-right font-black text-[#101F30] dark:text-[#F8F6F1]">
                                        Budget: ₹{req.budgetEstimated}
                                    </div>
                                </div>

                                {req.assignedSupervisor && (
                                    <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between text-xs">
                                        <div>
                                            <p className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                Assigned Field Supervisor: {req.assignedSupervisor}
                                            </p>
                                            <p className="text-[11px] text-[#83918D]">
                                                Coordinates arrival, group check-in, and equipment at site
                                            </p>
                                        </div>
                                        <span className="px-2 py-1 rounded-lg bg-blue-600 text-white font-bold text-[11px]">
                                            Assigned
                                        </span>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            )}

            {activeTab === "NEW" && (
                <form
                    onSubmit={handleSubmit}
                    className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4"
                >
                    <div className="border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Request Group Labour / Helpers
                        </h3>
                        <p className="text-xs text-[#83918D]">
                            Our operations desk coordinates verified labour teams for your site
                        </p>
                    </div>

                    {submitError && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
                            {submitError}
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Type of Labour / Work
                            </label>
                            <select
                                value={workType}
                                onChange={(e) => setWorkType(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            >
                                <option value="Construction Helpers (Roof / Concrete Casting)">
                                    Construction Helpers (Roof / Concrete Casting)
                                </option>
                                <option value="Warehouse / Truck Goods Unloading">
                                    Warehouse / Truck Goods Unloading
                                </option>
                                <option value="House Shifting & Furniture Movers">
                                    House Shifting & Furniture Movers
                                </option>
                                <option value="Agriculture & Field Soil Levelling">
                                    Agriculture & Field Soil Levelling
                                </option>
                                <option value="Demolition Waste / Debris Cleaning">
                                    Demolition Waste / Debris Cleaning
                                </option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Number of Workers Needed
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={100}
                                required
                                value={numWorkers}
                                onChange={(e) => setNumWorkers(Number(e.target.value))}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Scope of Work & Site Details
                            </label>
                            <textarea
                                rows={3}
                                required
                                minLength={10}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Describe shift timings, materials/tools on site, and task specifics…"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Work Site Address
                            </label>
                            <input
                                type="text"
                                required
                                minLength={5}
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                placeholder="Full site address & landmark"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Site PIN Code
                            </label>
                            <input
                                type="text"
                                required
                                pattern="\d{6}"
                                maxLength={6}
                                value={pinCode}
                                onChange={(e) => setPinCode(e.target.value)}
                                placeholder="6-digit PIN code"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Duration (Days)
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={365}
                                required
                                value={durationDays}
                                onChange={(e) => setDurationDays(Number(e.target.value))}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Start Date
                            </label>
                            <input
                                type="date"
                                required
                                value={requiredDate}
                                onChange={(e) => setRequiredDate(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Estimated Total Budget (₹)
                            </label>
                            <input
                                type="number"
                                min={500}
                                max={500000}
                                required
                                value={budgetEstimated}
                                onChange={(e) => setBudgetEstimated(Number(e.target.value))}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#C6A56B] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md disabled:opacity-50"
                        >
                            <Send className="w-4 h-4" />
                            <span>{submitting ? "Submitting…" : "Submit Manpower Request"}</span>
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};
