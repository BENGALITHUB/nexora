import React, { useState, useEffect } from "react";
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
} from "lucide-react";
import {
    getSavedAddresses,
    saveAddress,
    deleteAddress,
    type CustomerSavedAddressItem,
} from "../../features/customer/customerApi";

interface OutletContextType {
    showToast: (msg: string) => void;
}

export const SavedAddressesPage: React.FC = () => {
    const { showToast } = useOutletContext<OutletContextType>();
    const [addresses, setAddresses] = useState<CustomerSavedAddressItem[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [loading, setLoading] = useState(true);

    // Form State
    const [label, setLabel] = useState<"Home" | "Office" | "Other">("Home");
    const [addressLine, setAddressLine] = useState("");
    const [area, setArea] = useState("");
    const [city, setCity] = useState("Dinhata");
    const [pinCode, setPinCode] = useState("736135");
    const [stateVal, setStateVal] = useState("West Bengal");
    const [isDefault, setIsDefault] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        getSavedAddresses()
            .then(setAddresses)
            .finally(() => setLoading(false));
    }, []);

    const handleDelete = async (addressId: string) => {
        if (!window.confirm("Are you sure you want to delete this saved address?")) return;
        await deleteAddress(addressId);
        setAddresses((prev) => prev.filter((a) => a.addressId !== addressId && a.id !== addressId));
        showToast("Saved address removed.");
    };

    const handleSetDefault = async (target: CustomerSavedAddressItem) => {
        const updatedList = addresses.map((a) => ({
            ...a,
            isDefault: a.id === target.id,
        }));
        setAddresses(updatedList);
        showToast(`Default address set to ${target.label} (${target.area})`);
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
            // reset
            setAddressLine("");
            setArea("");
            setIsDefault(false);
        } catch {
            showToast("Failed to save address.");
        } finally {
            setSaving(false);
        }
    };

    const getLabelIcon = (type: "Home" | "Office" | "Other") => {
        switch (type) {
            case "Home":
                return <Home className="w-4 h-4 text-[#C6A56B]" />;
            case "Office":
                return <Building2 className="w-4 h-4 text-blue-500" />;
            default:
                return <MapPin className="w-4 h-4 text-emerald-500" />;
        }
    };

    return (
        <div className="space-y-6">
            {/* Header & Add Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] tracking-tight">
                        Saved Addresses
                    </h1>
                    <p className="text-xs sm:text-sm text-[#83918D] mt-0.5">
                        Manage delivery and service locations for quick 1-click booking across Dinhata & Cooch Behar.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black bg-[#C6A56B] text-[#0A1420] hover:bg-[#E0C797] transition shadow-md self-start sm:self-auto"
                >
                    <Plus className="w-4 h-4" /> Add New Address
                </button>
            </div>

            {/* Address Cards Grid */}
            {loading ? (
                <div className="text-center py-12 text-xs font-bold text-[#83918D]">
                    Loading saved addresses…
                </div>
            ) : addresses.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-8 shadow-sm">
                    <MapPin className="w-12 h-12 text-[#C6A56B] mx-auto mb-3 opacity-60" />
                    <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        No saved addresses yet
                    </h3>
                    <p className="text-xs text-[#83918D] max-w-sm mx-auto mt-1 mb-5">
                        Save your home, office, or shop address so technicians can find you easily without phone directions.
                    </p>
                    <button
                        type="button"
                        onClick={() => setShowModal(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black bg-[#C6A56B] text-[#0A1420] hover:bg-[#E0C797] transition shadow-sm"
                    >
                        <Plus className="w-4 h-4" /> Add First Address
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {addresses.map((addr) => (
                        <div
                            key={addr.id || addr.addressId}
                            className={`relative rounded-2xl p-5 border transition shadow-sm flex flex-col justify-between ${
                                addr.isDefault
                                    ? "bg-white dark:bg-[#101F30] border-[#C6A56B] ring-1 ring-[#C6A56B]/30"
                                    : "bg-white dark:bg-[#101F30] border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/50"
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <div className="p-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F]">
                                            {getLabelIcon(addr.label)}
                                        </div>
                                        <span className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {addr.label}
                                        </span>
                                    </div>

                                    {addr.isDefault && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#C6A56B] text-[#0A1420]">
                                            <Check className="w-3 h-3" /> Default
                                        </span>
                                    )}
                                </div>

                                <p className="text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] leading-relaxed">
                                    {addr.addressLine}
                                </p>
                                <p className="text-xs text-[#83918D] mt-1">
                                    {addr.area}, {addr.city} - {addr.pinCode}
                                </p>
                                <p className="text-[11px] text-[#83918D]">{addr.state}</p>
                            </div>

                            <div className="pt-4 mt-4 border-t border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between text-xs">
                                {!addr.isDefault ? (
                                    <button
                                        type="button"
                                        onClick={() => handleSetDefault(addr)}
                                        className="text-[#C6A56B] hover:text-[#9E7F46] font-bold text-[11px]"
                                    >
                                        Set as Default
                                    </button>
                                ) : (
                                    <span className="text-[11px] font-semibold text-[#83918D] flex items-center gap-1">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Primary Address
                                    </span>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleDelete(addr.addressId || addr.id)}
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

            {/* Modal Dialog: Add New Address */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-[#C6A56B]/15 text-[#C6A56B]">
                                    <MapPin className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                                        Add New Address
                                    </h3>
                                    <p className="text-[11px] text-[#83918D]">
                                        Save a recurring service location in Dinhata subdivision
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="p-1.5 text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] rounded-lg transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleAddSubmit} className="space-y-4">
                            {/* Label Selector */}
                            <div>
                                <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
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
                                                    ? "bg-[#C6A56B] text-[#0A1420] border-[#C6A56B] shadow-sm"
                                                    : "bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D] border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/50"
                                            }`}
                                        >
                                            {getLabelIcon(item)}
                                            {item}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Address Line */}
                            <div>
                                <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-1.5">
                                    House / Flat No, Building, Street
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={addressLine}
                                    onChange={(e) => setAddressLine(e.target.value)}
                                    placeholder="E.g. Flat 3B, Ghosh Bhavan, Netaji Road"
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                />
                            </div>

                            {/* Area & Landmark */}
                            <div>
                                <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-1.5">
                                    Area / Neighborhood / Landmark
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={area}
                                    onChange={(e) => setArea(e.target.value)}
                                    placeholder="E.g. Babupara, Near Main Post Office"
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                {/* City */}
                                <div>
                                    <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-1.5">
                                        Town / City
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>

                                {/* PIN Code */}
                                <div>
                                    <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-1.5">
                                        PIN Code
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        maxLength={6}
                                        value={pinCode}
                                        onChange={(e) => setPinCode(e.target.value)}
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>
                            </div>

                            {/* State */}
                            <div>
                                <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-1.5">
                                    State
                                </label>
                                <input
                                    type="text"
                                    value={stateVal}
                                    onChange={(e) => setStateVal(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#83918D]"
                                />
                            </div>

                            {/* Default Checkbox */}
                            <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={isDefault}
                                    onChange={(e) => setIsDefault(e.target.checked)}
                                    className="w-4 h-4 rounded text-[#C6A56B] focus:ring-[#C6A56B]"
                                />
                                <span className="text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                    Set this as my default booking address
                                </span>
                            </label>

                            {/* Submit & Cancel */}
                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#83918D] hover:bg-[#F8F6F1] dark:hover:bg-[#0A1420]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black bg-[#C6A56B] text-[#0A1420] hover:bg-[#E0C797] disabled:opacity-50 transition shadow-sm"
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
