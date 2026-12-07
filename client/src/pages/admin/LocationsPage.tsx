import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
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
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Locations &amp; Service Coverage Areas
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Manage active municipal boundaries, PIN codes,
                        technician density, and regional demand levels
                    </p>
                </div>

                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add New Coverage Area</span>
                </button>
            </AdminHeaderBanner>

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
                        className={`p-5 rounded-2xl border bg-white dark:bg-[#131B29] shadow-2xs flex flex-col justify-between transition-all ${
                            loc.active
                                ? "border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#C6A56B]/50"
                                : "border-[#EAE6DC]/60 dark:border-[#1E293B]/60 bg-[#FAF8F4]/60 dark:bg-[#0B111A]/60 opacity-75"
                        }`}
                    >
                        <div>
                            <div className="flex items-start justify-between">
                                <span className="font-mono text-xs font-bold tabular-nums text-[#8C877E] dark:text-[#94A3B8]">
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
                                    className="text-[#B69348] hover:opacity-80 transition-opacity"
                                    title={
                                        loc.active
                                            ? "Deactivate Area"
                                            : "Activate Area"
                                    }
                                >
                                    {loc.active ? (
                                        <ToggleRight className="w-7 h-7 text-[#16A34A] dark:text-[#4ADE80]" />
                                    ) : (
                                        <ToggleLeft className="w-7 h-7 text-[#8C877E] dark:text-[#94A3B8]" />
                                    )}
                                </button>
                            </div>

                            <div className="mt-3">
                                <h3 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {loc.name}
                                </h3>
                                <span className="inline-block mt-1 font-mono text-xs font-semibold tabular-nums px-2.5 py-0.5 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]">
                                    PIN: {loc.pinCode}
                                </span>
                            </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-[#EAE6DC] dark:border-[#1E293B] space-y-2 text-xs">
                            <div className="flex justify-between items-center text-[#6B675E] dark:text-[#94A3B8]">
                                <span>Registered Providers:</span>
                                <span className="font-bold tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {loc.providersCount} Technicians
                                </span>
                            </div>
                            <div className="flex justify-between items-center text-[#6B675E] dark:text-[#94A3B8]">
                                <span>Live Active Jobs:</span>
                                <span className="font-bold tabular-nums text-[#9E7F46] dark:text-[#E2B94B]">
                                    {loc.activeBookings} Jobs
                                </span>
                            </div>
                            <div className="flex justify-between items-center text-[#6B675E] dark:text-[#94A3B8]">
                                <span>Demand Index:</span>
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                        loc.demandLevel === "VERY_HIGH"
                                            ? "bg-[#FEECEC] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171]"
                                            : loc.demandLevel === "HIGH"
                                              ? "bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24]"
                                              : "bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18]/55 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <h3 className="text-base font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                                <MapPin className="w-5 h-5 text-[#B69348]" />
                                Add New Service Coverage Area
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                Open a new township or block for NEXORA
                                on-demand dispatch
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Township / Area Name *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Sitai Block / Bhetaguri"
                                        value={newAreaName}
                                        onChange={(e) =>
                                            setNewAreaName(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Postal PIN Code *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 736167"
                                        value={newPinCode}
                                        onChange={(e) =>
                                            setNewPinCode(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddLocation}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] transition-colors"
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
