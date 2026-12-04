import React, { useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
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
        <form onSubmit={handleSave} className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Service Area Coverage
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Configure your operational travel radius across Dinhata Sub-Division & Cooch Behar District
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Travel Radius Slider */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <Navigation className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Maximum Travel Radius from Dinhata Hub
                        </h3>
                    </div>
                    <span className="text-lg font-bold tabular-nums text-[#9E7F46]">
                        {radius} km
                    </span>
                </div>

                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                    You will receive instant service match dispatches for customer locations within this circle.
                </p>

                <input
                    type="range"
                    min={5}
                    max={40}
                    step={1}
                    value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))}
                    className="w-full accent-[#E06236] cursor-pointer"
                />

                <div className="flex justify-between text-[11px] text-[#6B675E] dark:text-[#94A3B8] tabular-nums">
                    <span>5 km (Town Centre only)</span>
                    <span>18 km (Default)</span>
                    <span>40 km (Whole District)</span>
                </div>
            </div>

            {/* Regional Sector List */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Recognized Regional Operating Sectors
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {REGIONAL_ZONES.map((zone) => (
                        <div
                            key={zone.name}
                            className="p-3.5 rounded-xl bg-[#FCFCFA] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between gap-3"
                        >
                            <div>
                                <h4 className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {zone.name}
                                </h4>
                                <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">{zone.distance}</p>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4EC] dark:bg-[#1B2434] text-[#177A4D] dark:text-[#E2B94B] border border-[#CBE7D6] dark:border-[#243044]">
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
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving…" : "Save Travel Radius"}</span>
                </button>
            </div>
        </form>
    );
};
