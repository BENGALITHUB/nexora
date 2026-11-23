import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
    Search,
    Star,
    MapPin,
    ShieldCheck,
} from "lucide-react";
import {
    getServiceProfessionals,
    type ServiceProfessionalItem,
} from "../../features/customer/customerApi";

const CATEGORY_TABS = ["All", "Electrician", "Plumber", "Carpenter", "AC Technician"];

export const FindProfessionalsPage: React.FC = () => {
    const [professionals, setProfessionals] = useState<ServiceProfessionalItem[]>([]);
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [search, setSearch] = useState("");
    const [sortBy, setSortBy] = useState<"distance" | "rating" | "experience">("rating");
    const [selectedProfileModal, setSelectedProfileModal] = useState<ServiceProfessionalItem | null>(null);

    useEffect(() => {
        getServiceProfessionals({ category: selectedCategory, search }).then(setProfessionals);
    }, [selectedCategory, search]);

    const sorted = [...professionals].sort((a, b) => {
        if (sortBy === "distance") return a.distanceKm - b.distanceKm;
        if (sortBy === "rating") return b.averageRating - a.averageRating;
        if (sortBy === "experience") return b.yearsExperience - a.yearsExperience;
        return 0;
    });

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Verified Service Professionals in Dinhata
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Government-authenticated local technicians vetted by NEXORA Regional Operations
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-xs text-[#83918D]">Sort By:</span>
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as any)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                    >
                        <option value="rating">Highest Rated</option>
                        <option value="distance">Nearest First</option>
                        <option value="experience">Most Experienced</option>
                    </select>
                </div>
            </div>

            {/* Filter Tabs & Search */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 custom-scrollbar">
                    {CATEGORY_TABS.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                                selectedCategory === cat
                                    ? "bg-[#C6A56B] text-[#0A1420] shadow-sm"
                                    : "bg-white dark:bg-[#101F30] text-[#576561] dark:text-[#83918D] border border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]"
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search provider name or skill…"
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                    />
                </div>
            </div>

            {/* Professionals Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {sorted.map((pro) => (
                    <div
                        key={pro.id}
                        className="flex flex-col justify-between rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-sm hover:border-[#C6A56B] transition-all"
                    >
                        <div className="space-y-3">
                            {/* Profile Bar */}
                            <div className="flex items-start gap-3">
                                <img
                                    src={pro.profilePhoto}
                                    alt={pro.fullName}
                                    className="w-12 h-12 rounded-xl object-cover border border-[#C6A56B]/60 bg-[#182C43] shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                            {pro.fullName}
                                        </h3>
                                        {pro.kycVerified && (
                                            <span title="KYC Verified">
                                                <ShieldCheck className="w-4 h-4 text-[#C6A56B] shrink-0" />
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs font-semibold text-[#C6A56B]">
                                        {pro.mainCategory} • {pro.yearsExperience} yrs exp
                                    </p>
                                    <div className="flex items-center gap-2 mt-0.5 text-xs text-[#83918D]">
                                        <span className="flex items-center gap-1 text-amber-500 font-bold">
                                            <Star className="w-3.5 h-3.5 fill-amber-500" />
                                            {pro.averageRating}
                                        </span>
                                        <span>({pro.completedJobsCount} jobs)</span>
                                    </div>
                                </div>
                            </div>

                            {/* Location & Rate Info */}
                            <div className="space-y-1 text-xs text-[#576561] dark:text-[#83918D] pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                <div className="flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                    <span>
                                        {pro.serviceArea} • <strong>{pro.distanceKm} km away</strong>
                                    </span>
                                </div>
                                <div className="flex justify-between items-center pt-1">
                                    <span>Base Visit Charge:</span>
                                    <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        ₹{pro.expectedCharges}
                                    </span>
                                </div>
                            </div>

                            {/* Skills Pills */}
                            <div className="flex flex-wrap gap-1 pt-1">
                                {pro.skills.slice(0, 3).map((sk) => (
                                    <span
                                        key={sk}
                                        className="px-2 py-0.5 rounded text-[10px] bg-[#F8F6F1] dark:bg-[#0A1420] text-[#576561] dark:text-[#B3C1BD]"
                                    >
                                        {sk}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center gap-2 pt-4 mt-4 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                            <button
                                type="button"
                                onClick={() => setSelectedProfileModal(pro)}
                                className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] hover:bg-slate-200"
                            >
                                View Dossier
                            </button>
                            <Link
                                to={`/customer/requests?cat=${encodeURIComponent(pro.mainCategory)}`}
                                className="px-3.5 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-sm"
                            >
                                Book Pro
                            </Link>
                        </div>
                    </div>
                ))}
            </div>

            {/* Provider Dossier Profile Modal */}
            {selectedProfileModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/75 backdrop-blur-sm">
                    <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="flex items-center gap-3">
                                <img
                                    src={selectedProfileModal.profilePhoto}
                                    alt={selectedProfileModal.fullName}
                                    className="w-12 h-12 rounded-xl object-cover border border-[#C6A56B]"
                                />
                                <div>
                                    <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {selectedProfileModal.fullName}
                                    </h3>
                                    <p className="text-xs text-[#C6A56B] font-semibold">
                                        {selectedProfileModal.mainCategory} • {selectedProfileModal.serviceArea}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedProfileModal(null)}
                                className="text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] leading-relaxed">
                            "{selectedProfileModal.bio}"
                        </p>

                        <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs">
                            <div>
                                <span className="text-[#83918D] block text-[10px] uppercase font-bold">Experience</span>
                                <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {selectedProfileModal.yearsExperience} Years
                                </span>
                            </div>
                            <div>
                                <span className="text-[#83918D] block text-[10px] uppercase font-bold">Rating</span>
                                <span className="font-bold text-amber-500">
                                    ★ {selectedProfileModal.averageRating} ({selectedProfileModal.completedJobsCount} jobs)
                                </span>
                            </div>
                            <div>
                                <span className="text-[#83918D] block text-[10px] uppercase font-bold">Base Charge</span>
                                <span className="font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    ₹{selectedProfileModal.expectedCharges}
                                </span>
                            </div>
                            <div>
                                <span className="text-[#83918D] block text-[10px] uppercase font-bold">KYC Status</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                    Verified & Certified
                                </span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <span className="text-[10px] uppercase font-bold text-[#83918D]">Equipped Trade Skills</span>
                            <div className="flex flex-wrap gap-1.5">
                                {selectedProfileModal.skills.map((sk) => (
                                    <span
                                        key={sk}
                                        className="px-2 py-0.5 rounded text-xs bg-[#C6A56B]/10 text-[#C6A56B] font-semibold border border-[#C6A56B]/20"
                                    >
                                        ✓ {sk}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                            <Link
                                to={`/customer/requests?cat=${encodeURIComponent(selectedProfileModal.mainCategory)}`}
                                className="flex-1 py-2.5 text-center rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md"
                            >
                                Request Service from {selectedProfileModal.fullName.split(" ")[0]}
                            </Link>
                            <button
                                type="button"
                                onClick={() => setSelectedProfileModal(null)}
                                className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
