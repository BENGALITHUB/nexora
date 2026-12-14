import React, { useEffect, useMemo, useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import {
    Wrench,
    Check,
    Save,
    Loader2,
    AlertCircle,
    ShieldCheck,
    Clock3,
    XCircle,
} from "lucide-react";
import {
    updateProviderProfile,
    type ProviderProfileData,
    type ProviderSkillCapability,
} from "../../features/provider/providerApi";
import {
    fetchPublicCatalogue,
    type PublicCategoryItem,
} from "../../features/categories/publicCatalogueApi";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData>>;
    showToast: (msg: string, type?: "success" | "error" | "info") => void;
}

interface SkillOption {
    skill: string;
    category: string;
    categoryId?: string;
    description?: string;
}

function buildInitialCapabilities(pp: ProviderProfileData["providerProfile"]): ProviderSkillCapability[] {
    if (Array.isArray(pp.skillCapabilities) && pp.skillCapabilities.length > 0) {
        return pp.skillCapabilities;
    }
    return (pp.skills || []).map((skill) => ({
        skill,
        category: pp.mainCategory || "",
        verificationStatus: pp.kycStatus === "verified" ? "VERIFIED" : "PENDING_VERIFICATION",
    }));
}

export const ServicesSkillsPage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();
    const pp = profile.providerProfile;

    const [catalogue, setCatalogue] = useState<PublicCategoryItem[]>([]);
    const [catalogueLoading, setCatalogueLoading] = useState(true);
    const [catalogueError, setCatalogueError] = useState<string | null>(null);

    const [mainCategory, setMainCategory] = useState<string>(pp.mainCategory || "");
    const [additionalCategories, setAdditionalCategories] = useState<string[]>(
        Array.isArray(pp.additionalCategories) ? pp.additionalCategories : []
    );
    const [capabilities, setCapabilities] = useState<ProviderSkillCapability[]>(() =>
        buildInitialCapabilities(pp)
    );
    const [activeCategoryTab, setActiveCategoryTab] = useState<string>("ALL");
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    // Sync local state whenever profile refreshes from backend
    useEffect(() => {
        const nextPp = profile.providerProfile;
        setMainCategory(nextPp.mainCategory || "");
        setAdditionalCategories(
            Array.isArray(nextPp.additionalCategories)
                ? nextPp.additionalCategories.filter((c) => c !== nextPp.mainCategory)
                : []
        );
        setCapabilities(buildInitialCapabilities(nextPp));
    }, [profile]);

    useEffect(() => {
        let mounted = true;
        setCatalogueLoading(true);
        setCatalogueError(null);
        fetchPublicCatalogue()
            .then((items) => {
                if (!mounted) return;
                const active = items.filter((cat) => cat.active !== false);
                setCatalogue(active);
                if (!pp.mainCategory && active.length > 0) {
                    setMainCategory(active[0].name);
                }
            })
            .catch((err) => {
                if (!mounted) return;
                setCatalogueError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load service catalogue from server."
                );
            })
            .finally(() => {
                if (mounted) setCatalogueLoading(false);
            });
        return () => {
            mounted = false;
        };
    }, [pp.mainCategory]);

    const selectedCategories = useMemo(() => {
        const list = [mainCategory, ...additionalCategories].filter(Boolean);
        return Array.from(new Set(list));
    }, [mainCategory, additionalCategories]);

    // Build category-specific skill options from the backend Service Catalogue + any saved/registered skills
    const skillOptions = useMemo(() => {
        const map = new Map<string, SkillOption>();

        for (const cat of catalogue) {
            if (!selectedCategories.includes(cat.name)) continue;
            for (const sub of cat.subcategoryDetails || []) {
                if (sub.active === false) continue;
                for (const svc of sub.services || []) {
                    if (svc.active === false) continue;
                    const key = svc.name.trim().toLowerCase();
                    if (!map.has(key)) {
                        map.set(key, {
                            skill: svc.name.trim(),
                            category: cat.name,
                            categoryId: cat.id,
                            description: svc.description,
                        });
                    }
                }
            }
        }

        // Preserve any saved/registered skills even if they aren't listed in a subcategory service
        for (const cap of capabilities) {
            const key = cap.skill.trim().toLowerCase();
            if (!map.has(key)) {
                map.set(key, {
                    skill: cap.skill.trim(),
                    category: cap.category || mainCategory || "General",
                    categoryId: cap.categoryId,
                });
            }
        }

        return Array.from(map.values());
    }, [catalogue, selectedCategories, capabilities, mainCategory]);

    const visibleSkillOptions = useMemo(() => {
        if (activeCategoryTab === "ALL") return skillOptions;
        return skillOptions.filter(
            (opt) => opt.category.toLowerCase() === activeCategoryTab.toLowerCase()
        );
    }, [skillOptions, activeCategoryTab]);

    const capabilityBySkill = useMemo(() => {
        const map = new Map<string, ProviderSkillCapability>();
        for (const cap of capabilities) {
            map.set(cap.skill.trim().toLowerCase(), cap);
        }
        return map;
    }, [capabilities]);

    const verifiedCount = capabilities.filter(
        (c) => c.verificationStatus === "VERIFIED"
    ).length;

    const handlePrimaryChange = (nextMain: string) => {
        setMainCategory(nextMain);
        setAdditionalCategories((prev) => prev.filter((c) => c !== nextMain));
        if (
            activeCategoryTab !== "ALL" &&
            activeCategoryTab !== nextMain &&
            !additionalCategories.includes(activeCategoryTab)
        ) {
            setActiveCategoryTab("ALL");
        }
    };

    const toggleSecondaryCategory = (catName: string) => {
        if (catName === mainCategory) return;
        setAdditionalCategories((prev) =>
            prev.includes(catName)
                ? prev.filter((c) => c !== catName)
                : [...prev, catName]
        );
    };

    const toggleSkill = (opt: SkillOption) => {
        const key = opt.skill.trim().toLowerCase();
        if (capabilityBySkill.has(key)) {
            setCapabilities((prev) =>
                prev.filter((c) => c.skill.trim().toLowerCase() !== key)
            );
        } else {
            setCapabilities((prev) => [
                ...prev,
                {
                    skill: opt.skill,
                    category: opt.category,
                    categoryId: opt.categoryId,
                    verificationStatus: "PENDING_VERIFICATION",
                },
            ]);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaveError(null);
        if (!mainCategory.trim()) {
            const msg = "Please select a Primary Trade Specialization.";
            setSaveError(msg);
            showToast(msg, "error");
            return;
        }

        setSaving(true);
        try {
            const selectedIds = catalogue
                .filter((cat) => selectedCategories.includes(cat.name))
                .map((cat) => cat.id);

            const updated = await updateProviderProfile({
                mainCategory,
                additionalCategories: additionalCategories.filter(
                    (c) => c !== mainCategory
                ),
                ...(selectedIds.length > 0 ? { serviceCategoryIds: selectedIds } : {}),
                skills: capabilities.map((c) => c.skill),
                skillCapabilities: capabilities.map((c) => ({
                    skill: c.skill,
                    category: c.category || mainCategory,
                    verificationStatus: c.verificationStatus,
                    ...(c.categoryId ? { categoryId: c.categoryId } : {}),
                })),
            });
            setProfile(updated);
            showToast("Services and skill capabilities saved to your organization profile!", "success");
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Failed to save services and skills. Please try again.";
            setSaveError(msg);
            showToast(msg, "error");
        } finally {
            setSaving(false);
        }
    };

    const renderVerificationBadge = (status: ProviderSkillCapability["verificationStatus"]) => {
        if (status === "VERIFIED") {
            return (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#E6F4EC] dark:bg-emerald-500/20 text-[#177A4D] dark:text-emerald-400">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    VERIFIED
                </span>
            );
        }
        if (status === "REJECTED") {
            return (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
                    <XCircle className="w-2.5 h-2.5" />
                    REJECTED
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                <Clock3 className="w-2.5 h-2.5" />
                PENDING VERIFICATION
            </span>
        );
    };

    return (
        <form onSubmit={handleSave} className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Services &amp; Trade Skills
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Manage {profile.organizationName || profile.fullName}&apos;s registered service categories and capability catalog
                    </p>
                </div>
            </PortalHeaderBanner>

            {catalogueError && (
                <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2"
                >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{catalogueError}</span>
                </div>
            )}

            {saveError && (
                <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
                >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{saveError}</span>
                </div>
            )}

            {/* Primary & Secondary Trades */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                        <Wrench className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Primary Trade &amp; Cross-Category Capabilities
                    </h3>
                </div>

                {catalogueLoading ? (
                    <div className="flex items-center gap-2 py-4 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#B89A56]" />
                        <span>Loading active service categories…</span>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                                Primary Trade Specialization
                            </label>
                            <select
                                value={mainCategory}
                                onChange={(e) => handlePrimaryChange(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                            >
                                {!catalogue.some((c) => c.name === mainCategory) &&
                                    mainCategory && (
                                        <option value={mainCategory}>{mainCategory}</option>
                                    )}
                                {catalogue.map((cat) => (
                                    <option key={cat.id} value={cat.name}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                                Cross-Trade Support
                            </label>
                            <div className="flex flex-wrap gap-2 pt-1">
                                {catalogue
                                    .filter((cat) => cat.name !== mainCategory)
                                    .map((cat) => {
                                        const hasCat = additionalCategories.includes(cat.name);
                                        return (
                                            <button
                                                key={cat.id}
                                                type="button"
                                                onClick={() => toggleSecondaryCategory(cat.name)}
                                                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                                                    hasCat
                                                        ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56]"
                                                        : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B]"
                                                }`}
                                            >
                                                {hasCat ? `✓ ${cat.name}` : `+ ${cat.name}`}
                                            </button>
                                        );
                                    })}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Skills Checklist */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Verified Skill Capabilities ({verifiedCount} Verified · {capabilities.length} Selected)
                        </h3>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Select services your organization is equipped to deliver. Newly added capabilities require verification before matching.
                        </p>
                    </div>

                    {selectedCategories.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                            {["ALL", ...selectedCategories].map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    onClick={() => setActiveCategoryTab(tab)}
                                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                                        activeCategoryTab === tab
                                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A]"
                                            : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border border-[#EAE6DC] dark:border-[#1E293B]"
                                    }`}
                                >
                                    {tab === "ALL" ? "All Selected" : tab}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {visibleSkillOptions.length === 0 ? (
                    <div className="p-6 text-center rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        No catalogue skills found for the selected category yet.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {visibleSkillOptions.map((opt) => {
                            const saved = capabilityBySkill.get(opt.skill.toLowerCase());
                            const active = Boolean(saved);
                            return (
                                <button
                                    key={`${opt.category}-${opt.skill}`}
                                    type="button"
                                    onClick={() => toggleSkill(opt)}
                                    className={`flex items-start gap-2.5 p-3 rounded-xl text-left border transition-all ${
                                        active
                                            ? "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border-[#B89A56] text-[#1C1B18] dark:text-[#F8FAFC]"
                                            : "bg-[#FAF8F4] dark:bg-[#0B111A] border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:border-[#B89A56]/50"
                                    }`}
                                >
                                    <div
                                        className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 ${
                                            active
                                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A]"
                                                : "border border-[#96ABA0]"
                                        }`}
                                    >
                                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                                    </div>
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <span className="block text-xs font-semibold leading-snug">
                                            {opt.skill}
                                        </span>
                                        <span className="block text-[10px] text-[#8C877E] dark:text-[#94A3B8]">
                                            {opt.category}
                                        </span>
                                        {saved ? renderVerificationBadge(saved.verificationStatus) : null}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Save Button */}
            <div className="flex justify-end">
                <button
                    type="submit"
                    disabled={saving || catalogueLoading}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] disabled:opacity-50 text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving…" : "Save Skills & Categories"}</span>
                </button>
            </div>
        </form>
    );
};
