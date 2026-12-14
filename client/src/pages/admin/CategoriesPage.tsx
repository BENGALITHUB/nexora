import React, { useState, useEffect, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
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
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Service Catalogue &amp; Trades
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Live marketplace skill categories, base visiting tariffs,
                        and active trade listings from database
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={loadCategories}
                        disabled={isLoading}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors disabled:opacity-60"
                    >
                        <RefreshCw
                            className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
                        />
                        <span>Refresh</span>
                    </button>
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add New Trade</span>
                    </button>
                </div>
            </AdminHeaderBanner>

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
                <div className="flex items-center justify-center py-16 text-xs text-[#6B675E] dark:text-[#94A3B8] gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[#B69348]" />
                    <span>Loading service catalogue from database…</span>
                </div>
            ) : categories.length === 0 ? (
                <div className="p-10 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-center text-xs text-[#6B675E] dark:text-[#94A3B8]">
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
                                className={`p-5 rounded-2xl border bg-white dark:bg-[#131B29] shadow-2xs flex flex-col justify-between transition-all ${
                                    cat.active
                                        ? "border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#C6A56B]/50 dark:hover:border-[#D4AF37]/50"
                                        : "border-[#EAE6DC]/60 dark:border-[#1E293B]/60 bg-[#FAF8F4]/60 dark:bg-[#0B111A]/60 opacity-75"
                                }`}
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="w-12 h-12 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/35 flex items-center justify-center shrink-0">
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
                                                className="text-[#B69348] hover:opacity-80 transition-opacity disabled:opacity-50"
                                                title={
                                                    cat.active
                                                        ? "Deactivate Category"
                                                        : "Activate Category"
                                                }
                                            >
                                                {cat.active ? (
                                                    <ToggleRight className="w-7 h-7 text-[#16A34A] dark:text-[#4ADE80]" />
                                                ) : (
                                                    <ToggleLeft className="w-7 h-7 text-[#8C877E] dark:text-[#94A3B8]" />
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="mt-4">
                                        <h3 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                                            {cat.name}
                                            {cat.active ? (
                                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]">
                                                    ACTIVE
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#F2EFE9] dark:bg-[#192336] text-[#6B675E] dark:text-[#94A3B8]">
                                                    DISABLED
                                                </span>
                                            )}
                                        </h3>
                                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                                            {cat.description}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-5 pt-4 border-t border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between text-xs">
                                    <div>
                                        <span className="text-[#8C877E] dark:text-[#94A3B8] block text-[10px] uppercase font-semibold">
                                            Base Tariff
                                        </span>
                                        <span className="font-bold tabular-nums text-[#9E7F46] dark:text-[#E2B94B] font-mono text-sm">
                                            ₹{cat.startingPrice.toLocaleString("en-IN")}
                                        </span>
                                    </div>
                                    <div className="text-center">
                                        <span className="text-[#8C877E] dark:text-[#94A3B8] block text-[10px] uppercase font-semibold">
                                            Providers
                                        </span>
                                        <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {cat.providersCount} Active
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[#8C877E] dark:text-[#94A3B8] block text-[10px] uppercase font-semibold">
                                            Catalogue
                                        </span>
                                        <span className="font-medium text-[#1C1B18] dark:text-[#F8FAFC]">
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18]/55 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <h3 className="tracking-tight text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                                <Layers className="w-5 h-5 text-[#B69348]" />
                                Add New Skill Category
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                Expand NEXORA's on-demand local services
                                catalogue
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Trade Category Title *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Inverter Specialist, Solar Panel Repair"
                                        value={newCategoryName}
                                        onChange={(e) =>
                                            setNewCategoryName(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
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
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Micro-Services (comma-separated)
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Battery Check, Inverter Wiring, Load Testing"
                                        value={newSubcategories}
                                        onChange={(e) =>
                                            setNewSubcategories(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Service Scope &amp; Deliverables *
                                    </label>
                                    <textarea
                                        rows={3}
                                        placeholder="Describe common fixes, diagnostics, and customer expectation..."
                                        value={newDesc}
                                        onChange={(e) =>
                                            setNewDesc(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden resize-none"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                disabled={isCreating}
                                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddCategory}
                                disabled={isCreating}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] transition-colors disabled:opacity-60"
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
