import React, { useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import {
    CheckCircle2,
    MapPin,
    Navigation,
    Save,
} from "lucide-react";
import {
    updateProviderProfile,
    type ProviderProfileData,
} from "../../features/provider/providerApi";
import GoogleMapsLocationPicker, {
    type ConfirmedGoogleLocation,
} from "../../components/customer/GoogleMapsLocationPicker";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData>>;
    showToast: (msg: string) => void;
}

const RADIUS_PRESETS = [5, 10, 20];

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
    const [radius, setRadius] = useState<number>(pp.travelRadiusKm || 15);
    const [primaryHub, setPrimaryHub] = useState<string>(
        pp.serviceArea || profile.location?.city || "Dinhata Town (Ward 1-16)"
    );
    const [workingAddress, setWorkingAddress] = useState<string>(
        pp.workingAddress || profile.location?.address || ""
    );
    const [workingPlaceId, setWorkingPlaceId] = useState<string>(
        pp.workingPlaceId || ""
    );
    const [latitude, setLatitude] = useState<number | undefined>(
        typeof pp.latitude === "number" ? pp.latitude : undefined
    );
    const [longitude, setLongitude] = useState<number | undefined>(
        typeof pp.longitude === "number" ? pp.longitude : undefined
    );
    const [showMapPicker, setShowMapPicker] = useState<boolean>(false);
    const [locationConfirmed, setLocationConfirmed] = useState<boolean>(
        typeof pp.latitude === "number" && typeof pp.longitude === "number"
    );
    const [saving, setSaving] = useState(false);

    const handleConfirmGoogleLocation = (loc: ConfirmedGoogleLocation) => {
        setWorkingAddress(loc.formattedAddress || loc.addressLine);
        setWorkingPlaceId(loc.placeId || "");
        setLatitude(loc.latitude);
        setLongitude(loc.longitude);
        if (loc.city) {
            setPrimaryHub(loc.city);
        }
        setLocationConfirmed(true);
        setShowMapPicker(false);
        showToast("Working location confirmed on map. Click Save to persist changes.");
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updated = await updateProviderProfile({
                travelRadiusKm: Number(radius),
                serviceArea: primaryHub.trim() || undefined,
                workingAddress: workingAddress.trim() || undefined,
                workingPlaceId: workingPlaceId.trim() || undefined,
                ...(typeof latitude === "number" && typeof longitude === "number"
                    ? { latitude, longitude }
                    : {}),
            });
            setProfile(updated);
            showToast("Working location and service coverage radius saved!");
        } catch (err: any) {
            showToast(err?.message || "Failed to update service area.");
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
                        Working Location &amp; Service Area
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Set your operational working base on Google Maps and configure your maximum service coverage radius.
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Working Location Section */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Provider Working Base Location
                            </h3>
                            <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                Used privately for distance-based job matching. Your exact address is never shown publicly.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowMapPicker((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-colors"
                    >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                            {showMapPicker
                                ? "Hide Map Picker"
                                : typeof latitude === "number" && typeof longitude === "number"
                                ? "Update Working Location"
                                : "Pick Location on Map"}
                        </span>
                    </button>
                </div>

                {/* Saved / Selected Location Summary */}
                <div className="p-4 rounded-xl bg-[#FCFCFA] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E2B94B]">
                            Working Address &amp; Coordinates
                        </span>
                        {locationConfirmed && typeof latitude === "number" && typeof longitude === "number" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-3 h-3" />
                                Location Confirmed
                            </span>
                        ) : (
                            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                Pin not yet set on map
                            </span>
                        )}
                    </div>

                    <p className="text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                        {workingAddress || "No working address selected yet."}
                    </p>

                    {typeof latitude === "number" && typeof longitude === "number" && (
                        <p className="font-mono text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                            Lat: {latitude}, Lng: {longitude}
                            {workingPlaceId ? ` • Place ID: ${workingPlaceId}` : ""}
                        </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        <div>
                            <label
                                htmlFor="provider-service-area"
                                className="block text-[11px] font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1"
                            >
                                Service Area / City Label
                            </label>
                            <input
                                id="provider-service-area"
                                type="text"
                                value={primaryHub}
                                onChange={(e) => setPrimaryHub(e.target.value)}
                                placeholder="e.g. Dinhata Town, Cooch Behar"
                                className="w-full px-3 py-2 rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-xs text-[#1C1B18] dark:text-[#F8FAFC]"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="provider-working-address"
                                className="block text-[11px] font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1"
                            >
                                Working Address (Editable)
                            </label>
                            <input
                                id="provider-working-address"
                                type="text"
                                value={workingAddress}
                                onChange={(e) => setWorkingAddress(e.target.value)}
                                placeholder="Select from map or enter working locality"
                                className="w-full px-3 py-2 rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-xs text-[#1C1B18] dark:text-[#F8FAFC]"
                            />
                        </div>
                    </div>
                </div>

                {showMapPicker && (
                    <GoogleMapsLocationPicker
                        initialLatitude={latitude}
                        initialLongitude={longitude}
                        initialAddress={workingAddress}
                        initialCity={primaryHub}
                        initialPlaceId={workingPlaceId || undefined}
                        coverageRadiusKm={radius}
                        title="Pinpoint Working Base Location"
                        subtitle="Search with Google Places, use GPS, or drag the pin. The gold circle previews your service radius."
                        confirmLabel="Confirm Working Location"
                        onConfirmLocation={handleConfirmGoogleLocation}
                        onClose={() => setShowMapPicker(false)}
                    />
                )}
            </div>

            {/* Travel Radius Slider + Presets */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <Navigation className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Service Coverage Radius
                        </h3>
                    </div>
                    <span className="text-lg font-bold tabular-nums text-[#9E7F46]">
                        {radius} km
                    </span>
                </div>

                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                    You will be matched with customer service requests within this radius from your working base.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-[#576561] dark:text-[#B3C1BD] mr-1">
                        Quick Presets:
                    </span>
                    {RADIUS_PRESETS.map((preset) => (
                        <button
                            key={preset}
                            type="button"
                            onClick={() => setRadius(preset)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                radius === preset
                                    ? "bg-[#C6A56B] text-[#101F30] border-[#C6A56B]"
                                    : "bg-[#F8F6F1] dark:bg-[#1C1B18] dark:bg-[#D4AF37] text-[#576561] dark:text-[#B3C1BD] border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]"
                            }`}
                        >
                            {preset} km
                        </button>
                    ))}
                </div>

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
                    <span>5 km (Local Town)</span>
                    <span>15 km (Default)</span>
                    <span>40 km (Regional)</span>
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
                    <span>{saving ? "Saving…" : "Save Location & Radius"}</span>
                </button>
            </div>
        </form>
    );
};
