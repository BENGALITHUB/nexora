import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Users,
    Plus,
    ToggleLeft,
    ToggleRight,
    Layers,
    Loader2,
    RefreshCw,
    AlertCircle,
    Search,
    ChevronDown,
    ChevronRight,
    Pencil,
    Eye,
    HelpCircle,
    Trash2,
    X,
    Clock,
    Tag,
} from "lucide-react";
import { StatCard } from "../../components/admin/StatCard";
import {
    addAdminServiceItem,
    addAdminSubcategory,
    createAdminServiceCategory,
    getAdminServiceCategories,
    updateAdminCategoryQuestions,
    updateAdminServiceCategory,
    updateAdminServiceItem,
    updateAdminSubcategory,
    type AdminCategoryQuestionItem,
    type AdminServiceCatalogueResponse,
    type AdminServiceCategoryItem,
    type AdminServiceItem,
    type AdminSubcategoryItem,
} from "../../features/admin/adminManagementApi";

const iconComponents: Record<string, React.ComponentType<{ className?: string }>> = {
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Users,
    Layers,
};

const ICON_OPTIONS = [
    { value: "Zap", label: "Electrical / Bolt" },
    { value: "Droplets", label: "Plumbing / Water" },
    { value: "Hammer", label: "Carpentry / Tools" },
    { value: "Wind", label: "AC / Cooling" },
    { value: "Sparkles", label: "Cleaning" },
    { value: "Paintbrush", label: "Painting" },
    { value: "Users", label: "General Labour" },
    { value: "Layers", label: "General Service" },
];

const PAGE_SIZE = 6;

function formatPriceLabel(price?: number | null): string {
    if (typeof price === "number" && price > 0) {
        return `₹${price.toLocaleString("en-IN")}`;
    }
    return "Price on request";
}

