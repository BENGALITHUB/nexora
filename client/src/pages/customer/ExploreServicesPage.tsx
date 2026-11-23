import React, { useState, useEffect } from "react";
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
} from "lucide-react";
import {
    getServiceCategories,
    type ServiceCategoryItem,
} from "../../features/customer/customerApi";

export const ExploreServicesPage: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const queryCat = searchParams.get("cat");
    const querySearch = searchParams.get("q") || "";

    const [categories, setCategories] = useState<ServiceCategoryItem[]>([]);
    const [selectedCategory, setSelectedCategory] = useState<string>(queryCat || "All");
    const [search, setSearch] = useState<string>(querySearch);
    const [activeSubModal, setActiveSubModal] = useState<ServiceCategoryItem | null>(null);

    useEffect(() => {
        getServiceCategories().then(setCategories);
    }, []);

    useEffect(() => {
        if (queryCat) setSelectedCategory(queryCat);
    }, [queryCat]);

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

    const filtered = categories.filter((c) => {
        const matchesCat = selectedCategory === "All" || c.slug === selectedCategory;
        const matchesSearch =
            !search ||
            c.name.toLowerCase().includes(search.toLowerCase()) ||
            c.description.toLowerCase().includes(search.toLowerCase()) ||
            c.subcategories.some((s) => s.toLowerCase().includes(search.toLowerCase()));
        return matchesCat && matchesSearch;
    });

    const handleSelectSubcategoryAndBook = (categoryName: string, subcategoryName: string) => {
        setActiveSubModal(null);
        navigate(
            `/customer/requests?cat=${encodeURIComponent(categoryName)}&sub=${encodeURIComponent(
                subcategoryName
            )}`
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Explore Service Directory
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Browse official service categories, examine standard scopes of work, and book instant visits
                    </p>
                </div>

                <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search specific repair or task…"
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                    />
                </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                <button
                    type="button"
                    onClick={() => setSelectedCategory("All")}
                    className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        selectedCategory === "All"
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
                        onClick={() => setSelectedCategory(cat.slug)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                            selectedCategory === cat.slug
                                ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                : "bg-white dark:bg-[#101F30] text-[#576561] dark:text-[#83918D] border border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]"
                        }`}
                    >
                        <span>{cat.name}</span>
                    </button>
                ))}
            </div>

            {/* Service Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filtered.map((cat) => (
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
                                    Starts at ₹{cat.startingPrice}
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

                            {/* Subcategories preview */}
                            <div className="space-y-1.5 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                <span className="text-[10px] uppercase font-bold text-[#83918D] tracking-wider block">
                                    Popular Tasks ({cat.subcategories.length})
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {cat.subcategories.slice(0, 3).map((sub) => (
                                        <span
                                            key={sub}
                                            className="px-2 py-0.5 rounded text-[11px] bg-[#F8F6F1] dark:bg-[#0A1420] text-[#576561] dark:text-[#B3C1BD]"
                                        >
                                            {sub}
                                        </span>
                                    ))}
                                    {cat.subcategories.length > 3 && (
                                        <span className="text-[10px] text-[#C6A56B] font-bold self-center">
                                            +{cat.subcategories.length - 3} more
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Card Actions */}
                        <div className="flex items-center gap-2 pt-4 mt-4 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                            <button
                                type="button"
                                onClick={() => setActiveSubModal(cat)}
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
                ))}
            </div>

            {/* Subcategories Detail Modal */}
            {activeSubModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
                    <div className="w-full max-w-lg p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420]">
                                    {getIcon(activeSubModal.slug)}
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {activeSubModal.name} Services
                                    </h3>
                                    <p className="text-xs text-[#83918D]">Base inspection fee: ₹{activeSubModal.startingPrice}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveSubModal(null)}
                                className="text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#576561] dark:text-[#83918D]">
                            Select a specific task to immediately populate your service request ticket:
                        </p>

                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
                            {activeSubModal.subcategories.map((sub) => (
                                <button
                                    key={sub}
                                    type="button"
                                    onClick={() => handleSelectSubcategoryAndBook(activeSubModal.name, sub)}
                                    className="w-full flex items-center justify-between p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B] text-left transition-all group"
                                >
                                    <span className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {sub}
                                    </span>
                                    <span className="text-xs font-bold text-[#C6A56B] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                        <span>Request</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </span>
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => setActiveSubModal(null)}
                            className="w-full py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
