import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockManpowerRequirements } from "../../data/mockAdminData";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import {
    Briefcase,
    Plus,
    Users,
    Calendar,
    MapPin,
    BadgeIndianRupee,
} from "lucide-react";

export const ManpowerPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [manpowerReqs, setManpowerReqs] = useState(mockManpowerRequirements);
    const [selectedReq, setSelectedReq] = useState<Record<string, any> | null>(
        null
    );
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isNewModalOpen, setIsNewModalOpen] = useState(false);

    // New tender state
    const [clientName, setClientName] = useState("");
    const [workType, setWorkType] = useState("");
    const [workersCount, setWorkersCount] = useState(4);
    const [location, setLocation] = useState("Dinhata Industrial Bypass");
    const [budget, setBudget] = useState("₹12,000");

    const columns = [
        { key: "id", label: "Tender ID", isMono: true },
        { key: "customer", label: "Commercial Client" },
        { key: "workType", label: "Nature of Manpower" },
        { key: "workersNeeded", label: "Workers Count" },
        { key: "location", label: "Work Site" },
        { key: "duration", label: "Contract Duration" },
        { key: "budget", label: "Client Budget (₹)" },
        { key: "status", label: "Fulfillment" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        setSelectedReq(row);
        setIsDrawerOpen(true);
    };

    const handleCreateRequirement = () => {
        if (!clientName.trim() || !workType.trim()) {
            showToast(
                "Please fill in client name and manpower work type.",
                "error"
            );
            return;
        }

        const newReq = {
            id: `MP-40${manpowerReqs.length + 1}`,
            customer: clientName,
            workType,
            workersNeeded: workersCount,
            location,
            date: "Immediate Dispatch",
            duration: "3 Days",
            budget: budget.startsWith("₹") ? budget : `₹${budget}`,
            status: "UNDER_REVIEW",
            notes: `Registered manual contract. Need ${workersCount} certified labourers.`,
        };

        setManpowerReqs((prev) => [newReq, ...prev]);
        setIsNewModalOpen(false);
        setClientName("");
        setWorkType("");
        showToast(`Bulk manpower requisition ${newReq.id} created!`, "success");
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Bulk Manpower &amp; Labour Desk
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Commercial warehousing, construction helpers, event
                        crews, and agricultural tobacco labour
                    </p>
                </div>

                <button
                    onClick={() => setIsNewModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>New Manpower Tender</span>
                </button>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Active Contracts"
                    value="4 Pending"
                    change="34 workers requested"
                    isPositive={false}
                    icon="Briefcase"
                    subtext="Current requisitions"
                />
                <StatCard
                    title="Total Deployed Today"
                    value="28 Labourers"
                    change="Across 3 sites in Dinhata"
                    isPositive={true}
                    icon="Users"
                    subtext="On-site verified crews"
                />
                <StatCard
                    title="Average Daily Wage"
                    value="₹600 / Day"
                    change="Fair wage standard"
                    isPositive={true}
                    icon="BadgeIndianRupee"
                    subtext="Direct to labourer"
                />
                <StatCard
                    title="Manpower GMV"
                    value="₹54,900"
                    change="+22% MoM"
                    isPositive={true}
                    icon="TrendingUp"
                    subtext="B2B contract value"
                />
            </div>

            {/* Requisition Cards Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {manpowerReqs.map((req) => (
                    <div
                        key={req.id}
                        className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-3 hover:border-[#C6A56B]/40 transition-colors"
                    >
                        <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-[#83918D] dark:text-[#697B76]">
                                {req.id}
                            </span>
                            <span
                                className={`px-2.5 py-0.5 rounded text-[11px] font-bold ${
                                    req.status === "FULFILLED"
                                        ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                        : req.status === "IN_PROGRESS"
                                          ? "bg-[#DBEAFE] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA]"
                                          : "bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]"
                                }`}
                            >
                                {req.status}
                            </span>
                        </div>

                        <div>
                            <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                {req.customer}
                            </h3>
                            <p className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797] mt-0.5">
                                {req.workType}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#B3C1BD]">
                                <Users className="w-3.5 h-3.5 text-[#83918D] dark:text-[#697B76]" />
                                <span>{req.workersNeeded} Workers</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#B3C1BD]">
                                <Calendar className="w-3.5 h-3.5 text-[#83918D] dark:text-[#697B76]" />
                                <span>{req.duration}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[#576561] dark:text-[#B3C1BD]">
                                <MapPin className="w-3.5 h-3.5 text-[#83918D] dark:text-[#697B76]" />
                                <span className="truncate">{req.location}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[#101F30] dark:text-[#F8F6F1] font-bold font-mono">
                                <BadgeIndianRupee className="w-3.5 h-3.5 text-[#C6A56B]" />
                                <span>{req.budget}</span>
                            </div>
                        </div>

                        <div className="pt-2 text-[11px] text-[#576561] dark:text-[#B3C1BD] bg-[#FAF8F5] dark:bg-[#0A1420] p-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F]">
                            {req.notes}
                        </div>
                    </div>
                ))}
            </div>

            {/* Manpower Data Table */}
            <DataTable
                title="Commercial Contracts Directory"
                subtitle="Historical and active corporate manpower requirements"
                columns={columns}
                rows={manpowerReqs}
                filterKey="status"
                filterOptions={[
                    { value: "IN_PROGRESS", label: "In Progress" },
                    { value: "FULFILLED", label: "Fulfilled" },
                    { value: "UNDER_REVIEW", label: "Under Review" },
                ]}
                onInspect={handleInspect}
                onExport={() =>
                    showToast("Exported manpower ledger to CSV format.", "info")
                }
                actionLabel="Review Contract"
            />

            {/* Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Commercial Manpower Requirement"
                subtitle={`Client Dossier: ${selectedReq?.customer || ""}`}
                data={selectedReq}
                type="manpower"
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel="Dispatch Verified Labour Crew"
                onPrimaryAction={() => {
                    setIsDrawerOpen(false);
                    showToast(
                        `Dispatched ${selectedReq?.workersNeeded} workers to ${selectedReq?.location}.`,
                        "success"
                    );
                }}
                secondaryActionLabel="Download Wage Slip &amp; Agreement"
                onSecondaryAction={() => {
                    showToast(
                        `Generated formal labour dispatch agreement for ${selectedReq?.id}.`,
                        "info"
                    );
                }}
            />

            {/* New Tender Modal */}
            {isNewModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101F30]/60 dark:bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                <Briefcase className="w-5 h-5 text-[#C6A56B]" />
                                Register Commercial Manpower Tender
                            </h3>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                Enter corporate client details, required worker
                                count, and project site
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Client / Organization Name *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Cooch Behar Tobacco Warehouse"
                                        value={clientName}
                                        onChange={(e) =>
                                            setClientName(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Nature of Manpower Work *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Heavy Bag Loading / Masonry Helpers"
                                        value={workType}
                                        onChange={(e) =>
                                            setWorkType(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            Workers Needed
                                        </label>
                                        <input
                                            type="number"
                                            min={1}
                                            max={50}
                                            value={workersCount}
                                            onChange={(e) =>
                                                setWorkersCount(
                                                    parseInt(e.target.value) ||
                                                        1
                                                )
                                            }
                                            className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            Total Budget (₹)
                                        </label>
                                        <input
                                            type="text"
                                            value={budget}
                                            onChange={(e) =>
                                                setBudget(e.target.value)
                                            }
                                            className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden font-mono"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Site Location
                                    </label>
                                    <input
                                        type="text"
                                        value={location}
                                        onChange={(e) =>
                                            setLocation(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsNewModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCreateRequirement}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] transition-colors"
                            >
                                Submit Requisition
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManpowerPage;
