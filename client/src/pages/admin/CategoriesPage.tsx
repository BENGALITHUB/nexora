import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockCategories } from "../../data/mockAdminData";
import { StatCard } from "../../components/admin/StatCard";
import {
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Truck,
    Plus,
    ToggleLeft,
    ToggleRight,
    Layers,
} from "lucide-react";

const iconComponents: Record<string, React.ElementType> = {
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Truck,
};

export const CategoriesPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [categories, setCategories] = useState(mockCategories);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState("");
    const [newBasePrice, setNewBasePrice] = useState("₹200");
    const [newDesc, setNewDesc] = useState("");

    const handleToggleActive = (
        id: string,
        currentStatus: boolean,
        name: string
    ) => {
        setCategories((prev) =>
            prev.map((c) =>
                c.id === id ? { ...c, active: !currentStatus } : c
            )
        );
        showToast(
            `${name} category is now ${!currentStatus ? "active for customer booking" : "hidden from catalogue"}.`,
            !currentStatus ? "success" : "info"
        );
    };

    const handleAddCategory = () => {
        if (!newCategoryName.trim()) {
            showToast("Please enter a category title.", "error");
            return;
        }
        const newCat = {
            id: `cat-${categories.length + 1}`,
            name: newCategoryName,
            icon: "Zap",
            servicesCount: 1,
            basePrice: newBasePrice.startsWith("₹")
                ? newBasePrice
                : `₹${newBasePrice}`,
            desc: newDesc || "Standard doorstep local service",
            active: true,
            order: categories.length + 1,
        };
        setCategories((prev) => [...prev, newCat]);
        setIsAddModalOpen(false);
        setNewCategoryName("");
        setNewDesc("");
        showToast(
            `New category "${newCategoryName}" created successfully!`,
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Service Catalogue &amp; Trades
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Manage marketplace skill categories, base visiting
                        tariffs, and active trade listings
                    </p>
                </div>

                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add New Trade</span>
                </button>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Active Categories"
                    value={categories.filter((c) => c.active).length.toString()}
                    change="All available in Dinhata"
                    isPositive={true}
                    icon="Layers"
                    subtext="Live in consumer app"
                />
                <StatCard
                    title="Total Micro-Services"
                    value="84 Services"
                    change="+6 added this month"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Individual work items"
                />
                <StatCard
                    title="Min Base Tariff"
                    value="₹150"
                    change="Electrician & Plumber"
                    isPositive={true}
                    icon="BadgeIndianRupee"
                    subtext="Doorstep visit fee"
                />
                <StatCard
                    title="Avg Job Ticket"
                    value="₹520"
                    change="+8% vs last month"
                    isPositive={true}
                    icon="TrendingUp"
                    subtext="Inclusive of materials"
                />
            </div>

            {/* Category Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {categories.map((cat) => {
                    const IconComp = iconComponents[cat.icon] || Zap;

                    return (
                        <div
                            key={cat.id}
                            className={`p-5 rounded-xl border bg-white dark:bg-[#101F30] shadow-xs flex flex-col justify-between transition-all ${
                                cat.active
                                    ? "border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/40 dark:hover:border-[#C6A56B]/40"
                                    : "border-[#E9E5DD]/60 dark:border-[#1E344F]/60 bg-[#FAF8F5]/60 dark:bg-[#0A1420]/60 opacity-75"
                            }`}
                        >
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="w-12 h-12 rounded-xl bg-[#C6A56B]/15 dark:bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] flex items-center justify-center shrink-0">
                                        <IconComp className="w-6 h-6" />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() =>
                                                handleToggleActive(
                                                    cat.id,
                                                    cat.active,
                                                    cat.name
                                                )
                                            }
                                            className="text-[#9E7F46] dark:text-[#E0C797] hover:opacity-80 transition-opacity"
                                            title={
                                                cat.active
                                                    ? "Deactivate Category"
                                                    : "Activate Category"
                                            }
                                        >
                                            {cat.active ? (
                                                <ToggleRight className="w-7 h-7 text-[#16A34A] dark:text-[#4ADE80]" />
                                            ) : (
                                                <ToggleLeft className="w-7 h-7 text-[#83918D]" />
                                            )}
                                        </button>
                                    </div>
                                </div>

                                <div className="mt-4">
                                    <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                        {cat.name}
                                        {cat.active ? (
                                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]">
                                                ACTIVE
                                            </span>
                                        ) : (
                                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#F2EFE9] dark:bg-[#182C43] text-[#576561] dark:text-[#B3C1BD]">
                                                DISABLED
                                            </span>
                                        )}
                                    </h3>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1.5 leading-relaxed">
                                        {cat.desc}
                                    </p>
                                </div>
                            </div>

                            <div className="mt-5 pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between text-xs">
                                <div>
                                    <span className="text-[#83918D] block text-[10px] uppercase font-semibold">
                                        Base Tariff
                                    </span>
                                    <span className="font-bold text-[#9E7F46] dark:text-[#E0C797] font-mono text-sm">
                                        {cat.basePrice}
                                    </span>
                                </div>
                                <div className="text-right">
                                    <span className="text-[#83918D] block text-[10px] uppercase font-semibold">
                                        Catalogue
                                    </span>
                                    <span className="font-medium text-[#101F30] dark:text-[#F8F6F1]">
                                        {cat.servicesCount} Services
                                    </span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Add Category Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/65 dark:bg-[#0A1420]/80 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                <Layers className="w-5 h-5 text-[#C6A56B]" />
                                Add New Skill Category
                            </h3>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                Expand NEXORA's on-demand local services
                                catalogue for Cooch Behar &amp; Dinhata
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Trade Category Title *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Inverter Specialist, Solar Panel Repair"
                                        value={newCategoryName}
                                        onChange={(e) =>
                                            setNewCategoryName(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Base Visiting / Inspection Fee (₹) *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="₹250"
                                        value={newBasePrice}
                                        onChange={(e) =>
                                            setNewBasePrice(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Service Scope &amp; Deliverables
                                    </label>
                                    <textarea
                                        rows={3}
                                        placeholder="Describe common fixes, diagnostics, and customer expectation..."
                                        value={newDesc}
                                        onChange={(e) =>
                                            setNewDesc(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden resize-none"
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
                                onClick={handleAddCategory}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] transition-colors"
                            >
                                Create Category
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CategoriesPage;
