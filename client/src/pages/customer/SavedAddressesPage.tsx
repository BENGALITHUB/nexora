import React, { useState, useEffect, useCallback } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import {
    MapPin,
    Home,
    Building2,
    Plus,
    Trash2,
    CheckCircle2,
    X,
    Check,
    AlertCircle,
    RefreshCw,
    Compass,
} from "lucide-react";
import { LocationManagerPanel } from "../../components/customer/LocationManagerPanel";
import {
    getSavedAddresses,
    saveAddress,
    setDefaultAddress,
    deleteAddress,
    type CustomerSavedAddressItem,
    type CustomerProfileData,
    type ResolvedLocationResult,
    type ServiceLocationRegion,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    locations: ServiceLocationRegion[];
    setSelectedLocation?: (loc: string) => void;
    showToast: (msg: string) => void;
}

export const SavedAddressesPage: React.FC = () => {
    const { profile, locations = [], showToast } = useOutletContext<OutletContextType>();
    const [addresses, setAddresses] = useState<CustomerSavedAddressItem[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [showLocationTools, setShowLocationTools] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [label, setLabel] = useState<"Home" | "Office" | "Other">("Home");
    const [addressLine, setAddressLine] = useState("");
    const [area, setArea] = useState("");
    const [city, setCity] = useState(profile.location.city || "");
    const [pinCode, setPinCode] = useState(profile.location.pinCode || "");
    const [stateVal, setStateVal] = useState(profile.location.state || "");
    const [latitude, setLatitude] = useState<number | undefined>(undefined);
    const [longitude, setLongitude] = useState<number | undefined>(undefined);
    const [isDefault, setIsDefault] = useState(false);
    const [saving, setSaving] = useState(false);

    const loadAddresses = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const list = await getSavedAddresses();
            setAddresses(list);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load saved addresses."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadAddresses();
    }, [loadAddresses]);

    const handleDelete = async (addressId: string) => {
        if (!window.confirm("Are you sure you want to delete this saved address?")) return;
        try {
            await deleteAddress(addressId);
            setAddresses((prev) =>
                prev.filter((a) => a.addressId !== addressId && a.id !== addressId)
            );
            showToast("Saved address removed.");
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to delete address.");
        }
    };

    const handleSetDefault = async (target: CustomerSavedAddressItem) => {
        try {
            const updatedList = await setDefaultAddress(target.addressId || target.id);
            setAddresses(updatedList);
            showToast(`Default address set to ${target.label} (${target.area})`);
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to update default address."
            );
        }
    };

    const handleAddSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const added = await saveAddress({
                label,
                addressLine,
                area,
                city,
                pinCode,
                state: stateVal,
                latitude,
                longitude,
                isDefault,
            });
            if (isDefault) {
                setAddresses((prev) => [
                    added,
                    ...prev.map((a) => ({ ...a, isDefault: false })),
                ]);
            } else {
                setAddresses((prev) => [...prev, added]);
            }
            showToast("New service address saved successfully!");
            setShowModal(false);
            setAddressLine("");
            setArea("");
            setLatitude(undefined);
            setLongitude(undefined);
            setIsDefault(false);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to save address.");
        } finally {
            setSaving(false);
        }
    };

    const handleApplyResolvedToForm = (resolved: ResolvedLocationResult) => {
        if (resolved.addressLine) setAddressLine(resolved.addressLine);
        if (resolved.area) setArea(resolved.area);
        if (resolved.city) setCity(resolved.city);
        if (resolved.pinCode) setPinCode(resolved.pinCode);
        if (resolved.state) setStateVal(resolved.state);
        if (typeof resolved.latitude === "number") setLatitude(resolved.latitude);
        if (typeof resolved.longitude === "number") setLongitude(resolved.longitude);
        setShowModal(true);
        showToast(`Address fields pre-filled for ${resolved.label}.`);
    };

    const getLabelIcon = (type: "Home" | "Office" | "Other") => {
        switch (type) {
            case "Home":
                return <Home className="w-4 h-4 text-[#9E7F46]" />;
            case "Office":
                return <Building2 className="w-4 h-4 text-[#1C1B18] dark:text-[#E2B94B]" />;
            default:
                return <MapPin className="w-4 h-4 text-[#1C1B18] dark:text-[#E2B94B]" />;
        }
    };

    return (
        <div className="space-y-6">
            <PortalHeaderBanner>
                <div>
                    <h1 className="text-2xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] tracking-tight">
                        Saved Addresses
                    </h1>
                    <p className="text-xs sm:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Manage your service locations for quick 1-click booking.
                    </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                        type="button"
                        onClick={() => setShowLocationTools((prev) => !prev)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#B89A56] transition"
                    >
                        <Compass className="w-4 h-4 text-[#9E7F46]" />
                        {showLocationTools ? "Hide Location Checker" : "Detect / Check Location"}
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowModal(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#1C1B18] text-white hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:text-[#0B111A] dark:hover:bg-[#E2B94B] transition shadow-xs"
                    >
                        <Plus className="w-4 h-4" /> Add New Address
                    </button>
                </div>
            </PortalHeaderBanner>

            {showLocationTools && (
                <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-5 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-3">
                    <div>
                        <h2 className="text-sm font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Check Service Coverage &amp; Auto-Fill Address
                        </h2>
                        <p className="text-[11px] text-[#8C877E]">
                            Use GPS, search, PIN code, interactive map pin, or manual entry to verify serviceability and pre-fill an address.
                        </p>
                    </div>
                    <LocationManagerPanel
                        locations={locations}
                        initialAddressLine={profile.location.address}
                        initialCity={profile.location.city}
                        initialState={profile.location.state}
                        initialPinCode={profile.location.pinCode}
                        onApplyLocation={handleApplyResolvedToForm}
                    />
                </div>
            )}

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadAddresses()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {loading ? (
                <div className="text-center py-12 text-xs font-bold text-[#8C877E]">
                    Loading saved addresses…
                </div>
            ) : addresses.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-8 shadow-[0_2px_8px_rgba(17,49,34,0.03)]">
                    <MapPin className="w-12 h-12 text-[#9E7F46] mx-auto mb-3 opacity-75" />
                    <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No saved addresses yet
                    </h3>
                    <p className="text-xs text-[#8C877E] max-w-sm mx-auto mt-1 mb-5">
                        Save your home, office, or shop address so technicians can find you easily.
                    </p>
                    <button
                        type="button"
                        onClick={() => setShowModal(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#1C1B18] text-white hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:text-[#0B111A] dark:hover:bg-[#E2B94B] transition shadow-xs"
                    >
                        <Plus className="w-4 h-4" /> Add First Address
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {addresses.map((addr) => (
                        <div
                            key={addr.id || addr.addressId}
                            className={`relative rounded-[20px] p-5 border transition shadow-[0_2px_8px_rgba(17,49,34,0.03)] flex flex-col justify-between ${
                                addr.isDefault
                                    ? "bg-white dark:bg-[#131B29] border-[#B89A56] ring-1 ring-[#E06236]/30"
                                    : "bg-white dark:bg-[#131B29] border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50"
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <div className="p-2 rounded-xl bg-[#FAF1DA] dark:bg-[#0B111A] border border-[#EDE0C2] dark:border-[#1E293B]">
                                            {getLabelIcon(addr.label)}
                                        </div>
                                        <span className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {addr.label}
                                        </span>
                                    </div>

                                    {addr.isDefault && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A]">
                                            <Check className="w-3 h-3" /> Default
                                        </span>
                                    )}
                                </div>

                                <p className="text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] leading-relaxed">
                                    {addr.addressLine}
                                </p>
                                <p className="text-xs text-[#8C877E] mt-1">
                                    {[addr.area, addr.city].filter(Boolean).join(", ")} - {addr.pinCode}
                                </p>
                                {addr.state && (
                                    <p className="text-[11px] text-[#8C877E]">{addr.state}</p>
                                )}
                                {typeof addr.latitude === "number" &&
                                    typeof addr.longitude === "number" && (
                                        <p className="text-[10px] font-mono text-[#9E7F46] dark:text-[#E2B94B] mt-1">
                                            Pin: {addr.latitude.toFixed(4)}, {addr.longitude.toFixed(4)}
                                        </p>
                                    )}
                            </div>

                            <div className="pt-4 mt-4 border-t border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between text-xs">
                                {!addr.isDefault ? (
                                    <button
                                        type="button"
                                        onClick={() => void handleSetDefault(addr)}
                                        className="text-[#9E7F46] hover:text-[#CA5329] font-bold text-[11px]"
                                    >
                                        Set as Default
                                    </button>
                                ) : (
                                    <span className="text-[11px] font-semibold text-[#8C877E] flex items-center gap-1">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Primary Address
                                    </span>
                                )}

                                <button
                                    type="button"
                                    onClick={() => void handleDelete(addr.addressId || addr.id)}
                                    className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition"
                                    title="Delete address"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D14]/70 backdrop-blur-sm">
                    <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46]">
                                    <MapPin className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Add New Address
                                    </h3>
                                    <p className="text-[11px] text-[#8C877E]">
                                        Save a recurring service location
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="p-1.5 text-[#8C877E] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] rounded-lg transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="mb-2">
                            <LocationManagerPanel
                                compact
                                locations={locations}
                                initialAddressLine={addressLine || profile.location.address}
                                initialCity={city || profile.location.city}
                                initialState={stateVal || profile.location.state}
                                initialPinCode={pinCode || profile.location.pinCode}
                                onApplyLocation={handleApplyResolvedToForm}
                            />
                        </div>

                        <form onSubmit={handleAddSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-2">
                                    Address Type
                                </label>
                                <div className="grid grid-cols-3 gap-3">
                                    {(["Home", "Office", "Other"] as const).map((item) => (
                                        <button
                                            key={item}
                                            type="button"
                                            onClick={() => setLabel(item)}
                                            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition ${
                                                label === item
                                                    ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56] shadow-xs"
                                                    : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50"
                                            }`}
                                        >
                                            {getLabelIcon(item)}
                                            {item}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                    House / Flat No, Building, Street
                                </label>
                                <input
                                    type="text"
                                    required
                                    minLength={5}
                                    value={addressLine}
                                    onChange={(e) => setAddressLine(e.target.value)}
                                    placeholder="E.g. Flat 3B, Netaji Road"
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                    Area / Neighborhood / Landmark
                                </label>
                                <input
                                    type="text"
                                    required
                                    minLength={2}
                                    value={area}
                                    onChange={(e) => setArea(e.target.value)}
                                    placeholder="E.g. Near Main Post Office"
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                        Town / City
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="Town / City"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                        PIN Code
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        pattern="\d{6}"
                                        maxLength={6}
                                        value={pinCode}
                                        onChange={(e) => setPinCode(e.target.value)}
                                        placeholder="6-digit PIN"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-1.5">
                                    State
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={stateVal}
                                    onChange={(e) => setStateVal(e.target.value)}
                                    placeholder="State"
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                                />
                            </div>

                            <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={isDefault}
                                    onChange={(e) => setIsDefault(e.target.checked)}
                                    className="w-4 h-4 rounded text-[#9E7F46] accent-[#E06236] focus:ring-[#E06236]"
                                />
                                <span className="text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    Set this as my default booking address
                                </span>
                            </label>

                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#8C877E] hover:bg-[#FAF8F4] dark:hover:bg-[#0D2117]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#1C1B18] text-white hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:text-[#0B111A] dark:hover:bg-[#E2B94B] disabled:opacity-50 transition shadow-xs"
                                >
                                    {saving ? "Saving…" : "Save Address"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SavedAddressesPage;
