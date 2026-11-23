import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Plus,
    Calendar,
    MapPin,
    Send,
} from "lucide-react";
import {
    getManpowerRequirements,
    createManpowerRequirement,
    type ManpowerRequirementItem,
    type CustomerProfileData,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    showToast: (msg: string) => void;
    refreshData: () => Promise<void>;
}

export const ManpowerRequirementsPage: React.FC = () => {
    const { showToast, refreshData } = useOutletContext<OutletContextType>();
    const [activeTab, setActiveTab] = useState<"LIST" | "NEW">("LIST");
    const [requirements, setRequirements] = useState<ManpowerRequirementItem[]>([]);

    // Form
    const [workType, setWorkType] = useState("Construction Helpers (Roof / Concrete Casting)");
    const [numWorkers, setNumWorkers] = useState(4);
    const [description, setDescription] = useState("");
    const [address, setAddress] = useState("Station Road, Rail Gate 2, Dinhata");
    const [pinCode, setPinCode] = useState("736135");
    const [requiredDate, setRequiredDate] = useState("2026-11-28");
    const [durationDays, setDurationDays] = useState(1);
    const [budgetEstimated, setBudgetEstimated] = useState(2400);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        getManpowerRequirements().then(setRequirements);
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const newReq = await createManpowerRequirement({
                workType,
                numWorkers: Number(numWorkers),
                description,
                address,
                pinCode,
                requiredDate,
                durationDays: Number(durationDays),
                budgetEstimated: Number(budgetEstimated),
            });
            showToast(`Manpower requirement ${newReq.requirementId} submitted! Admin operations will review.`);
            await refreshData();
            const updated = await getManpowerRequirements();
            setRequirements(updated);
            setActiveTab("LIST");
            setDescription("");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            {/* Header */}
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

            {/* TAB 1: LIST REQUIREMENTS */}
            {activeTab === "LIST" && (
                <div className="space-y-4">
                    {requirements.map((req) => (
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
                                    ● {req.status}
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
                                    <span>{req.address}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-[#83918D] shrink-0" />
                                    <span>
                                        Date: {req.requiredDate} ({req.durationDays} day)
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
                    ))}
                </div>
            )}

            {/* TAB 2: POST NEW MANPOWER FORM */}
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
                            Our operations desk coordinates with local labour unions and teams in Dinhata
                        </p>
                    </div>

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
                                max={50}
                                required
                                value={numWorkers}
                                onChange={(e) => setNumWorkers(Number(e.target.value))}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Work Site Address
                            </label>
                            <input
                                type="text"
                                required
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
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
                                maxLength={6}
                                value={pinCode}
                                onChange={(e) => setPinCode(e.target.value)}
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
                                max={30}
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
                                step={100}
                                value={budgetEstimated}
                                onChange={(e) => setBudgetEstimated(Number(e.target.value))}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#C6A56B] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                                Instructions / Scope of Work
                            </label>
                            <textarea
                                rows={3}
                                required
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Describe timings, tea breaks, safety footwear, heavy cement bags, or wheelbarrows required…"
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md"
                        >
                            <Send className="w-4 h-4" />
                            <span>{submitting ? "Submitting Requirement…" : "Post Manpower Requirement"}</span>
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};
