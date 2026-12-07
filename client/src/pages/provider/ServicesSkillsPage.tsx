import React, { useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import {
    Wrench,
    Check,
    Save,
} from "lucide-react";
import {
    updateProviderProfile,
    type ProviderProfileData,
} from "../../features/provider/providerApi";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData>>;
    showToast: (msg: string) => void;
}

const ALL_SKILLS_CATALOG = [
    "Concealed Conduit Wiring",
    "Inverter & Battery Backup Hookup",
    "MCB & RCCB Tripping Diagnostic",
    "Earthing Resistance Testing",
    "Ceiling Fan & Heavy Chandelier Mount",
    "Submersible Pump Starter Box",
    "AC Power Outlet Installation",
    "3-Phase Motor Switchgear",
    "Kitchen Exhaust & Chimney Point",
    "Geyser High-Amperage Wiring",
    "Main Distribution Board Renovation",
    "Short Circuit Meter Spark Isolation",
];

export const ServicesSkillsPage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();

    const pp = profile.providerProfile;
    const [selectedSkills, setSelectedSkills] = useState<string[]>(pp.skills || []);
    const [mainCategory, setMainCategory] = useState(pp.mainCategory || "Electrician");
    const [additionalCategories, setAdditionalCategories] = useState<string[]>(
        pp.additionalCategories || ["Plumber", "AC Technician"]
    );
    const [saving, setSaving] = useState(false);

    const toggleSkill = (skill: string) => {
        if (selectedSkills.includes(skill)) {
            setSelectedSkills(selectedSkills.filter((s) => s !== skill));
        } else {
            setSelectedSkills([...selectedSkills, skill]);
        }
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
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSave} className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Services & Trade Skills
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Specify your certified capabilities to train the NEXORA matching algorithm in Dinhata
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Primary & Secondary Trades */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                        <Wrench className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Primary Trade & Cross-Category Capabilities
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Primary Trade Specialization
                        </label>
                        <select
                            value={mainCategory}
                            onChange={(e) => setMainCategory(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            <option value="Electrician">Electrician (House Wiring & Power)</option>
                            <option value="Plumber">Plumber (Sanitary & Pipes)</option>
                            <option value="Carpenter">Carpenter (Furniture & Fitting)</option>
                            <option value="AC Technician">AC Technician (Cooling & HVAC)</option>
                            <option value="Home Cleaning">Home Cleaning Professional</option>
                            <option value="Painter">Painter (Interior & Weathercoat)</option>
                            <option value="General Labour">General Helper / Labour</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Cross-Trade Support
                        </label>
                        <div className="flex flex-wrap gap-2 pt-1">
                            {["Plumber", "AC Technician", "Carpenter"].map((cat) => {
                                const hasCat = additionalCategories.includes(cat);
                                return (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => {
                                            if (hasCat) {
                                                setAdditionalCategories(additionalCategories.filter((c) => c !== cat));
                                            } else {
                                                setAdditionalCategories([...additionalCategories, cat]);
                                            }
                                        }}
                                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                                            hasCat
                                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56]"
                                                : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B]"
                                        }`}
                                    >
                                        + {cat}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Skills Checklist */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Verified Skill Capabilities ({selectedSkills.length} Active)
                        </h3>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Select all tasks you are equipped with professional tools to execute
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {ALL_SKILLS_CATALOG.map((skill) => {
                        const active = selectedSkills.includes(skill);
                        return (
                            <button
                                key={skill}
                                type="button"
                                onClick={() => toggleSkill(skill)}
                                className={`flex items-start gap-2.5 p-3 rounded-xl text-left border transition-all ${
                                    active
                                        ? "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 border-[#B89A56] text-[#1C1B18] dark:text-[#F8FAFC]"
                                        : "bg-[#FAF8F4] dark:bg-[#0B111A] border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:border-[#B89A56]/50"
                                }`}
                            >
                                <div
                                    className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 ${
                                        active ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A]" : "border border-[#96ABA0]"
                                    }`}
                                >
                                    {active && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                                <span className="text-xs font-semibold leading-snug">{skill}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end">
                <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving…" : "Save Skills & Categories"}</span>
                </button>
            </div>
        </form>
    );
};