export const CategoriesPage: React.FC = () => {
    const outletContext = useOutletContext<{
        showToast?: (msg: string, type?: "success" | "error" | "info") => void;
    } | null>();
    const showToast = useCallback(
        (msg: string, type?: "success" | "error" | "info") => {
            outletContext?.showToast?.(msg, type);
        },
        [outletContext]
    );
    const [categories, setCategories] = useState<AdminServiceCategoryItem[]>([]);
    const [summary, setSummary] = useState<AdminServiceCatalogueResponse["summary"] | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    // Search, filter & pagination
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
    const [currentPage, setCurrentPage] = useState(1);

    // Expanded category & subcategory accordions
    const [expandedCategoryIds, setExpandedCategoryIds] = useState<Record<string, boolean>>({});
    const [busyKey, setBusyKey] = useState<string | null>(null);

    // Category Create/Edit Modal
    const [categoryModalMode, setCategoryModalMode] = useState<"create" | "edit" | null>(null);
    const [editingCategory, setEditingCategory] = useState<AdminServiceCategoryItem | null>(null);
    const [catName, setCatName] = useState("");
    const [catPrice, setCatPrice] = useState("250");
    const [catDesc, setCatDesc] = useState("");
    const [catIcon, setCatIcon] = useState("Layers");
    const [catSubcategoriesText, setCatSubcategoriesText] = useState("");
    const [isSavingCategory, setIsSavingCategory] = useState(false);

    // Subcategory Create/Edit Modal
    const [subModalState, setSubModalState] = useState<{
        mode: "create" | "edit";
        category: AdminServiceCategoryItem;
        subcategory?: AdminSubcategoryItem;
    } | null>(null);
    const [subName, setSubName] = useState("");
    const [subDesc, setSubDesc] = useState("");
    const [isSavingSub, setIsSavingSub] = useState(false);

    // Service Create/Edit Modal
    const [serviceModalState, setServiceModalState] = useState<{
        mode: "create" | "edit";
        category: AdminServiceCategoryItem;
        subcategory: AdminSubcategoryItem;
        service?: AdminServiceItem;
    } | null>(null);
    const [svcName, setSvcName] = useState("");
    const [svcDesc, setSvcDesc] = useState("");
    const [svcPrice, setSvcPrice] = useState("0");
    const [svcDuration, setSvcDuration] = useState("1 - 2 hours");
    const [svcKeywords, setSvcKeywords] = useState("");
    const [isSavingService, setIsSavingService] = useState(false);

    // Questions Modal
    const [questionsCategory, setQuestionsCategory] = useState<AdminServiceCategoryItem | null>(null);
    const [draftQuestions, setDraftQuestions] = useState<AdminCategoryQuestionItem[]>([]);
    const [isSavingQuestions, setIsSavingQuestions] = useState(false);

    // Customer Portal Preview Modal
    const [previewCategory, setPreviewCategory] = useState<AdminServiceCategoryItem | null>(null);

    const loadCategories = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await getAdminServiceCategories({
                search: searchQuery,
                status: statusFilter,
            });
            setCategories(res.items);
            setSummary(res.summary);
        } catch (err) {
            setLoadError(
                err instanceof Error
                    ? err.message
                    : "Failed to load service catalogue from database."
            );
        } finally {
            setIsLoading(false);
        }
    }, [searchQuery, statusFilter]);

    useEffect(() => {
        const timer = setTimeout(() => {
            void loadCategories();
        }, 180);
        return () => clearTimeout(timer);
    }, [loadCategories]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, statusFilter]);

    const totalPages = Math.max(1, Math.ceil(categories.length / PAGE_SIZE));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedCategories = useMemo(() => {
        const start = (safePage - 1) * PAGE_SIZE;
        return categories.slice(start, start + PAGE_SIZE);
    }, [categories, safePage]);

    const toggleCategoryExpand = (id: string) => {
        setExpandedCategoryIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const replaceCategoryInState = (updated: AdminServiceCategoryItem) => {
        setCategories((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    };

    // Category Handlers
    const openCreateCategoryModal = () => {
        setCategoryModalMode("create");
        setEditingCategory(null);
        setCatName("");
        setCatPrice("250");
        setCatDesc("");
        setCatIcon("Layers");
        setCatSubcategoriesText("");
    };

    const openEditCategoryModal = (cat: AdminServiceCategoryItem) => {
        setCategoryModalMode("edit");
        setEditingCategory(cat);
        setCatName(cat.name);
        setCatPrice(String(cat.startingPrice ?? 0));
        setCatDesc(cat.description);
        setCatIcon(cat.icon || "Layers");
        setCatSubcategoriesText("");
    };

    const handleSaveCategory = async () => {
        const trimmedName = catName.trim();
        const trimmedDesc = catDesc.trim();
        const parsedPrice = Number(catPrice);

        if (!trimmedName || trimmedName.length < 2) {
            showToast("Please enter a valid category name (at least 2 characters).", "error");
            return;
        }
        if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
            showToast("Base visiting fee must be 0 or higher (0 = Price on request).", "error");
            return;
        }
        if (!trimmedDesc || trimmedDesc.length < 5) {
            showToast("Please enter a category description (at least 5 characters).", "error");
            return;
        }

        setIsSavingCategory(true);
        try {
            if (categoryModalMode === "create") {
                const parsedSubs = catSubcategoriesText
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                await createAdminServiceCategory({
                    name: trimmedName,
                    startingPrice: parsedPrice,
                    description: trimmedDesc,
                    icon: catIcon,
                    subcategories: parsedSubs.length > 0 ? parsedSubs : undefined,
                });
                showToast(`Category "${trimmedName}" created with "Other" fallback support.`, "success");
            } else if (categoryModalMode === "edit" && editingCategory) {
                await updateAdminServiceCategory(editingCategory.id, {
                    name: trimmedName,
                    startingPrice: parsedPrice,
                    description: trimmedDesc,
                    icon: catIcon,
                });
                showToast(`Category "${trimmedName}" updated.`, "success");
            }
            setCategoryModalMode(null);
            await loadCategories();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to save category.", "error");
        } finally {
            setIsSavingCategory(false);
        }
    };

    const handleToggleCategoryActive = async (cat: AdminServiceCategoryItem) => {
        setBusyKey(`cat-${cat.id}`);
        try {
            await updateAdminServiceCategory(cat.id, { active: !cat.active });
            showToast(
                `${cat.name} ${cat.active ? "deactivated" : "activated"}.`,
                cat.active ? "info" : "success"
            );
            await loadCategories();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to update category status.", "error");
        } finally {
            setBusyKey(null);
        }
    };

    // Subcategory Handlers
    const openCreateSubModal = (category: AdminServiceCategoryItem) => {
        setSubModalState({ mode: "create", category });
        setSubName("");
        setSubDesc("");
    };

    const openEditSubModal = (category: AdminServiceCategoryItem, subcategory: AdminSubcategoryItem) => {
        setSubModalState({ mode: "edit", category, subcategory });
        setSubName(subcategory.name);
        setSubDesc(subcategory.description || "");
    };

    const handleSaveSubcategory = async () => {
        if (!subModalState) return;
        const trimmedName = subName.trim();
        if (!trimmedName || trimmedName.length < 2) {
            showToast("Subcategory name must be at least 2 characters.", "error");
            return;
        }
        setIsSavingSub(true);
        try {
            let updated: AdminServiceCategoryItem;
            if (subModalState.mode === "create") {
                updated = await addAdminSubcategory(subModalState.category.id, {
                    name: trimmedName,
                    description: subDesc.trim(),
                });
                showToast(`Subcategory "${trimmedName}" added.`, "success");
            } else if (subModalState.subcategory) {
                updated = await updateAdminSubcategory(
                    subModalState.category.id,
                    subModalState.subcategory.id,
                    {
                        name: trimmedName,
                        description: subDesc.trim(),
                    }
                );
                showToast(`Subcategory "${trimmedName}" updated.`, "success");
            } else {
                return;
            }
            replaceCategoryInState(updated);
            setExpandedCategoryIds((prev) => ({ ...prev, [updated.id]: true }));
            setSubModalState(null);
            void loadCategories();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to save subcategory.", "error");
        } finally {
            setIsSavingSub(false);
        }
    };

    const handleToggleSubcategoryActive = async (
        cat: AdminServiceCategoryItem,
        sub: AdminSubcategoryItem
    ) => {
        setBusyKey(`sub-${sub.id}`);
        try {
            const updated = await updateAdminSubcategory(cat.id, sub.id, { active: !sub.active });
            replaceCategoryInState(updated);
            showToast(
                `Subcategory "${sub.name}" ${sub.active ? "deactivated" : "activated"}.`,
                sub.active ? "info" : "success"
            );
            void loadCategories();
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to update subcategory status.",
                "error"
            );
        } finally {
            setBusyKey(null);
        }
    };

    // Individual Service Handlers
    const openCreateServiceModal = (
        category: AdminServiceCategoryItem,
        subcategory: AdminSubcategoryItem
    ) => {
        setServiceModalState({ mode: "create", category, subcategory });
        setSvcName("");
        setSvcDesc("");
        setSvcPrice(String(category.startingPrice || 0));
        setSvcDuration("1 - 2 hours");
        setSvcKeywords("");
    };

    const openEditServiceModal = (
        category: AdminServiceCategoryItem,
        subcategory: AdminSubcategoryItem,
        service: AdminServiceItem
    ) => {
        setServiceModalState({ mode: "edit", category, subcategory, service });
        setSvcName(service.name);
        setSvcDesc(service.description || "");
        setSvcPrice(String(service.basePrice ?? 0));
        setSvcDuration(service.estimatedDuration || "1 - 2 hours");
        setSvcKeywords((service.keywords || []).join(", "));
    };

    const handleSaveService = async () => {
        if (!serviceModalState) return;
        const trimmedName = svcName.trim();
        const trimmedDesc = svcDesc.trim();
        const parsedPrice = Number(svcPrice);

        if (!trimmedName || trimmedName.length < 2) {
            showToast("Service name must be at least 2 characters.", "error");
            return;
        }
        if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
            showToast("Price must be 0 or higher (enter 0 for Price on request).", "error");
            return;
        }

        const keywords = svcKeywords
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean);

        setIsSavingService(true);
        try {
            let updated: AdminServiceCategoryItem;
            if (serviceModalState.mode === "create") {
                updated = await addAdminServiceItem(
                    serviceModalState.category.id,
                    serviceModalState.subcategory.id,
                    {
                        name: trimmedName,
                        description: trimmedDesc || `${trimmedName} service`,
                        basePrice: parsedPrice,
                        estimatedDuration: svcDuration.trim() || "1 - 2 hours",
                        keywords,
                    }
                );
                showToast(`Service "${trimmedName}" added.`, "success");
            } else if (serviceModalState.service) {
                updated = await updateAdminServiceItem(
                    serviceModalState.category.id,
                    serviceModalState.subcategory.id,
                    serviceModalState.service.id,
                    {
                        name: trimmedName,
                        description: trimmedDesc,
                        basePrice: parsedPrice,
                        estimatedDuration: svcDuration.trim() || "1 - 2 hours",
                        keywords,
                    }
                );
                showToast(`Service "${trimmedName}" updated.`, "success");
            } else {
                return;
            }
            replaceCategoryInState(updated);
            setServiceModalState(null);
            void loadCategories();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to save service.", "error");
        } finally {
            setIsSavingService(false);
        }
    };

    const handleToggleServiceActive = async (
        cat: AdminServiceCategoryItem,
        sub: AdminSubcategoryItem,
        svc: AdminServiceItem
    ) => {
        setBusyKey(`svc-${svc.id}`);
        try {
            const updated = await updateAdminServiceItem(cat.id, sub.id, svc.id, {
                active: !svc.active,
            });
            replaceCategoryInState(updated);
            showToast(
                `Service "${svc.name}" ${svc.active ? "deactivated" : "activated"}.`,
                svc.active ? "info" : "success"
            );
            void loadCategories();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to update service status.", "error");
        } finally {
            setBusyKey(null);
        }
    };

    // Questions Modal Handlers
    const openQuestionsModal = (cat: AdminServiceCategoryItem) => {
        setQuestionsCategory(cat);
        setDraftQuestions(
            (cat.questions || []).map((q) => ({
                ...q,
                options: q.options ? [...q.options] : [],
            }))
        );
    };

    const handleAddDraftQuestion = () => {
        setDraftQuestions((prev) => [
            ...prev,
            {
                id: `q-${Date.now()}-${prev.length + 1}`,
                prompt: "",
                type: "text",
                options: [],
                required: false,
                placeholder: "",
            },
        ]);
    };

    const handleSaveQuestions = async () => {
        if (!questionsCategory) return;
        const cleaned = draftQuestions
            .map((q) => ({
                ...q,
                prompt: q.prompt.trim(),
                options:
                    q.type === "select"
                        ? (q.options || []).map((o) => o.trim()).filter(Boolean)
                        : undefined,
                placeholder: q.placeholder?.trim() || undefined,
            }))
            .filter((q) => q.prompt.length >= 3);

        for (const q of cleaned) {
            if (q.type === "select" && (!q.options || q.options.length === 0)) {
                showToast(`Question "${q.prompt}" requires at least one option.`, "error");
                return;
            }
        }

        setIsSavingQuestions(true);
        try {
            const updated = await updateAdminCategoryQuestions(questionsCategory.id, cleaned);
            replaceCategoryInState(updated);
            showToast(`Intake questions updated for ${questionsCategory.name}.`, "success");
            setQuestionsCategory(null);
            void loadCategories();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to save intake questions.", "error");
        } finally {
            setIsSavingQuestions(false);
        }
    };

    const activeCount = summary?.activeCategoriesCount ?? 0;
    const totalCount = summary?.totalCategoriesCount ?? categories.length;
    const totalSubcategories = summary?.totalSubcategories ?? 0;
    const totalServices = summary?.totalServices ?? summary?.totalMicroServices ?? 0;
    const minBaseTariff = summary?.minBaseTariff ?? 0;
    const minTariffLabel =
        summary?.minBaseTariffCategories && summary.minBaseTariffCategories.length > 0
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
                        Centralized Service Catalogue
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Single source of truth for Categories, Subcategories, Individual Services,
                        and Customer Intake Questions across NEXORA.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => void loadCategories()}
                        disabled={isLoading}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#FAF8F5] dark:hover:bg-[#182C43] transition-colors disabled:opacity-60"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
                        <span>Refresh</span>
                    </button>
                    <button
                        type="button"
                        onClick={openCreateCategoryModal}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add Category</span>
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
                        onClick={() => void loadCategories()}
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
                    subtext="Live in Customer & Provider Portals"
                />
                <StatCard
                    title="Catalogue Depth"
                    value={`${totalServices} Services`}
                    change={`${totalSubcategories} subcategories`}
                    isPositive={totalServices > 0}
                    icon="CheckCircle2"
                    subtext="3-level Admin hierarchy"
                />
                <StatCard
                    title="Min Base Tariff"
                    value={minBaseTariff > 0 ? `₹${minBaseTariff.toLocaleString("en-IN")}` : "Price on request"}
                    change={minTariffLabel}
                    isPositive={true}
                    icon="BadgeIndianRupee"
                    subtext="Lowest active starting fee"
                />
                <StatCard
                    title="Avg Job Ticket"
                    value={bookingsCount > 0 ? `₹${avgJobTicket.toLocaleString("en-IN")}` : "₹0"}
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

            {/* Search & Status Filter Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30]">
                <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-[#83918D] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search categories, subcategories, services or keywords..."
                        className="w-full pl-9 pr-3 py-2 text-xs md:text-sm rounded-lg bg-[#FAF8F5] dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                    />
                </div>
                <div className="flex items-center gap-1.5 bg-[#FAF8F5] dark:bg-[#0A1420] p-1 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F]">
                    {(["all", "active", "inactive"] as const).map((status) => (
                        <button
                            key={status}
                            type="button"
                            onClick={() => setStatusFilter(status)}
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
                                statusFilter === status
                                    ? "bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30]"
                                    : "text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                            }`}
                        >
                            {status}
                        </button>
                    ))}
                </div>
            </div>

            {isLoading && categories.length === 0 ? (
                <div className="flex items-center justify-center py-16 text-xs text-[#576561] dark:text-[#B3C1BD] gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[#C6A56B]" />
                    <span>Loading centralized service catalogue…</span>
                </div>
            ) : paginatedCategories.length === 0 ? (
                <div className="p-10 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-center text-xs text-[#576561] dark:text-[#B3C1BD]">
                    No service categories match the current search or status filter.
                </div>
            ) : (
                <div className="space-y-4">
                    {paginatedCategories.map((cat) => {
                        const IconComp = iconComponents[cat.icon] || Zap;
                        const isExpanded = Boolean(expandedCategoryIds[cat.id]);
                        const subs = cat.subcategoryDetails || [];

                        return (
                            <div
                                key={cat.id}
                                className={`rounded-xl border bg-white dark:bg-[#101F30] shadow-xs transition-all ${
                                    cat.active
                                        ? "border-[#E9E5DD] dark:border-[#1E344F]"
                                        : "border-[#E9E5DD]/70 dark:border-[#1E344F]/70 bg-[#FAF8F5]/70 dark:bg-[#0A1420]/70 opacity-85"
                                }`}
                            >
                                {/* Category Header Row */}
                                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                    <div className="flex items-start gap-3.5 min-w-0">
                                        <button
                                            type="button"
                                            onClick={() => toggleCategoryExpand(cat.id)}
                                            aria-label={`Toggle ${cat.name} details`}
                                            className="mt-1 p-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:border-[#C6A56B]"
                                        >
                                            {isExpanded ? (
                                                <ChevronDown className="w-4 h-4" />
                                            ) : (
                                                <ChevronRight className="w-4 h-4" />
                                            )}
                                        </button>

                                        <div className="w-11 h-11 rounded-xl bg-[#C6A56B]/15 dark:bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] flex items-center justify-center shrink-0">
                                            <IconComp className="w-5 h-5" />
                                        </div>

                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                                    {cat.name}
                                                </h3>
                                                {cat.active ? (
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]">
                                                        ACTIVE
                                                    </span>
                                                ) : (
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#F2EFE9] dark:bg-[#182C43] text-[#576561] dark:text-[#B3C1BD]">
                                                        INACTIVE
                                                    </span>
                                                )}
                                                <span className="text-[11px] font-semibold text-[#9E7F46] dark:text-[#E0C797] font-mono">
                                                    {formatPriceLabel(cat.startingPrice)}
                                                </span>
                                            </div>
                                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1 line-clamp-2">
                                                {cat.description}
                                            </p>
                                            <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-[#83918D]">
                                                <span>{subs.length} Subcategories</span>
                                                <span>•</span>
                                                <span>
                                                    {cat.activeServicesCount ?? cat.servicesCount}/
                                                    {cat.servicesCount} Active Services
                                                </span>
                                                <span>•</span>
                                                <span>{cat.providersCount} Active Providers</span>
                                                <span>•</span>
                                                <span>{cat.questions?.length ?? 0} Intake Questions</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Category Actions */}
                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => setPreviewCategory(cat)}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B]"
                                        >
                                            <Eye className="w-3.5 h-3.5" />
                                            <span>Preview</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openQuestionsModal(cat)}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B]"
                                        >
                                            <HelpCircle className="w-3.5 h-3.5" />
                                            <span>Questions</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openEditCategoryModal(cat)}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B]"
                                        >
                                            <Pencil className="w-3.5 h-3.5" />
                                            <span>Edit</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => toggleCategoryExpand(cat.id)}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B]"
                                        >
                                            <span>{isExpanded ? "Hide Hierarchy" : "Manage Hierarchy"}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void handleToggleCategoryActive(cat)}
                                            disabled={busyKey === `cat-${cat.id}`}
                                            title={cat.active ? "Deactivate Category" : "Activate Category"}
                                            className="p-1 text-[#9E7F46] dark:text-[#E0C797] hover:opacity-80 disabled:opacity-50"
                                        >
                                            {cat.active ? (
                                                <ToggleRight className="w-7 h-7 text-[#16A34A] dark:text-[#4ADE80]" />
                                            ) : (
                                                <ToggleLeft className="w-7 h-7 text-[#83918D]" />
                                            )}
                                        </button>
                                    </div>
                                </div>

                                {/* Expanded 3-Level Subcategories & Services */}
                                {isExpanded && (
                                    <div className="px-5 pb-5 pt-3 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5]/60 dark:bg-[#0A1420]/50 space-y-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="text-xs font-bold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD]">
                                                Subcategories &amp; Individual Services
                                            </h4>
                                            <button
                                                type="button"
                                                onClick={() => openCreateSubModal(cat)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] text-xs font-semibold hover:opacity-90"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                <span>Add Subcategory</span>
                                            </button>
                                        </div>

                                        {subs.length === 0 ? (
                                            <div className="p-4 rounded-lg border border-dashed border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#83918D] text-center">
                                                No subcategories yet. Add a subcategory to define services.
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                {subs.map((sub) => (
                                                    <div
                                                        key={sub.id}
                                                        className={`rounded-xl border p-4 bg-white dark:bg-[#101F30] ${
                                                            sub.active
                                                                ? "border-[#E9E5DD] dark:border-[#1E344F]"
                                                                : "border-[#E9E5DD]/60 dark:border-[#1E344F]/60 opacity-75"
                                                        }`}
                                                    >
                                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E9E5DD]/70 dark:border-[#1E344F]/70">
                                                            <div>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="font-semibold text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                                                        {sub.name}
                                                                    </span>
                                                                    <span
                                                                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                                                            sub.active
                                                                                ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                                                                : "bg-[#F2EFE9] dark:bg-[#182C43] text-[#576561] dark:text-[#B3C1BD]"
                                                                        }`}
                                                                    >
                                                                        {sub.active ? "ACTIVE" : "INACTIVE"}
                                                                    </span>
                                                                    <span className="text-[11px] text-[#83918D]">
                                                                        ({sub.services.length} service
                                                                        {sub.services.length === 1 ? "" : "s"})
                                                                    </span>
                                                                </div>
                                                                {sub.description && (
                                                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                                                                        {sub.description}
                                                                    </p>
                                                                )}
                                                            </div>

                                                            <div className="flex items-center gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openCreateServiceModal(cat, sub)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E9E5DD] dark:border-[#1E344F] text-[11px] font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B]"
                                                                >
                                                                    <Plus className="w-3 h-3" />
                                                                    <span>Add Service</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditSubModal(cat, sub)}
                                                                    className="p-1.5 rounded-md border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                                                    title="Edit Subcategory"
                                                                >
                                                                    <Pencil className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        void handleToggleSubcategoryActive(cat, sub)
                                                                    }
                                                                    disabled={busyKey === `sub-${sub.id}`}
                                                                    title={
                                                                        sub.active
                                                                            ? "Deactivate Subcategory"
                                                                            : "Activate Subcategory"
                                                                    }
                                                                    className="p-0.5"
                                                                >
                                                                    {sub.active ? (
                                                                        <ToggleRight className="w-6 h-6 text-[#16A34A] dark:text-[#4ADE80]" />
                                                                    ) : (
                                                                        <ToggleLeft className="w-6 h-6 text-[#83918D]" />
                                                                    )}
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {/* Level 3: Individual Services */}
                                                        {sub.services.length === 0 ? (
                                                            <p className="text-xs text-[#83918D] pt-3">
                                                                No services added under this subcategory yet.
                                                            </p>
                                                        ) : (
                                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-3">
                                                                {sub.services.map((svc) => (
                                                                    <div
                                                                        key={svc.id}
                                                                        className={`p-3 rounded-lg border flex items-start justify-between gap-3 ${
                                                                            svc.active
                                                                                ? "border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5]/60 dark:bg-[#182C43]/40"
                                                                                : "border-[#E9E5DD]/50 dark:border-[#1E344F]/50 bg-[#F2EFE9]/50 dark:bg-[#0A1420]/50 opacity-70"
                                                                        }`}
                                                                    >
                                                                        <div className="min-w-0">
                                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                                <span className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                                                    {svc.name}
                                                                                </span>
                                                                                <span
                                                                                    className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                                                                                        svc.active
                                                                                            ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                                                                            : "bg-[#E9E5DD] dark:bg-[#182C43] text-[#576561] dark:text-[#B3C1BD]"
                                                                                    }`}
                                                                                >
                                                                                    {svc.active ? "ACTIVE" : "INACTIVE"}
                                                                                </span>
                                                                            </div>
                                                                            <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD] mt-1 line-clamp-2">
                                                                                {svc.description}
                                                                            </p>
                                                                            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-[#83918D]">
                                                                                <span className="font-mono font-semibold text-[#9E7F46] dark:text-[#E0C797]">
                                                                                    {formatPriceLabel(svc.basePrice)}
                                                                                </span>
                                                                                <span className="inline-flex items-center gap-1">
                                                                                    <Clock className="w-3 h-3" />
                                                                                    {svc.estimatedDuration}
                                                                                </span>
                                                                            </div>
                                                                            {svc.keywords && svc.keywords.length > 0 && (
                                                                                <div className="flex flex-wrap items-center gap-1 mt-1.5">
                                                                                    <Tag className="w-3 h-3 text-[#83918D]" />
                                                                                    {svc.keywords.slice(0, 4).map((kw) => (
                                                                                        <span
                                                                                            key={kw}
                                                                                            className="px-1.5 py-0.5 rounded bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-[10px] text-[#576561] dark:text-[#B3C1BD]"
                                                                                        >
                                                                                            {kw}
                                                                                        </span>
                                                                                    ))}
                                                                                </div>
                                                                            )}
                                                                        </div>

                                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    openEditServiceModal(cat, sub, svc)
                                                                                }
                                                                                className="p-1.5 rounded-md border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                                                                title="Edit Service"
                                                                            >
                                                                                <Pencil className="w-3 h-3" />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    void handleToggleServiceActive(
                                                                                        cat,
                                                                                        sub,
                                                                                        svc
                                                                                    )
                                                                                }
                                                                                disabled={busyKey === `svc-${svc.id}`}
                                                                                title={
                                                                                    svc.active
                                                                                        ? "Deactivate Service"
                                                                                        : "Activate Service"
                                                                                }
                                                                            >
                                                                                {svc.active ? (
                                                                                    <ToggleRight className="w-6 h-6 text-[#16A34A] dark:text-[#4ADE80]" />
                                                                                ) : (
                                                                                    <ToggleLeft className="w-6 h-6 text-[#83918D]" />
                                                                                )}
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between pt-2 text-xs text-[#576561] dark:text-[#B3C1BD]">
                            <span>
                                Page {safePage} of {totalPages} ({categories.length} categories)
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={safePage <= 1}
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    className="px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] disabled:opacity-50"
                                >
                                    Previous
                                </button>
                                <button
                                    type="button"
                                    disabled={safePage >= totalPages}
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    className="px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] disabled:opacity-50"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Category Create / Edit Modal */}
            {categoryModalMode && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/65 backdrop-blur-xs">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden">
                        <div className="p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                    <Layers className="w-5 h-5 text-[#C6A56B]" />
                                    {categoryModalMode === "create" ? "Add Service Category" : "Edit Service Category"}
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setCategoryModalMode(null)}
                                    className="text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Category Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={catName}
                                        onChange={(e) => setCatName(e.target.value)}
                                        placeholder="e.g. Appliance Technician"
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1]"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            Base Visiting Fee (₹) *
                                        </label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={catPrice}
                                            onChange={(e) => setCatPrice(e.target.value)}
                                            className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] font-mono"
                                        />
                                        <span className="text-[10px] text-[#83918D]">
                                            0 displays "Price on request"
                                        </span>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            Icon
                                        </label>
                                        <select
                                            value={catIcon}
                                            onChange={(e) => setCatIcon(e.target.value)}
                                            className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1]"
                                        >
                                            {ICON_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {categoryModalMode === "create" && (
                                    <div>
                                        <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            Initial Subcategories (comma-separated)
                                        </label>
                                        <input
                                            type="text"
                                            value={catSubcategoriesText}
                                            onChange={(e) => setCatSubcategoriesText(e.target.value)}
                                            placeholder="e.g. Diagnostics, Installation ('Other' added automatically)"
                                            className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1]"
                                        />
                                    </div>
                                )}

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Description *
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={catDesc}
                                        onChange={(e) => setCatDesc(e.target.value)}
                                        placeholder="Describe services covered under this category..."
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] resize-none"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setCategoryModalMode(null)}
                                disabled={isSavingCategory}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD]"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleSaveCategory()}
                                disabled={isSavingCategory}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] disabled:opacity-60"
                            >
                                {isSavingCategory
                                    ? "Saving..."
                                    : categoryModalMode === "create"
                                    ? "Create Category"
                                    : "Save Changes"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Subcategory Create / Edit Modal */}
            {subModalState && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/65 backdrop-blur-xs">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden">
                        <div className="p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {subModalState.mode === "create" ? "Add Subcategory" : "Edit Subcategory"} —{" "}
                                    {subModalState.category.name}
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setSubModalState(null)}
                                    className="text-[#83918D] hover:text-[#101F30]"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Subcategory Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={subName}
                                        onChange={(e) => setSubName(e.target.value)}
                                        placeholder="e.g. Inverter & Backup"
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Description
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={subDesc}
                                        onChange={(e) => setSubDesc(e.target.value)}
                                        placeholder="Short description of this subcategory..."
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] resize-none"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setSubModalState(null)}
                                disabled={isSavingSub}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleSaveSubcategory()}
                                disabled={isSavingSub}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30]"
                            >
                                {isSavingSub ? "Saving..." : "Save Subcategory"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Service Create / Edit Modal */}
            {serviceModalState && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/65 backdrop-blur-xs">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden">
                        <div className="p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {serviceModalState.mode === "create" ? "Add Service" : "Edit Service"} —{" "}
                                    {serviceModalState.subcategory.name}
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setServiceModalState(null)}
                                    className="text-[#83918D] hover:text-[#101F30]"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Service Title *
                                    </label>
                                    <input
                                        type="text"
                                        value={svcName}
                                        onChange={(e) => setSvcName(e.target.value)}
                                        placeholder="e.g. Ceiling Fan Installation"
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1]"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            Base Price (₹)
                                        </label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={svcPrice}
                                            onChange={(e) => setSvcPrice(e.target.value)}
                                            className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] font-mono"
                                        />
                                        <span className="text-[10px] text-[#83918D]">
                                            0 = Price on request
                                        </span>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            Est. Duration
                                        </label>
                                        <input
                                            type="text"
                                            value={svcDuration}
                                            onChange={(e) => setSvcDuration(e.target.value)}
                                            placeholder="1 - 2 hours"
                                            className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1]"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Description *
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={svcDesc}
                                        onChange={(e) => setSvcDesc(e.target.value)}
                                        placeholder="Describe scope of work..."
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] resize-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Search Keywords (comma-separated)
                                    </label>
                                    <input
                                        type="text"
                                        value={svcKeywords}
                                        onChange={(e) => setSvcKeywords(e.target.value)}
                                        placeholder="fan, regulator, wiring"
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1]"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setServiceModalState(null)}
                                disabled={isSavingService}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleSaveService()}
                                disabled={isSavingService}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30]"
                            >
                                {isSavingService ? "Saving..." : "Save Service"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Category Intake Questions Modal */}
            {questionsCategory && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/65 backdrop-blur-xs">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
                        <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between">
                            <div>
                                <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    Service Request Intake Questions — {questionsCategory.name}
                                </h3>
                                <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                    Shown dynamically in Customer Portal service discovery &amp; request forms.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setQuestionsCategory(null)}
                                className="text-[#83918D] hover:text-[#101F30]"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-3 flex-1">
                            {draftQuestions.length === 0 ? (
                                <p className="text-xs text-[#83918D] text-center py-6">
                                    No custom intake questions configured yet.
                                </p>
                            ) : (
                                draftQuestions.map((q, idx) => (
                                    <div
                                        key={q.id}
                                        className="p-3.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43]/50 space-y-2.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                                Question #{idx + 1}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setDraftQuestions((prev) =>
                                                        prev.filter((_, i) => i !== idx)
                                                    )
                                                }
                                                className="text-red-500 hover:text-red-600 p-1"
                                                title="Remove question"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <input
                                            type="text"
                                            value={q.prompt}
                                            onChange={(e) =>
                                                setDraftQuestions((prev) =>
                                                    prev.map((item, i) =>
                                                        i === idx ? { ...item, prompt: e.target.value } : item
                                                    )
                                                )
                                            }
                                            placeholder="Enter question prompt for customers..."
                                            className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]"
                                        />

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                                            <select
                                                value={q.type}
                                                onChange={(e) =>
                                                    setDraftQuestions((prev) =>
                                                        prev.map((item, i) =>
                                                            i === idx
                                                                ? {
                                                                      ...item,
                                                                      type: e.target.value as
                                                                          | "select"
                                                                          | "text"
                                                                          | "boolean",
                                                                  }
                                                                : item
                                                        )
                                                    )
                                                }
                                                className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]"
                                            >
                                                <option value="text">Text Input</option>
                                                <option value="select">Multiple Choice</option>
                                                <option value="boolean">Yes / No</option>
                                            </select>

                                            <label className="inline-flex items-center gap-2 text-xs text-[#101F30] dark:text-[#F8F6F1]">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(q.required)}
                                                    onChange={(e) =>
                                                        setDraftQuestions((prev) =>
                                                            prev.map((item, i) =>
                                                                i === idx
                                                                    ? { ...item, required: e.target.checked }
                                                                    : item
                                                            )
                                                        )
                                                    }
                                                />
                                                Required field
                                            </label>

                                            {q.type === "text" && (
                                                <input
                                                    type="text"
                                                    value={q.placeholder || ""}
                                                    onChange={(e) =>
                                                        setDraftQuestions((prev) =>
                                                            prev.map((item, i) =>
                                                                i === idx
                                                                    ? { ...item, placeholder: e.target.value }
                                                                    : item
                                                            )
                                                        )
                                                    }
                                                    placeholder="Optional placeholder..."
                                                    className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]"
                                                />
                                            )}
                                        </div>

                                        {q.type === "select" && (
                                            <input
                                                type="text"
                                                value={(q.options || []).join(", ")}
                                                onChange={(e) =>
                                                    setDraftQuestions((prev) =>
                                                        prev.map((item, i) =>
                                                            i === idx
                                                                ? {
                                                                      ...item,
                                                                      options: e.target.value
                                                                          .split(",")
                                                                          .map((s) => s.trim()),
                                                                  }
                                                                : item
                                                        )
                                                    )
                                                }
                                                placeholder="Options (comma-separated, e.g. Split AC, Window AC, Cassette AC)"
                                                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]"
                                            />
                                        )}
                                    </div>
                                ))
                            )}

                            <button
                                type="button"
                                onClick={handleAddDraftQuestion}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-[#C6A56B] text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797]"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Intake Question</span>
                            </button>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setQuestionsCategory(null)}
                                disabled={isSavingQuestions}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleSaveQuestions()}
                                disabled={isSavingQuestions}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30]"
                            >
                                {isSavingQuestions ? "Saving..." : "Save Questions"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Customer Portal Live Preview Modal */}
            {previewCategory && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/65 backdrop-blur-xs">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden">
                        <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between">
                            <div>
                                <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                    <Eye className="w-4 h-4 text-[#C6A56B]" />
                                    Customer Portal Preview
                                </h3>
                                <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                    Only active subcategories and services appear to customers.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewCategory(null)}
                                className="text-[#83918D] hover:text-[#101F30]"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4">
                            {!previewCategory.active ? (
                                <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
                                    This category is currently <strong>INACTIVE</strong> and is hidden from
                                    Customer &amp; Provider selection.
                                </div>
                            ) : (
                                <>
                                    <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F]">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                                {previewCategory.name}
                                            </h4>
                                            <span className="text-xs font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                                {previewCategory.startingPrice > 0
                                                    ? `From ₹${previewCategory.startingPrice.toLocaleString("en-IN")}`
                                                    : "Price on request"}
                                            </span>
                                        </div>
                                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                            {previewCategory.description}
                                        </p>
                                    </div>

                                    {(previewCategory.subcategoryDetails || [])
                                        .filter((s) => s.active)
                                        .map((sub) => {
                                            const activeServices = sub.services.filter((svc) => svc.active);
                                            return (
                                                <div key={sub.id} className="space-y-2">
                                                    <h5 className="text-xs font-bold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD]">
                                                        {sub.name}
                                                    </h5>
                                                    {activeServices.length === 0 ? (
                                                        <p className="text-xs text-[#83918D]">
                                                            No active services in this subcategory.
                                                        </p>
                                                    ) : (
                                                        <div className="space-y-2">
                                                            {activeServices.map((svc) => (
                                                                <div
                                                                    key={svc.id}
                                                                    className="p-3 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-3"
                                                                >
                                                                    <div>
                                                                        <p className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                                            {svc.name}
                                                                        </p>
                                                                        <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                                                            {svc.description}
                                                                        </p>
                                                                    </div>
                                                                    <span className="text-xs font-semibold text-[#9E7F46] dark:text-[#E0C797] shrink-0">
                                                                        {formatPriceLabel(svc.basePrice)}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}

                                    {previewCategory.questions && previewCategory.questions.length > 0 && (
                                        <div className="pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                                            <h5 className="text-xs font-bold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD]">
                                                Intake Questions Preview
                                            </h5>
                                            <ul className="space-y-1.5 text-xs text-[#101F30] dark:text-[#F8F6F1]">
                                                {previewCategory.questions.map((q) => (
                                                    <li key={q.id} className="flex items-center gap-2">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#C6A56B]" />
                                                        <span>
                                                            {q.prompt}{" "}
                                                            {q.required && (
                                                                <span className="text-red-500">*</span>
                                                            )}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CategoriesPage;
