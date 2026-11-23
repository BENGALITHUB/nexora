import React, { useState } from "react";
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
        <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    Services & Trade Skills
                </h2>
                <p className="text-xs text-[#83918D]">
                    Specify your certified capabilities to train the NEXORA matching algorithm in Dinhata
                </p>
            </div>

            {/* Primary & Secondary Trades */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                    <Wrench className="w-5 h-5 text-[#C6A56B]" />
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Primary Trade & Cross-Category Capabilities
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                            Primary Trade Specialization
                        </label>
                        <select
                            value={mainCategory}
                            onChange={(e) => setMainCategory(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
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
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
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
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                            hasCat
                                                ? "bg-[#C6A56B] text-[#0A1420] border-[#C6A56B]"
                                                : "bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D] border-[#E9E5DD] dark:border-[#1E344F]"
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
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Verified Skill Capabilities ({selectedSkills.length} Active)
                        </h3>
                        <p className="text-xs text-[#83918D]">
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
                                        ? "bg-[#C6A56B]/10 border-[#C6A56B] text-[#101F30] dark:text-[#F8F6F1]"
                                        : "bg-[#F8F6F1] dark:bg-[#0A1420] border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#83918D] hover:border-[#C6A56B]/50"
                                }`}
                            >
                                <div
                                    className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 ${
                                        active ? "bg-[#C6A56B] text-[#0A1420]" : "border border-slate-400"
                                    }`}
                                >
                                    {active && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                                <span className="text-xs font-bold leading-snug">{skill}</span>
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
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md"
                >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving…" : "Save Skills & Categories"}</span>
                </button>
            </div>
        </form>
    );
};
