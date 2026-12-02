import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import {
    Search,
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Users,
    ChevronRight,
    ArrowRight,
    ArrowLeft,
    AlertCircle,
    RefreshCw,
    Clock,
    HelpCircle,
    Layers,
    CheckCircle2,
} from "lucide-react";
import {
    getServiceCategories,
    searchServiceCatalogue,
    type CategoryQuestionItem,
    type ServiceCatalogueServiceItem,
    type ServiceCatalogueSubcategoryItem,
    type ServiceCategoryItem,
    type ServiceSearchMatch,
} from "../../features/customer/customerApi";

export const ExploreServicesPage: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();

    const queryCat = searchParams.get("cat") || "";
    const querySub = searchParams.get("sub") || "";
    const querySvc = searchParams.get("svc") || "";
    const querySearch = searchParams.get("q") || "";

    const [categories, setCategories] = useState<ServiceCategoryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>(querySearch);
    const [searchResults, setSearchResults] = useState<ServiceSearchMatch[] | null>(
        null
    );
    const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>(
        {}
    );

    const loadCategories = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await getServiceCategories();
            setCategories(data);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load service categories."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadCategories();
    }, [loadCategories]);

    useEffect(() => {
        setSearch(querySearch);
    }, [querySearch]);

    const runKeywordSearch = useCallback(async (keyword: string) => {
        const trimmed = keyword.trim();
        if (!trimmed) {
            setSearchResults(null);
            return;
        }
        setSearching(true);
        setError(null);
        try {
            const res = await searchServiceCatalogue(trimmed);
            setSearchResults(res.services || []);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Service search is temporarily unavailable."
            );
            setSearchResults([]);
        } finally {
            setSearching(false);
        }
    }, []);

    useEffect(() => {
        const trimmed = search.trim();
        if (!trimmed) {
            setSearchResults(null);
            return;
        }
        const timer = setTimeout(() => {
            void runKeywordSearch(trimmed);
        }, 180);
        return () => clearTimeout(timer);
    }, [search, runKeywordSearch]);

    const getIcon = (slug: string) => {
        switch (slug) {
            case "electrician":
                return <Zap className="w-5 h-5 text-amber-500" />;
            case "plumber":
                return <Droplets className="w-5 h-5 text-blue-500" />;
            case "carpenter":
                return <Hammer className="w-5 h-5 text-amber-700" />;
            case "ac-technician":
                return <Wind className="w-5 h-5 text-cyan-500" />;
            case "home-cleaning":
                return <Sparkles className="w-5 h-5 text-emerald-500" />;
            case "painter":
                return <Paintbrush className="w-5 h-5 text-purple-500" />;
            default:
                return <Users className="w-5 h-5 text-[#C6A56B]" />;
        }
    };

    const getSubcategoryDetails = (
        cat: ServiceCategoryItem
    ): ServiceCatalogueSubcategoryItem[] => {
        if (cat.subcategoryDetails && cat.subcategoryDetails.length > 0) {
            return cat.subcategoryDetails.filter((s) => s.active !== false);
        }
        return (cat.subcategories || []).map((name, idx) => ({
            id: `${cat.id}-sub-${idx}`,
            name,
            slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            description: `${cat.name} service scope`,
            active: true,
            services: [],
        }));
    };

    const activeCategory = useMemo(() => {
        if (!queryCat || queryCat === "All") return null;
        return (
            categories.find(
                (c) =>
                    c.slug.toLowerCase() === queryCat.toLowerCase() ||
                    c.name.toLowerCase() === queryCat.toLowerCase() ||
                    c.id === queryCat
            ) || null
        );
    }, [categories, queryCat]);

    const activeSubcategories = useMemo(
        () => (activeCategory ? getSubcategoryDetails(activeCategory) : []),
        [activeCategory]
    );

    const activeSubcategory = useMemo(() => {
        if (!activeCategory || !querySub) return null;
        return (
            activeSubcategories.find(
                (sub) =>
                    sub.slug.toLowerCase() === querySub.toLowerCase() ||
                    sub.name.toLowerCase() === querySub.toLowerCase() ||
                    sub.id === querySub
            ) || null
        );
    }, [activeCategory, activeSubcategories, querySub]);

    const activeService = useMemo(() => {
        if (!activeSubcategory || !querySvc) return null;
        return (
            activeSubcategory.services.find(
                (svc) =>
                    svc.slug.toLowerCase() === querySvc.toLowerCase() ||
                    svc.name.toLowerCase() === querySvc.toLowerCase() ||
                    svc.id === querySvc
            ) || null
        );
    }, [activeSubcategory, querySvc]);

    const navigateToCategory = (cat: ServiceCategoryItem | null) => {
        const next = new URLSearchParams();
        if (search.trim()) next.set("q", search.trim());
        if (cat) next.set("cat", cat.slug);
        setSearchParams(next);
    };

    const navigateToSubcategory = (
        cat: ServiceCategoryItem,
        sub: ServiceCatalogueSubcategoryItem
    ) => {
        const next = new URLSearchParams();
        if (search.trim()) next.set("q", search.trim());
        next.set("cat", cat.slug);
        next.set("sub", sub.slug);
        setSearchParams(next);
    };

    const navigateToService = (
        catSlug: string,
        subSlug: string,
        svcSlug: string
    ) => {
        const next = new URLSearchParams();
        if (search.trim()) next.set("q", search.trim());
        next.set("cat", catSlug);
        next.set("sub", subSlug);
        next.set("svc", svcSlug);
        setSearchParams(next);
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
        const next = new URLSearchParams(searchParams);
        if (value.trim()) {
            next.set("q", value);
        } else {
            next.delete("q");
        }
        setSearchParams(next, { replace: true });
    };

    const handleRequestService = (
        categoryName: string,
        subcategoryName?: string,
        serviceName?: string
    ) => {
        const params = new URLSearchParams({ cat: categoryName });
        if (subcategoryName) params.set("sub", subcategoryName);
        if (serviceName) params.set("service", serviceName);
        navigate(`/customer/requests?${params.toString()}`);
    };

    const renderQuestionControl = (question: CategoryQuestionItem) => {
        const value = questionAnswers[question.id] ?? "";
        if (question.type === "select") {
            return (
                <select
                    id={`question-${question.id}`}
                    aria-label={question.prompt}
                    value={value}
                    onChange={(e) =>
                        setQuestionAnswers((prev) => ({
                            ...prev,
                            [question.id]: e.target.value,
                        }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                >
                    <option value="">Select an option…</option>
                    {(question.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                            {opt}
                        </option>
                    ))}
                </select>
            );
        }
        if (question.type === "boolean") {
            return (
                <div className="flex items-center gap-2">
                    {["Yes", "No"].map((choice) => (
                        <button
                            key={choice}
                            type="button"
                            onClick={() =>
                                setQuestionAnswers((prev) => ({
                                    ...prev,
                                    [question.id]: choice,
                                }))
                            }
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                                value === choice
                                    ? "bg-[#C6A56B] text-[#0A1420] border-[#C6A56B]"
                                    : "bg-white dark:bg-[#101F30] text-[#576561] dark:text-[#B3C1BD] border-[#E9E5DD] dark:border-[#1E344F]"
                            }`}
                        >
                            {choice}
                        </button>
                    ))}
                </div>
            );
        }
        return (
            <input
                id={`question-${question.id}`}
                aria-label={question.prompt}
                type="text"
                value={value}
                onChange={(e) =>
                    setQuestionAnswers((prev) => ({
                        ...prev,
                        [question.id]: e.target.value,
                    }))
                }
                placeholder={question.placeholder || "Enter additional detail…"}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
            />
        );
    };

    const renderQuestionsSection = (
        questions: CategoryQuestionItem[] | undefined,
        categoryName: string
    ) => {
        if (!questions || questions.length === 0) return null;
        return (
            <div
                data-testid="category-questions-panel"
                className="rounded-2xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] p-5 space-y-4"
            >
                <div className="flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-[#C6A56B]" />
                    <div>
                        <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            {categoryName} Diagnostic Questions
                        </h4>
                        <p className="text-[11px] text-[#83918D]">
                            Helpful pre-visit details configured for {categoryName} bookings
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {questions.map((q) => (
                        <div key={q.id} className="space-y-1.5">
                            <label
                                htmlFor={q.type !== "boolean" ? `question-${q.id}` : undefined}
                                className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]"
                            >
                                {q.prompt}
                                {q.required && (
                                    <span className="text-[#9E7F46] dark:text-[#C6A56B] ml-1">
                                        *
                                    </span>
                                )}
                            </label>
                            {renderQuestionControl(q)}
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    const filteredCategories = useMemo(() => {
        const needle = search.trim().toLowerCase();
        if (!needle) return categories;
        return categories.filter((c) => {
            const subs = getSubcategoryDetails(c);
            return (
                c.name.toLowerCase().includes(needle) ||
                c.description.toLowerCase().includes(needle) ||
                subs.some(
                    (s) =>
                        s.name.toLowerCase().includes(needle) ||
                        s.description.toLowerCase().includes(needle) ||
                        s.services.some(
                            (svc) =>
                                svc.name.toLowerCase().includes(needle) ||
                                svc.description.toLowerCase().includes(needle) ||
                                (svc.keywords || []).some((kw) =>
                                    kw.toLowerCase().includes(needle)
                                )
                        )
                )
            );
        });
    }, [categories, search]);

    return (
        <div className="space-y-6">
            {/* Header & Keyword Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Explore Service Directory
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Browse active categories, subcategories, individual services, and diagnostic requirements
                    </p>
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void runKeywordSearch(search);
                    }}
                    className="relative w-full sm:w-80 flex items-center gap-2"
                >
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                        <input
                            type="text"
                            aria-label="Search service catalogue"
                            value={search}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            placeholder="Search Electrician, Inverter, Leak repair…"
                            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>
                    {search.trim() && (
                        <button
                            type="button"
                            onClick={() => handleSearchChange("")}
                            className="px-2.5 py-2 text-xs font-bold rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                        >
                            Clear
                        </button>
                    )}
                </form>
            </div>

            {error && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs"
                >
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadCategories()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {/* Category Quick Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                <button
                    type="button"
                    onClick={() => navigateToCategory(null)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        !activeCategory
                            ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                            : "bg-white dark:bg-[#101F30] text-[#576561] dark:text-[#83918D] border border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]"
                    }`}
                >
                    All Services ({categories.length})
                </button>
                {categories.map((cat) => (
                    <button
                        key={cat.id}
                        type="button"
                        onClick={() => navigateToCategory(cat)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                            activeCategory?.id === cat.id
                                ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                : "bg-white dark:bg-[#101F30] text-[#576561] dark:text-[#83918D] border border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]"
                        }`}
                    >
                        <span>{cat.name}</span>
                    </button>
                ))}
            </div>

            {/* Hierarchical Breadcrumb (Category -> Subcategory -> Service) */}
            {(activeCategory || activeSubcategory || activeService) && (
                <nav
                    aria-label="Service catalogue breadcrumb"
                    className="flex flex-wrap items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                >
                    <button
                        type="button"
                        onClick={() => navigateToCategory(null)}
                        className="font-bold text-[#C6A56B] hover:underline"
                    >
                        All Categories
                    </button>
                    {activeCategory && (
                        <>
                            <ChevronRight className="w-3.5 h-3.5 text-[#83918D]" />
                            <button
                                type="button"
                                onClick={() => navigateToCategory(activeCategory)}
                                className={`font-bold ${
                                    activeSubcategory
                                        ? "text-[#C6A56B] hover:underline"
                                        : "text-[#101F30] dark:text-[#F8F6F1]"
                                }`}
                            >
                                {activeCategory.name}
                            </button>
                        </>
                    )}
                    {activeSubcategory && (
                        <>
                            <ChevronRight className="w-3.5 h-3.5 text-[#83918D]" />
                            <button
                                type="button"
                                onClick={() =>
                                    activeCategory &&
                                    navigateToSubcategory(activeCategory, activeSubcategory)
                                }
                                className={`font-bold ${
                                    activeService
                                        ? "text-[#C6A56B] hover:underline"
                                        : "text-[#101F30] dark:text-[#F8F6F1]"
                                }`}
                            >
                                {activeSubcategory.name}
                            </button>
                        </>
                    )}
                    {activeService && (
                        <>
                            <ChevronRight className="w-3.5 h-3.5 text-[#83918D]" />
                            <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                {activeService.name}
                            </span>
                        </>
                    )}
                </nav>
            )}

            {/* Keyword Search Results Panel */}
            {search.trim() && (
                <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                                Matching Services for &ldquo;{search.trim()}&rdquo;
                            </h3>
                            <p className="text-[11px] text-[#83918D]">
                                {searching
                                    ? "Searching active service catalogue…"
                                    : `${(searchResults || []).length} matching individual service${
                                          (searchResults || []).length === 1 ? "" : "s"
                                      } found`}
                            </p>
                        </div>
                    </div>

                    {!searching && searchResults && searchResults.length === 0 ? (
                        <div className="p-6 text-center rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-dashed border-[#E9E5DD] dark:border-[#1E344F] space-y-1">
                            <p className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                No matching services found for &ldquo;{search.trim()}&rdquo;
                            </p>
                            <p className="text-[11px] text-[#83918D]">
                                Try a broader keyword or browse the 7 active categories below.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(searchResults || []).map((hit) => (
                                <div
                                    key={hit.id}
                                    className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] flex flex-col justify-between gap-3"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#C6A56B]">
                                                {hit.categoryName} → {hit.subcategoryName}
                                            </span>
                                            <span className="text-xs font-black text-[#C6A56B]">
                                                {hit.basePrice > 0
                                                    ? `₹${hit.basePrice.toLocaleString("en-IN")}`
                                                    : "Price on request"}
                                            </span>
                                        </div>
                                        <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {hit.name}
                                        </h4>
                                        <p className="text-xs text-[#576561] dark:text-[#83918D]">
                                            {hit.description}
                                        </p>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                        <span className="text-[11px] text-[#83918D] flex items-center gap-1">
                                            <Clock className="w-3 h-3" /> {hit.estimatedDuration}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    navigateToService(
                                                        hit.categorySlug,
                                                        hit.subcategorySlug,
                                                        hit.slug
                                                    )
                                                }
                                                className="px-3 py-1.5 rounded-lg bg-[#101F30] text-[#F8F6F1] text-[11px] font-bold hover:bg-[#182C43]"
                                            >
                                                Open Service
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleRequestService(
                                                        hit.categoryName,
                                                        hit.subcategoryName,
                                                        hit.name
                                                    )
                                                }
                                                className="px-3 py-1.5 rounded-lg bg-[#C6A56B] text-[#0A1420] text-[11px] font-black hover:bg-[#E0C797]"
                                            >
                                                Book
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Main Content Switch: Loading / Level 4 Service Detail / Level 3 Services / Level 2 Subcategories / Level 1 Categories */}
            {loading ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#83918D]">
                    Loading service categories…
                </div>
            ) : activeCategory && activeSubcategory && activeService ? (
                /* LEVEL 4: Individual Service Detail View */
                <div className="space-y-5">
                    <button
                        type="button"
                        onClick={() =>
                            navigateToSubcategory(activeCategory, activeSubcategory)
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C6A56B] hover:underline"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to {activeSubcategory.name}
                    </button>

                    <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-6 shadow-sm space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="flex items-start gap-3">
                                <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                    {getIcon(activeCategory.slug)}
                                </div>
                                <div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#C6A56B]">
                                        {activeCategory.name} • {activeSubcategory.name}
                                    </span>
                                    <h3 className="text-lg font-black text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                                        {activeService.name}
                                    </h3>
                                    <p className="text-xs text-[#576561] dark:text-[#83918D] mt-1">
                                        {activeService.description}
                                    </p>
                                </div>
                            </div>
                            <div className="text-left sm:text-right shrink-0">
                                <div className="text-lg font-black text-[#C6A56B]">
                                    {activeService.basePrice > 0
                                        ? `₹${activeService.basePrice.toLocaleString("en-IN")}`
                                        : "Price on request"}
                                </div>
                                <div className="text-[11px] text-[#83918D] flex items-center sm:justify-end gap-1">
                                    <Clock className="w-3 h-3" /> {activeService.estimatedDuration}
                                </div>
                            </div>
                        </div>

                        {renderQuestionsSection(activeCategory.questions, activeCategory.name)}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <span className="text-xs text-[#83918D] flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                Transparent base inspection tariff before add-on spares
                            </span>
                            <button
                                type="button"
                                onClick={() =>
                                    handleRequestService(
                                        activeCategory.name,
                                        activeSubcategory.name,
                                        activeService.name
                                    )
                                }
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition shadow-sm"
                            >
                                <span>Request This Service</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            ) : activeCategory && activeSubcategory ? (
                /* LEVEL 3: Individual Services inside Selected Subcategory */
                <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <button
                                type="button"
                                onClick={() => navigateToCategory(activeCategory)}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C6A56B] hover:underline mb-2"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" /> Back to {activeCategory.name} Subcategories
                            </button>
                            <h3 className="text-lg font-black text-[#101F30] dark:text-[#F8F6F1]">
                                {activeSubcategory.name}
                            </h3>
                            <p className="text-xs text-[#83918D]">
                                {activeSubcategory.description}
                            </p>
                        </div>
                    </div>

                    {activeSubcategory.services.length === 0 ? (
                        <div className="p-8 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-3">
                            <p className="text-xs text-[#83918D]">
                                No individual service items configured under this subcategory yet.
                            </p>
                            <button
                                type="button"
                                onClick={() =>
                                    handleRequestService(activeCategory.name, activeSubcategory.name)
                                }
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C6A56B] text-[#0A1420] text-xs font-black"
                            >
                                Request {activeSubcategory.name} <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {activeSubcategory.services.map((svc: ServiceCatalogueServiceItem) => (
                                <div
                                    key={svc.id}
                                    className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-[#C6A56B] transition"
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-start justify-between gap-3">
                                            <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                {svc.name}
                                            </h4>
                                            <span className="text-xs font-black text-[#C6A56B] bg-[#C6A56B]/10 px-2.5 py-1 rounded-md shrink-0">
                                                {svc.basePrice > 0
                                                    ? `₹${svc.basePrice.toLocaleString("en-IN")}`
                                                    : "Price on request"}
                                            </span>
                                        </div>
                                        <p className="text-xs text-[#576561] dark:text-[#83918D]">
                                            {svc.description}
                                        </p>
                                        <p className="text-[11px] text-[#83918D] flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5 text-[#C6A56B]" />
                                            Estimated duration: {svc.estimatedDuration}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 pt-3 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                navigateToService(
                                                    activeCategory.slug,
                                                    activeSubcategory.slug,
                                                    svc.slug
                                                )
                                            }
                                            className="flex-1 py-2 rounded-xl bg-[#101F30] hover:bg-[#182C43] text-[#F8F6F1] text-xs font-bold transition"
                                        >
                                            View Service
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleRequestService(
                                                    activeCategory.name,
                                                    activeSubcategory.name,
                                                    svc.name
                                                )
                                            }
                                            className="px-4 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition inline-flex items-center gap-1"
                                        >
                                            <span>Book</span>
                                            <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {renderQuestionsSection(activeCategory.questions, activeCategory.name)}
                </div>
            ) : activeCategory ? (
                /* LEVEL 2: Subcategories & Category Questions for Selected Category */
                <div className="space-y-5">
                    <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                {getIcon(activeCategory.slug)}
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-[#101F30] dark:text-[#F8F6F1]">
                                    {activeCategory.name}
                                </h3>
                                <p className="text-xs text-[#83918D]">
                                    {activeCategory.description}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => navigateToCategory(null)}
                                className="px-3.5 py-2 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#576561] dark:text-[#B3C1BD] hover:border-[#C6A56B]"
                            >
                                All Categories
                            </button>
                            <Link
                                to={`/customer/requests?cat=${encodeURIComponent(activeCategory.name)}`}
                                className="px-4 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black inline-flex items-center gap-1"
                            >
                                <span>Book Category</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>

                    {activeSubcategories.length === 0 ? (
                        <div className="p-8 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#83918D]">
                            No active subcategories configured for {activeCategory.name}.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {activeSubcategories.map((sub) => (
                                <div
                                    key={sub.id}
                                    className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-[#C6A56B] transition"
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#C6A56B]">
                                                <Layers className="w-3 h-3" /> Subcategory
                                            </span>
                                            <span className="text-[11px] font-bold text-[#83918D]">
                                                {sub.services.length} service
                                                {sub.services.length === 1 ? "" : "s"}
                                            </span>
                                        </div>
                                        <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {sub.name}
                                        </h4>
                                        <p className="text-xs text-[#576561] dark:text-[#83918D]">
                                            {sub.description}
                                        </p>
                                        {sub.services.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {sub.services.slice(0, 2).map((svc) => (
                                                    <span
                                                        key={svc.id}
                                                        className="px-2 py-0.5 rounded text-[11px] bg-[#F8F6F1] dark:bg-[#0A1420] text-[#576561] dark:text-[#B3C1BD]"
                                                    >
                                                        {svc.name} ({svc.basePrice > 0 ? `₹${svc.basePrice.toLocaleString("en-IN")}` : "Price on request"})
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 pt-3 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                        <button
                                            type="button"
                                            onClick={() => navigateToSubcategory(activeCategory, sub)}
                                            className="flex-1 py-2.5 rounded-xl bg-[#101F30] hover:bg-[#182C43] text-[#F8F6F1] text-xs font-bold transition inline-flex items-center justify-center gap-1"
                                        >
                                            <span>View Services</span>
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleRequestService(activeCategory.name, sub.name)
                                            }
                                            className="px-3.5 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition"
                                        >
                                            Request
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {renderQuestionsSection(activeCategory.questions, activeCategory.name)}
                </div>
            ) : filteredCategories.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        No matching services found
                    </h3>
                    <p className="text-xs text-[#83918D]">
                        Try clearing your search filter or selecting a different category.
                    </p>
                </div>
            ) : (
                /* LEVEL 1: All Active Categories */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredCategories.map((cat) => {
                        const subDetails = getSubcategoryDetails(cat);
                        return (
                            <div
                                key={cat.id}
                                className="flex flex-col justify-between rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm hover:border-[#C6A56B] transition-all"
                            >
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                            {getIcon(cat.slug)}
                                        </div>
                                        <span className="text-xs font-black text-[#C6A56B] bg-[#C6A56B]/10 px-2.5 py-1 rounded-md">
                                            {cat.startingPrice > 0
                                                ? `Starts at ₹${cat.startingPrice.toLocaleString("en-IN")}`
                                                : "Price on request"}
                                        </span>
                                    </div>

                                    <div>
                                        <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {cat.name}
                                        </h3>
                                        <p className="text-xs text-[#576561] dark:text-[#83918D] mt-1 line-clamp-2">
                                            {cat.description}
                                        </p>
                                    </div>

                                    <div className="space-y-1.5 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                        <span className="text-[10px] uppercase font-bold text-[#83918D] tracking-wider block">
                                            Subcategories ({subDetails.length})
                                            {cat.questions && cat.questions.length > 0
                                                ? ` • ${cat.questions.length} Questions`
                                                : ""}
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {subDetails.slice(0, 3).map((sub) => (
                                                <span
                                                    key={sub.id}
                                                    className="px-2 py-0.5 rounded text-[11px] bg-[#F8F6F1] dark:bg-[#0A1420] text-[#576561] dark:text-[#B3C1BD]"
                                                >
                                                    {sub.name}
                                                </span>
                                            ))}
                                            {subDetails.length > 3 && (
                                                <span className="text-[10px] text-[#C6A56B] font-bold self-center">
                                                    +{subDetails.length - 3} more
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 pt-4 mt-4 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                    <button
                                        type="button"
                                        onClick={() => navigateToCategory(cat)}
                                        className="flex-1 py-2.5 rounded-xl bg-[#101F30] hover:bg-[#182C43] dark:bg-[#182C43] dark:hover:bg-[#1E344F] text-[#F8F6F1] text-xs font-bold transition-all"
                                    >
                                        View Subcategories
                                    </button>
                                    <Link
                                        to={`/customer/requests?cat=${encodeURIComponent(cat.name)}`}
                                        className="px-3.5 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-sm flex items-center gap-1"
                                    >
                                        <span>Book</span>
                                        <ArrowRight className="w-3.5 h-3.5" />
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default ExploreServicesPage;
