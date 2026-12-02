import React, { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Wrench,
    Check,
    Save,
    Loader2,
    Plus,
    AlertCircle,
} from "lucide-react";
import {
    updateProviderProfile,
    type ProviderProfileData,
} from "../../features/provider/providerApi";
import {
    fetchPublicCatalogue,
    type PublicCategoryItem,
} from "../../features/categories/publicCatalogueApi";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData>>;
    showToast: (msg: string) => void;
}

export const ServicesSkillsPage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();

    const pp = profile.providerProfile;
    const [catalogue, setCatalogue] = useState<PublicCategoryItem[]>([]);
    const [loadingCatalogue, setLoadingCatalogue] = useState(true);
    const [catalogueError, setCatalogueError] = useState<string | null>(null);

    const [selectedSkills, setSelectedSkills] = useState<string[]>(pp.skills || []);
    const [mainCategory, setMainCategory] = useState(pp.mainCategory || "");
    const [additionalCategories, setAdditionalCategories] = useState<string[]>(
        pp.additionalCategories || []
    );
    const [customSkillInput, setCustomSkillInput] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let active = true;
        setLoadingCatalogue(true);
        setCatalogueError(null);
        fetchPublicCatalogue()
            .then((items) => {
                if (!active) return;
                const activeItems = items.filter((cat) => cat.active !== false);
                setCatalogue(activeItems);
                if (!pp.mainCategory && activeItems.length > 0) {
                    setMainCategory(activeItems[0].name);
                }
            })
            .catch((err) => {
                if (!active) return;
                setCatalogueError(
                    err instanceof Error ? err.message : "Failed to load active service catalogue."
                );
            })
            .finally(() => {
                if (active) setLoadingCatalogue(false);
            });
        return () => {
            active = false;
        };
    }, [pp.mainCategory]);

    const activeCategoryNames = useMemo(
        () => catalogue.map((c) => c.name),
        [catalogue]
    );

    // Preserve historical category on profile even if Admin later deactivated it
    const categoryDropdownOptions = useMemo(() => {
        const set = new Set(activeCategoryNames);
        if (mainCategory && !set.has(mainCategory)) {
            return [mainCategory, ...activeCategoryNames];
        }
        return activeCategoryNames;
    }, [activeCategoryNames, mainCategory]);

    const additionalCategoryOptions = useMemo(() => {
        const set = new Set(activeCategoryNames);
        for (const existing of additionalCategories) {
            set.add(existing);
        }
        return Array.from(set).filter((name) => name !== mainCategory);
    }, [activeCategoryNames, additionalCategories, mainCategory]);

    // Derive selectable services/skills from selected active categories' subcategories & services
    const catalogueSkills = useMemo(() => {
        const selectedCats = new Set<string>([mainCategory, ...additionalCategories].filter(Boolean));
        const skills = new Set<string>();

        for (const cat of catalogue) {
            if (selectedCats.size > 0 && !selectedCats.has(cat.name)) continue;
            for (const sub of cat.subcategoryDetails || []) {
                if (sub.active === false) continue;
                for (const svc of sub.services || []) {
                    if (svc.active === false) continue;
                    skills.add(svc.name);
                }
            }
        }

        // Preserve any historical/custom skills already saved on this provider
        for (const existing of selectedSkills) {
            skills.add(existing);
        }

        return Array.from(skills);
    }, [catalogue, mainCategory, additionalCategories, selectedSkills]);

    const toggleSkill = (skill: string) => {
        if (selectedSkills.includes(skill)) {
            setSelectedSkills(selectedSkills.filter((s) => s !== skill));
        } else {
            setSelectedSkills([...selectedSkills, skill]);
        }
    };

    const handleAddCustomSkill = () => {
        const trimmed = customSkillInput.trim();
        if (trimmed.length < 2) return;
        if (!selectedSkills.includes(trimmed)) {
            setSelectedSkills((prev) => [...prev, trimmed]);
        }
        setCustomSkillInput("");
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updated = await updateProviderProfile({
                mainCategory,
                additionalCategories,
                skills: selectedSkills,
            });
            setProfile(updated);
            showToast("Skills and service catalog updated successfully!");
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to update skills and categories."
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSave} className="space-y-6 w-full">
            <div className="bg-white dark:bg-[#101F30] p-6 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-[#C6A56B]/10 text-[#C6A56B]">
                            <Wrench className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Service Categories &amp; Specialized Skills
                            </h2>
                            <p className="text-xs text-[#83918D]">
                                Dynamically synced with the Admin-controlled NEXORA Service Catalogue.
                            </p>
                        </div>
                    </div>
                </div>

                {catalogueError && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{catalogueError}</span>
                    </div>
                )}

                {loadingCatalogue ? (
                    <div className="flex items-center gap-2 py-6 text-xs text-[#83918D]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                        <span>Loading active service categories and skills…</span>
                    </div>
                ) : (
                    <>
                        {/* Categories Selection */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD] mb-2">
                                    Primary Trade Category
                                </label>
                                <select
                                    value={mainCategory}
                                    onChange={(e) => {
                                        const next = e.target.value;
                                        setMainCategory(next);
                                        setAdditionalCategories((prev) => prev.filter((c) => c !== next));
                                    }}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:ring-2 focus:ring-[#C6A56B]"
                                >
                                    {categoryDropdownOptions.map((catName) => {
                                        const isHistorical = !activeCategoryNames.includes(catName);
                                        return (
                                            <option key={catName} value={catName}>
                                                {catName}
                                                {isHistorical ? " (Historical / Inactive)" : ""}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD] mb-2">
                                    Cross-Trade Support (Additional)
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {additionalCategoryOptions.map((cat) => {
                                        const active = additionalCategories.includes(cat);
                                        const isHistorical = !activeCategoryNames.includes(cat);
                                        return (
                                            <button
                                                type="button"
                                                key={cat}
                                                onClick={() => {
                                                    if (active) {
                                                        setAdditionalCategories(
                                                            additionalCategories.filter((c) => c !== cat)
                                                        );
                                                    } else {
                                                        setAdditionalCategories([
                                                            ...additionalCategories,
                                                            cat,
                                                        ]);
                                                    }
                                                }}
                                                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                                                    active
                                                        ? "bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] border-[#101F30] dark:border-[#C6A56B]"
                                                        : "bg-white dark:bg-[#0A1420] text-[#576561] dark:text-[#B3C1BD] border-[#E9E5DD] dark:border-[#1E344F]"
                                                }`}
                                            >
                                                {cat}
                                                {isHistorical ? " (Historical)" : ""}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Skills Matrix */}
                        <div className="pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD]">
                                    Catalogue Services &amp; Specialized Skills ({selectedSkills.length} Active)
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={customSkillInput}
                                        onChange={(e) => setCustomSkillInput(e.target.value)}
                                        placeholder="Add custom skill..."
                                        className="px-3 py-1.5 text-xs rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1]"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddCustomSkill}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1]"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        Add
                                    </button>
                                </div>
                            </div>

                            {catalogueSkills.length === 0 ? (
                                <p className="text-xs text-[#83918D] py-4">
                                    No active services configured under the selected category yet.
                                </p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {catalogueSkills.map((skill) => {
                                        const isSelected = selectedSkills.includes(skill);
                                        return (
                                            <button
                                                type="button"
                                                key={skill}
                                                onClick={() => toggleSkill(skill)}
                                                className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                                                    isSelected
                                                        ? "bg-[#C6A56B]/10 border-[#C6A56B] text-[#101F30] dark:text-[#F8F6F1]"
                                                        : "bg-[#FAF8F5] dark:bg-[#0A1420] border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:border-[#C6A56B]/50"
                                                }`}
                                            >
                                                <div
                                                    className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 transition-colors ${
                                                        isSelected
                                                            ? "bg-[#C6A56B] text-white"
                                                            : "border border-[#83918D]/50"
                                                    }`}
                                                >
                                                    {isSelected && <Check className="w-3 h-3" />}
                                                </div>
                                                <span className="text-xs font-semibold leading-tight">
                                                    {skill}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </>
                )}

                <div className="pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F] flex justify-end">
                    <button
                        type="submit"
                        disabled={saving || loadingCatalogue}
                        className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] text-sm font-semibold hover:opacity-90 disabled:opacity-50"
                    >
                        <Save className="w-4 h-4" />
                        {saving ? "Saving..." : "Save Service Capabilities"}
                    </button>
                </div>
            </div>
        </form>
    );
};
