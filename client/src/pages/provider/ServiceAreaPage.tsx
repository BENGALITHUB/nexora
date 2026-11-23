import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    MapPin,
    Navigation,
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

const REGIONAL_ZONES = [
    { name: "Dinhata Town (Ward 1-16)", distance: "Primary Central Hub", active: true },
    { name: "Cooch Behar Sadar (736101)", distance: "18 km away", active: true },
    { name: "Bamanhat Border Zone", distance: "14 km away", active: true },
    { name: "Sitai Block Suburbs", distance: "22 km away", active: false },
    { name: "Gitaldaha Railway Corridor", distance: "12 km away", active: true },
    { name: "Tufanganj Bypass", distance: "28 km away", active: false },
    { name: "Mathabhanga Link Highway", distance: "32 km away", active: false },
];

export const ServiceAreaPage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();

    const pp = profile.providerProfile;
    const [radius, setRadius] = useState(pp.travelRadiusKm || 18);
    const [primaryHub] = useState(pp.serviceArea || "Dinhata Town (Ward 1-16)");
    const [saving, setSaving] = useState(false);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updated = await updateProviderProfile({
                travelRadiusKm: Number(radius),
                serviceArea: primaryHub,
            });
            setProfile(updated);
            showToast("Service coverage area and radius updated successfully!");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    Service Area Coverage
                </h2>
                <p className="text-xs text-[#83918D]">
                    Configure your operational travel radius across Dinhata Sub-Division & Cooch Behar District
                </p>
            </div>

            {/* Travel Radius Slider */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Navigation className="w-5 h-5 text-[#C6A56B]" />
                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Maximum Travel Radius from Dinhata Hub
                        </h3>
                    </div>
                    <span className="font-mono text-lg font-black text-[#C6A56B]">
                        {radius} km
                    </span>
                </div>

                <p className="text-xs text-[#576561] dark:text-[#83918D]">
                    You will receive instant service match dispatches for customer locations within this circle.
                </p>

                <input
                    type="range"
                    min={5}
                    max={40}
                    step={1}
                    value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))}
                    className="w-full accent-[#C6A56B] cursor-pointer"
                />

                <div className="flex justify-between text-[11px] text-[#83918D] font-mono">
                    <span>5 km (Town Centre only)</span>
                    <span>18 km (Default)</span>
                    <span>40 km (Whole District)</span>
                </div>
            </div>

            {/* Regional Sector List */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-[#C6A56B]" />
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Recognized Regional Operating Sectors
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {REGIONAL_ZONES.map((zone) => (
                        <div
                            key={zone.name}
                            className="p-3.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-3"
                        >
                            <div>
                                <h4 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {zone.name}
                                </h4>
                                <p className="text-[11px] text-[#83918D]">{zone.distance}</p>
                            </div>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                                Covered
                            </span>
                        </div>
                    ))}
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
                    <span>{saving ? "Saving…" : "Save Travel Radius"}</span>
                </button>
            </div>
        </form>
    );
};
