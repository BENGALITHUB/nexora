import React, { useState, useEffect, useCallback, useMemo } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import {
    Search,
    Zap,
    Droplet,
    Wrench,
    Wind,
    Sparkles,
    SwatchBook,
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

const CATEGORY_ICON_MAP: Record<
    string,
    { Icon: React.ComponentType<{ className?: string }>; tone: "warm" | "sage" }
> = {
    electrician: { Icon: Zap, tone: "warm" },
    plumber: { Icon: Droplet, tone: "sage" },
    carpenter: { Icon: Wrench, tone: "warm" },
    "ac-technician": { Icon: Wind, tone: "sage" },
    "home-cleaning": { Icon: Sparkles, tone: "sage" },
    painter: { Icon: SwatchBook, tone: "warm" },
    "general-labour": { Icon: Users, tone: "sage" },
    "general-helper-labour": { Icon: Users, tone: "sage" },
};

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

    const renderCategoryIconBox = (slug: string, size: "md" | "lg" = "md") => {
        const entry = CATEGORY_ICON_MAP[slug.toLowerCase()] ?? {
            Icon: Users,
            tone: "sage" as const,
        };
        const { Icon, tone } = entry;
        const boxToneClass =
            tone === "warm"
                ? "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border-[#EDE0C2] dark:border-[#D4AF37]/30 text-[#9E7F46] dark:text-[#E2B94B]"
                : "bg-[#F2EFE9] dark:bg-[#1B2434] border-[#EAE6DC] dark:border-[#293548] text-[#1C1B18] dark:text-[#E2B94B]";
        const boxSizeClass = size === "lg" ? "w-12 h-12 rounded-2xl" : "w-10 h-10 rounded-xl";
        const iconSizeClass = size === "lg" ? "w-5 h-5" : "w-[18px] h-[18px]";

        return (
            <div
                className={`flex items-center justify-center border shrink-0 ${boxSizeClass} ${boxToneClass}`}
            >
                <Icon className={iconSizeClass} />
            </div>
        );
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
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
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
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                                value === choice
                                    ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56]"
                                    : "bg-white dark:bg-[#131B29] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50"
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
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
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
                className="rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] p-5 space-y-4"
            >
                <div className="flex items-center gap-2.5">
                    <HelpCircle className="w-4 h-4 text-[#9E7F46] shrink-0" />
                    <div>
                        <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            {categoryName} Diagnostic Questions
                        </h4>
                        <p className="text-[11px] text-[#8C877E] dark:text-[#94A3B8]">
                            Helpful pre-visit details configured for {categoryName} bookings
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {questions.map((q) => (
                        <div key={q.id} className="space-y-1.5">
                            <label
                                htmlFor={q.type !== "boolean" ? `question-${q.id}` : undefined}
                                className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]"
                            >
                                {q.prompt}
                                {q.required && (
                                    <span className="text-[#9E7F46] ml-1">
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
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Explore Service Directory
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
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
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C877E]" />
                        <input
                            type="text"
                            aria-label="Search service catalogue"
                            value={search}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            placeholder="Search Electrician, Inverter, Leak repair…"
                            className="w-full pl-9 pr-4 py-2 text-xs rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] placeholder-[#7A857F] focus:outline-none focus:border-[#B89A56] transition-colors"
                        />
                    </div>
                    {search.trim() && (
                        <button
                            type="button"
                            onClick={() => handleSearchChange("")}
                            className="px-3 py-2 text-xs font-semibold rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] transition-colors"
                        >
                            Clear
                        </button>
                    )}
                </form>
            </PortalHeaderBanner>

            {error && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs"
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
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 custom-scrollbar">
                <button
                    type="button"
                    onClick={() => navigateToCategory(null)}
                    className={`px-4 py-2 rounded-full text-xs whitespace-nowrap transition-all ${
                        !activeCategory
                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] font-bold shadow-xs border border-[#B89A56]"
                            : "bg-white dark:bg-[#131B29] text-[#2E2C27] dark:text-[#CBD5E1] font-semibold border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/60"
                    }`}
                >
                    All Services ({categories.length})
                </button>
                {categories.map((cat) => (
                    <button
                        key={cat.id}
                        type="button"
                        onClick={() => navigateToCategory(cat)}
                        className={`px-4 py-2 rounded-full text-xs whitespace-nowrap transition-all flex items-center gap-1.5 ${
                            activeCategory?.id === cat.id
                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] font-bold shadow-xs border border-[#B89A56]"
                                : "bg-white dark:bg-[#131B29] text-[#2E2C27] dark:text-[#CBD5E1] font-semibold border border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/60"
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
                    className="flex flex-wrap items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs"
                >
                    <button
                        type="button"
                        onClick={() => navigateToCategory(null)}
                        className="font-bold text-[#9E7F46] hover:underline"
                    >
                        All Categories
                    </button>
                    {activeCategory && (
                        <>
                            <ChevronRight className="w-3.5 h-3.5 text-[#8C877E]" />
                            <button
                                type="button"
                                onClick={() => navigateToCategory(activeCategory)}
                                className={`font-bold ${
                                    activeSubcategory
                                        ? "text-[#9E7F46] hover:underline"
                                        : "text-[#1C1B18] dark:text-[#F8FAFC]"
                                }`}
                            >
                                {activeCategory.name}
                            </button>
                        </>
                    )}
                    {activeSubcategory && (
                        <>
                            <ChevronRight className="w-3.5 h-3.5 text-[#8C877E]" />
                            <button
                                type="button"
                                onClick={() =>
                                    activeCategory &&
                                    navigateToSubcategory(activeCategory, activeSubcategory)
                                }
                                className={`font-bold ${
                                    activeService
                                        ? "text-[#9E7F46] hover:underline"
                                        : "text-[#1C1B18] dark:text-[#F8FAFC]"
                                }`}
                            >
                                {activeSubcategory.name}
                            </button>
                        </>
                    )}
                    {activeService && (
                        <>
                            <ChevronRight className="w-3.5 h-3.5 text-[#8C877E]" />
                            <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                {activeService.name}
                            </span>
                        </>
                    )}
                </nav>
            )}

            {/* Keyword Search Results Panel */}
            {search.trim() && (
                <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Matching Services for &ldquo;{search.trim()}&rdquo;
                            </h3>
                            <p className="text-[11px] text-[#8C877E] dark:text-[#94A3B8]">
                                {searching
                                    ? "Searching active service catalogue…"
                                    : `${(searchResults || []).length} matching individual service${
                                          (searchResults || []).length === 1 ? "" : "s"
                                      } found`}
                            </p>
                        </div>
                    </div>

                    {!searching && searchResults && searchResults.length === 0 ? (
                        <div className="p-6 text-center rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-dashed border-[#EAE6DC] dark:border-[#1E293B] space-y-1">
                            <p className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                No matching services found for &ldquo;{search.trim()}&rdquo;
                            </p>
                            <p className="text-[11px] text-[#8C877E] dark:text-[#94A3B8]">
                                Try a broader keyword or browse the 7 active categories below.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {(searchResults || []).map((hit) => (
                                <div
                                    key={hit.id}
                                    className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] flex flex-col justify-between gap-3"
                                >
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E2B94B]">
                                                {hit.categoryName} → {hit.subcategoryName}
                                            </span>
                                            <span className="text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B] bg-[#FAF1DA] dark:bg-[#D4AF37]/15 px-2.5 py-0.5 rounded-full">
                                                ₹{hit.basePrice}
                                            </span>
                                        </div>
                                        <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {hit.name}
                                        </h4>
                                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                            {hit.description}
                                        </p>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                        <span className="text-[11px] text-[#8C877E] dark:text-[#94A3B8] flex items-center gap-1">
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
                                                className="px-3.5 py-1.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] text-white text-[11px] font-semibold transition-colors"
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
                                                className="px-3.5 py-1.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-[11px] font-semibold transition-colors"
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
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]">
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
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E7F46] hover:underline"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to {activeSubcategory.name}
                    </button>

                    <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                            <div className="flex items-start gap-3.5">
                                {renderCategoryIconBox(activeCategory.slug, "lg")}
                                <div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E2B94B]">
                                        {activeCategory.name} • {activeSubcategory.name}
                                    </span>
                                    <h3 className="text-lg font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] mt-0.5">
                                        {activeService.name}
                                    </h3>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                        {activeService.description}
                                    </p>
                                </div>
                            </div>
                            <div className="text-left sm:text-right shrink-0">
                                <div className="inline-block text-sm font-bold text-[#9E7F46] dark:text-[#E2B94B] bg-[#FAF1DA] dark:bg-[#D4AF37]/15 px-3 py-1 rounded-full">
                                    ₹{activeService.basePrice}
                                </div>
                                <div className="text-[11px] text-[#8C877E] dark:text-[#94A3B8] flex items-center sm:justify-end gap-1 mt-1.5">
                                    <Clock className="w-3 h-3" /> {activeService.estimatedDuration}
                                </div>
                            </div>
                        </div>

                        {renderQuestionsSection(activeCategory.questions, activeCategory.name)}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <span className="text-xs text-[#8C877E] dark:text-[#94A3B8] flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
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
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition shadow-xs"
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
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E7F46] hover:underline mb-2"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" /> Back to {activeCategory.name} Subcategories
                            </button>
                            <h3 className="text-xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                {activeSubcategory.name}
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                                {activeSubcategory.description}
                            </p>
                        </div>
                    </div>

                    {activeSubcategory.services.length === 0 ? (
                        <div className="p-8 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-3">
                            <p className="text-xs text-[#8C877E] dark:text-[#94A3B8]">
                                No individual service items configured under this subcategory yet.
                            </p>
                            <button
                                type="button"
                                onClick={() =>
                                    handleRequestService(activeCategory.name, activeSubcategory.name)
                                }
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold transition"
                            >
                                Request {activeSubcategory.name} <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {activeSubcategory.services.map((svc: ServiceCatalogueServiceItem) => (
                                <div
                                    key={svc.id}
                                    className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] flex flex-col justify-between gap-4 hover:border-[#B89A56]/50 transition"
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-start justify-between gap-3">
                                            <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {svc.name}
                                            </h4>
                                            <span className="text-xs font-bold text-[#9E7F46] dark:text-[#E2B94B] bg-[#FAF1DA] dark:bg-[#D4AF37]/15 px-3 py-1 rounded-full shrink-0">
                                                ₹{svc.basePrice}
                                            </span>
                                        </div>
                                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                            {svc.description}
                                        </p>
                                        <p className="text-[11px] text-[#8C877E] dark:text-[#94A3B8] flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5 text-[#9E7F46]" />
                                            Estimated duration: {svc.estimatedDuration}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2.5 pt-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                navigateToService(
                                                    activeCategory.slug,
                                                    activeSubcategory.slug,
                                                    svc.slug
                                                )
                                            }
                                            className="flex-1 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] text-white text-xs font-semibold transition"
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
                                            className="px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold transition inline-flex items-center gap-1.5"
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
                    <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                            {renderCategoryIconBox(activeCategory.slug, "lg")}
                            <div>
                                <h3 className="text-lg font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {activeCategory.name}
                                </h3>
                                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    {activeCategory.description}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => navigateToCategory(null)}
                                className="px-4 py-2 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] text-xs font-semibold text-[#2E2C27] dark:text-[#CBD5E1] hover:border-[#B89A56]/60 transition"
                            >
                                All Categories
                            </button>
                            <Link
                                to={`/customer/requests?cat=${encodeURIComponent(activeCategory.name)}`}
                                className="px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-xs"
                            >
                                <span>Book Category</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>

                    {activeSubcategories.length === 0 ? (
                        <div className="p-8 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#8C877E]">
                            No active subcategories configured for {activeCategory.name}.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {activeSubcategories.map((sub) => (
                                <div
                                    key={sub.id}
                                    className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] flex flex-col justify-between gap-4 hover:border-[#B89A56]/50 transition"
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E2B94B]">
                                                <Layers className="w-3 h-3" /> Subcategory
                                            </span>
                                            <span className="text-[11px] font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                                {sub.services.length} service
                                                {sub.services.length === 1 ? "" : "s"}
                                            </span>
                                        </div>
                                        <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {sub.name}
                                        </h4>
                                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                            {sub.description}
                                        </p>
                                        {sub.services.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {sub.services.slice(0, 2).map((svc) => (
                                                    <span
                                                        key={svc.id}
                                                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#F2EFE9] dark:bg-[#0B111A] text-[#2E2C27] dark:text-[#CBD5E1]"
                                                    >
                                                        {svc.name} (₹{svc.basePrice})
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2.5 pt-2">
                                        <button
                                            type="button"
                                            onClick={() => navigateToSubcategory(activeCategory, sub)}
                                            className="flex-1 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] text-white text-xs font-semibold transition inline-flex items-center justify-center gap-1"
                                        >
                                            <span>View Services</span>
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleRequestService(activeCategory.name, sub.name)
                                            }
                                            className="px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold transition"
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
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2">
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No matching services found
                    </h3>
                    <p className="text-xs text-[#8C877E] dark:text-[#94A3B8]">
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
                                className="flex flex-col justify-between rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] hover:border-[#B89A56]/50 hover:shadow-[0_6px_18px_rgba(17,49,34,0.06)] transition-all"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        {renderCategoryIconBox(cat.slug, "md")}
                                        <span className="text-[11px] font-bold text-[#9E7F46] dark:text-[#E2B94B] bg-[#FAF1DA] dark:bg-[#D4AF37]/15 px-3 py-1 rounded-full">
                                            Starts at ₹{cat.startingPrice}
                                        </span>
                                    </div>

                                    <div className="mt-4">
                                        <h3 className="text-[17px] font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {cat.name}
                                        </h3>
                                        <p className="text-xs leading-relaxed text-[#6B675E] dark:text-[#94A3B8] mt-1.5 line-clamp-3">
                                            {cat.description}
                                        </p>
                                    </div>

                                    <div className="mt-4 space-y-2">
                                        <span className="text-[10.5px] uppercase font-bold text-[#8C877E] dark:text-[#94A3B8] tracking-wider block">
                                            Subcategories ({subDetails.length})
                                            {cat.questions && cat.questions.length > 0
                                                ? ` • ${cat.questions.length} Questions`
                                                : ""}
                                        </span>
                                        <div className="flex flex-col items-start gap-1.5">
                                            {subDetails.slice(0, 3).map((sub) => (
                                                <span
                                                    key={sub.id}
                                                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#F2EFE9] dark:bg-[#0B111A] text-[#2E2C27] dark:text-[#CBD5E1] leading-snug"
                                                >
                                                    {sub.name}
                                                </span>
                                            ))}
                                            {subDetails.length > 3 && (
                                                <span className="text-[11px] text-[#9E7F46] dark:text-[#E2B94B] font-semibold pt-0.5">
                                                    +{subDetails.length - 3} more
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2.5 mt-5 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => navigateToCategory(cat)}
                                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#243044] text-white text-xs font-semibold transition-all text-center"
                                    >
                                        View Subcategories
                                    </button>
                                    <Link
                                        to={`/customer/requests?cat=${encodeURIComponent(cat.name)}`}
                                        className="px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-semibold transition-all shadow-xs inline-flex items-center justify-center gap-1.5 shrink-0"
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
