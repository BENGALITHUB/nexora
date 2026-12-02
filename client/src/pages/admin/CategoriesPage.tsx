import React, { useState, useEffect, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import { StatCard } from "../../components/admin/StatCard";
import {
    getAdminServiceCategories,
    createAdminServiceCategory,
    updateAdminServiceCategory,
    type AdminServiceCategoryItem,
    type AdminServiceCatalogueResponse,
} from "../../features/admin/adminManagementApi";
import {
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Truck,
    Users,
    Plus,
    ToggleLeft,
    ToggleRight,
    Layers,
    Loader2,
    AlertCircle,
    RefreshCw,
} from "lucide-react";

const iconComponents: Record<string, React.ElementType> = {
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Truck,
    Users,
};

export const CategoriesPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [categories, setCategories] = useState<AdminServiceCategoryItem[]>([]);
    const [summary, setSummary] = useState<
        AdminServiceCatalogueResponse["summary"] | null
    >(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [togglingId, setTogglingId] = useState<string | null>(null);

    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState("");
    const [newBasePrice, setNewBasePrice] = useState("250");
    const [newDesc, setNewDesc] = useState("");
    const [newSubcategories, setNewSubcategories] = useState("");

    const loadCategories = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const data = await getAdminServiceCategories();
            setCategories(data.items);
            setSummary(data.summary);
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Failed to load service catalogue from server.";
            setLoadError(message);
            showToast(message, "error");
        } finally {
            setIsLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        loadCategories();
    }, [loadCategories]);

    const handleToggleActive = async (
        id: string,
        currentStatus: boolean,
        name: string
    ) => {
        setTogglingId(id);
        try {
            await updateAdminServiceCategory(id, { active: !currentStatus });
            showToast(
                `${name} category is now ${!currentStatus ? "active for customer booking" : "hidden from catalogue"}.`,
                !currentStatus ? "success" : "info"
            );
            await loadCategories();
        } catch (err) {
            showToast(
                err instanceof Error
                    ? err.message
                    : "Failed to update category status.",
                "error"
            );
        } finally {
            setTogglingId(null);
        }
    };

    const handleAddCategory = async () => {
        const trimmedName = newCategoryName.trim();
        const trimmedDesc = newDesc.trim();
        const parsedPrice = Number(String(newBasePrice).replace(/[^\d.]/g, ""));

        if (!trimmedName || trimmedName.length < 2) {
            showToast("Please enter a valid trade category title.", "error");
            return;
        }
        if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
            showToast("Please enter a valid base visiting tariff.", "error");
            return;
        }
        if (!trimmedDesc || trimmedDesc.length < 5) {
            showToast(
                "Please enter a service description (at least 5 characters).",
                "error"
            );
            return;
        }

        const parsedSubs = newSubcategories
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);

        setIsCreating(true);
        try {
            await createAdminServiceCategory({
                name: trimmedName,
                startingPrice: parsedPrice,
                description: trimmedDesc,
                subcategories: parsedSubs.length > 0 ? parsedSubs : [trimmedName],
            });
            setIsAddModalOpen(false);
            setNewCategoryName("");
            setNewBasePrice("250");
            setNewDesc("");
            setNewSubcategories("");
            showToast(
                `New category "${trimmedName}" created successfully!`,
                "success"
            );
            await loadCategories();
        } catch (err) {
            showToast(
                err instanceof Error
                    ? err.message
                    : "Failed to create trade category.",
                "error"
            );
        } finally {
            setIsCreating(false);
        }
    };

    const activeCount = summary?.activeCategoriesCount ?? 0;
    const totalCount = summary?.totalCategoriesCount ?? categories.length;
    const totalMicroServices = summary?.totalMicroServices ?? 0;
    const minBaseTariff = summary?.minBaseTariff ?? 0;
    const minTariffLabel =
        summary?.minBaseTariffCategories &&
        summary.minBaseTariffCategories.length > 0
            ? summary.minBaseTariffCategories.join(", ")
            : "No active trades";
    const avgJobTicket = summary?.avgJobTicket ?? 0;
    const bookingsCount = summary?.bookingsCount ?? 0;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Service Catalogue &amp; Trades
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Live marketplace skill categories, base visiting tariffs,
                        and active trade listings from database
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={loadCategories}
                        disabled={isLoading}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43] transition-colors disabled:opacity-60"
                    >
                        <RefreshCw
                            className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
                        />
                        <span>Refresh</span>
                    </button>
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add New Trade</span>
                    </button>
                </div>
            </div>

            {loadError && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-400 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{loadError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={loadCategories}
                        className="px-3 py-1 rounded-md bg-red-600 text-white font-semibold hover:bg-red-700"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Live KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Active Categories"
                    value={String(activeCount)}
                    change={`${totalCount} total configured`}
                    isPositive={activeCount > 0}
                    icon="Layers"
                    subtext="Live in consumer app"
                />
                <StatCard
                    title="Total Micro-Services"
                    value={`${totalMicroServices} Services`}
                    change={`Across ${activeCount} active trades`}
                    isPositive={totalMicroServices > 0}
                    icon="CheckCircle2"
                    subtext="Defined sub-services"
                />
                <StatCard
                    title="Min Base Tariff"
                    value={`₹${minBaseTariff.toLocaleString("en-IN")}`}
                    change={minTariffLabel}
                    isPositive={true}
                    icon="BadgeIndianRupee"
                    subtext="Lowest active starting fee"
                />
                <StatCard
                    title="Avg Job Ticket"
                    value={
                        bookingsCount > 0
                            ? `₹${avgJobTicket.toLocaleString("en-IN")}`
                            : "₹0"
                    }
                    change={
                        bookingsCount > 0
                            ? `From ${bookingsCount} booking${bookingsCount === 1 ? "" : "s"}`
                            : "No bookings recorded yet"
                    }
                    isPositive={bookingsCount > 0}
                    icon="TrendingUp"
                    subtext="Calculated from live bookings"
                />
            </div>

            {isLoading && categories.length === 0 ? (
                <div className="flex items-center justify-center py-16 text-xs text-[#576561] dark:text-[#B3C1BD] gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[#C6A56B]" />
                    <span>Loading service catalogue from database…</span>
                </div>
            ) : categories.length === 0 ? (
                <div className="p-10 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-center text-xs text-[#576561] dark:text-[#B3C1BD]">
                    No service categories found in the database.
                </div>
            ) : (
                /* Category Cards Grid */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {categories.map((cat) => {
                        const IconComp = iconComponents[cat.icon] || Zap;
                        const isBusy = togglingId === cat.id;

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
                                                disabled={isBusy}
                                                className="text-[#9E7F46] dark:text-[#E0C797] hover:opacity-80 transition-opacity disabled:opacity-50"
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
                                            {cat.description}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-5 pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between text-xs">
                                    <div>
                                        <span className="text-[#83918D] block text-[10px] uppercase font-semibold">
                                            Base Tariff
                                        </span>
                                        <span className="font-bold text-[#9E7F46] dark:text-[#E0C797] font-mono text-sm">
                                            ₹{cat.startingPrice.toLocaleString("en-IN")}
                                        </span>
                                    </div>
                                    <div className="text-center">
                                        <span className="text-[#83918D] block text-[10px] uppercase font-semibold">
                                            Providers
                                        </span>
                                        <span className="font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                            {cat.providersCount} Active
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[#83918D] block text-[10px] uppercase font-semibold">
                                            Catalogue
                                        </span>
                                        <span className="font-medium text-[#101F30] dark:text-[#F8F6F1]">
                                            {cat.servicesCount} Service
                                            {cat.servicesCount === 1 ? "" : "s"}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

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
                                catalogue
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
                                        type="number"
                                        min={0}
                                        placeholder="250"
                                        value={newBasePrice}
                                        onChange={(e) =>
                                            setNewBasePrice(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Micro-Services (comma-separated)
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Battery Check, Inverter Wiring, Load Testing"
                                        value={newSubcategories}
                                        onChange={(e) =>
                                            setNewSubcategories(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Service Scope &amp; Deliverables *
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
                                disabled={isCreating}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddCategory}
                                disabled={isCreating}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] transition-colors disabled:opacity-60"
                            >
                                {isCreating ? "Creating..." : "Create Category"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CategoriesPage;
