import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockLocations } from "../../data/mockAdminData";
import { StatCard } from "../../components/admin/StatCard";
import { MapPin, ToggleLeft, ToggleRight, Plus } from "lucide-react";

export const LocationsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [locations, setLocations] = useState(mockLocations);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [newAreaName, setNewAreaName] = useState("");
    const [newPinCode, setNewPinCode] = useState("");

    const handleToggleActive = (id: string, current: boolean, name: string) => {
        setLocations((prev) =>
            prev.map((loc) =>
                loc.id === id ? { ...loc, active: !current } : loc
            )
        );
        showToast(
            `${name} service area is now ${!current ? "ACTIVATED for booking" : "TEMPORARILY SUSPENDED"}.`,
            !current ? "success" : "info"
        );
    };

    const handleAddLocation = () => {
        if (!newAreaName.trim() || !newPinCode.trim()) {
            showToast("Please enter both area name and PIN code.", "error");
            return;
        }

        const newLoc = {
            id: `LOC-0${locations.length + 1}`,
            name: newAreaName,
            pinCode: newPinCode,
            active: true,
            providersCount: 12,
            activeBookings: 2,
            demandLevel: "GROWING",
        };

        setLocations((prev) => [...prev, newLoc]);
        setIsAddModalOpen(false);
        setNewAreaName("");
        setNewPinCode("");
        showToast(`Service coverage area "${newAreaName}" added!`, "success");
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Locations &amp; Service Coverage Areas
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Manage active municipal boundaries, PIN codes,
                        technician density, and regional demand levels
                    </p>
                </div>

                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add New Coverage Area</span>
                </button>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Active Subdivisions"
                    value="7 Towns"
                    change="Dinhata & Cooch Behar"
                    isPositive={true}
                    icon="MapPin"
                    subtext="100% operational"
                />
                <StatCard
                    title="Highest Density"
                    value="Cooch Behar"
                    change="98 verified providers"
                    isPositive={true}
                    icon="Navigation"
                    subtext="736101 Sadar"
                />
                <StatCard
                    title="Fastest Growing"
                    value="Dinhata Town"
                    change="64 technicians"
                    isPositive={true}
                    icon="TrendingUp"
                    subtext="736135 Subdivision"
                />
                <StatCard
                    title="Total PIN Codes"
                    value="7 Zones"
                    change="Northern Bengal corridor"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Direct doorstep reach"
                />
            </div>

            {/* Locations Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {locations.map((loc) => (
                    <div
                        key={loc.id}
                        className={`p-5 rounded-xl border bg-white dark:bg-[#101F30] shadow-xs flex flex-col justify-between transition-all ${
                            loc.active
                                ? "border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/40"
                                : "border-[#E9E5DD]/60 dark:border-[#1E344F]/60 bg-[#FAF8F5]/60 dark:bg-[#0A1420]/60 opacity-75"
                        }`}
                    >
                        <div>
                            <div className="flex items-start justify-between">
                                <span className="font-mono text-xs font-bold text-[#83918D] dark:text-[#697B76]">
                                    {loc.id}
                                </span>
                                <button
                                    onClick={() =>
                                        handleToggleActive(
                                            loc.id,
                                            loc.active,
                                            loc.name
                                        )
                                    }
                                    className="text-[#C6A56B] hover:opacity-80 transition-opacity"
                                    title={
                                        loc.active
                                            ? "Deactivate Area"
                                            : "Activate Area"
                                    }
                                >
                                    {loc.active ? (
                                        <ToggleRight className="w-7 h-7 text-[#16A34A] dark:text-[#4ADE80]" />
                                    ) : (
                                        <ToggleLeft className="w-7 h-7 text-[#83918D] dark:text-[#697B76]" />
                                    )}
                                </button>
                            </div>

                            <div className="mt-3">
                                <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                    {loc.name}
                                </h3>
                                <span className="inline-block mt-1 font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]">
                                    PIN: {loc.pinCode}
                                </span>
                            </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F] space-y-2 text-xs">
                            <div className="flex justify-between items-center text-[#576561] dark:text-[#B3C1BD]">
                                <span>Registered Providers:</span>
                                <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {loc.providersCount} Technicians
                                </span>
                            </div>
                            <div className="flex justify-between items-center text-[#576561] dark:text-[#B3C1BD]">
                                <span>Live Active Jobs:</span>
                                <span className="font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                    {loc.activeBookings} Jobs
                                </span>
                            </div>
                            <div className="flex justify-between items-center text-[#576561] dark:text-[#B3C1BD]">
                                <span>Demand Index:</span>
                                <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        loc.demandLevel === "VERY_HIGH"
                                            ? "bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171]"
                                            : loc.demandLevel === "HIGH"
                                              ? "bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24]"
                                              : "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                    }`}
                                >
                                    {loc.demandLevel.replace("_", " ")}
                                </span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Add Location Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101F30]/60 dark:bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                <MapPin className="w-5 h-5 text-[#C6A56B]" />
                                Add New Service Coverage Area
                            </h3>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                Open a new township or block for NEXORA
                                on-demand dispatch
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Township / Area Name *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Sitai Block / Bhetaguri"
                                        value={newAreaName}
                                        onChange={(e) =>
                                            setNewAreaName(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Postal PIN Code *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 736167"
                                        value={newPinCode}
                                        onChange={(e) =>
                                            setNewPinCode(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden font-mono"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddLocation}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] transition-colors"
                            >
                                Save Area
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LocationsPage;
