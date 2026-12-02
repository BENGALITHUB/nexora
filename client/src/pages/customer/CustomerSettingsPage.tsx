import React, { useState, useEffect } from "react";
import { ChangePasswordForm } from "../../features/auth/ChangePasswordForm";
import { useAccountSignOut } from "../../features/auth/useAccountSignOut";
import { useOutletContext } from "react-router-dom";
import {
    Sun,
    Moon,
    Bell,
    Globe,
    LogOut,
    RefreshCw,
    Check,
    Lock,
    Smartphone,
    MapPin,
    ShieldCheck,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import {
    updateCustomerSettings,
    type CustomerProfileData,
    type ServiceLocationRegion,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    setProfile: React.Dispatch<React.SetStateAction<CustomerProfileData | null>>;
    locations: ServiceLocationRegion[];
    selectedLocation: string;
    setSelectedLocation: React.Dispatch<React.SetStateAction<string>>;
    refreshData: () => Promise<void>;
    showToast: (msg: string) => void;
}

export const CustomerSettingsPage: React.FC = () => {
    const {
        profile,
        setProfile,
        locations,
        selectedLocation,
        setSelectedLocation,
        refreshData,
        showToast,
    } = useOutletContext<OutletContextType>();
    const { theme, setTheme } = useTheme();
    const { signOut, signingOut, signOutError } = useAccountSignOut();

    const [smsUpdates, setSmsUpdates] = useState(profile.preferences?.smsUpdates ?? true);
    const [otpAlerts, setOtpAlerts] = useState(profile.preferences?.otpAlerts ?? true);
    const [promoNotifications, setPromoNotifications] = useState(
        profile.preferences?.promoNotifications ?? false
    );
    const [language, setLanguage] = useState<"en" | "bn">(
        profile.preferences?.language ?? "en"
    );
    const [activeLocation, setActiveLocation] = useState(
        profile.preferences?.preferredLocation || selectedLocation || ""
    );
    const [savingPref, setSavingPref] = useState(false);

    useEffect(() => {
        if (profile.preferences) {
            setSmsUpdates(profile.preferences.smsUpdates);
            setOtpAlerts(profile.preferences.otpAlerts);
            setPromoNotifications(profile.preferences.promoNotifications);
            setLanguage(profile.preferences.language);
            if (profile.preferences.preferredLocation) {
                setActiveLocation(profile.preferences.preferredLocation);
            }
        }
    }, [profile.preferences]);

    const persistPreferences = async (
        patch: Partial<NonNullable<CustomerProfileData["preferences"]>>,
        successMessage: string
    ) => {
        setSavingPref(true);
        try {
            const updated = await updateCustomerSettings(patch);
            setProfile((prev) => (prev ? { ...prev, preferences: updated } : prev));
            if (patch.preferredLocation) {
                setSelectedLocation(patch.preferredLocation);
            }
            showToast(successMessage);
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : "Failed to save preference."
            );
        } finally {
            setSavingPref(false);
        }
    };

    const handleRefreshData = async () => {
        await refreshData();
        showToast("Synced latest account data from NEXORA.");
    };

    const handleSignOut = () => {
        if (!window.confirm("Are you sure you want to sign out from NEXORA?")) return;
        void signOut();
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] tracking-tight">
                    Account & App Settings
                </h1>
                <p className="text-xs sm:text-sm text-[#83918D] mt-0.5">
                    Customize your display theme, notification alerts, language preferences, and security.
                </p>
            </div>

            {/* Appearance Theme Selector */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm space-y-4">
                <div>
                    <h2 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Visual Theme & Appearance
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Choose your preferred viewing mode for the NEXORA Customer Dashboard.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <button
                        type="button"
                        onClick={() => {
                            setTheme("light");
                            showToast("Light mode activated (Warm Ivory).");
                        }}
                        className={`p-4 rounded-xl border text-left flex items-start gap-3 transition ${
                            theme === "light"
                                ? "bg-amber-50/50 border-[#C6A56B] ring-2 ring-[#C6A56B]/30"
                                : "bg-[#F8F6F1] dark:bg-[#0A1420] border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/50"
                        }`}
                    >
                        <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700">
                            <Sun className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    Light Theme
                                </span>
                                {theme === "light" && <Check className="w-4 h-4 text-[#C6A56B]" />}
                            </div>
                            <p className="text-xs text-[#83918D] mt-1">
                                Warm Ivory background (#F8F6F1) with crisp charcoal text & gold accents.
                            </p>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setTheme("dark");
                            showToast("Dark mode activated (Deep Slate).");
                        }}
                        className={`p-4 rounded-xl border text-left flex items-start gap-3 transition ${
                            theme === "dark"
                                ? "bg-[#162B44]/40 border-[#C6A56B] ring-2 ring-[#C6A56B]/30"
                                : "bg-[#F8F6F1] dark:bg-[#0A1420] border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/50"
                        }`}
                    >
                        <div className="p-2.5 rounded-xl bg-slate-800 text-cyan-300">
                            <Moon className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    Dark Theme
                                </span>
                                {theme === "dark" && <Check className="w-4 h-4 text-[#C6A56B]" />}
                            </div>
                            <p className="text-xs text-[#83918D] mt-1">
                                Deep Slate (#0A1420) & Midnight Navy with muted sage tones for night use.
                            </p>
                        </div>
                    </button>
                </div>
            </div>

            {/* Notification Preferences */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5 pb-2">
                    <div className="p-2 rounded-xl bg-[#C6A56B]/15 text-[#C6A56B]">
                        <Bell className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                            Notification Preferences
                        </h2>
                        <p className="text-xs text-[#83918D]">
                            Control how you receive status alerts and booking confirmations.
                        </p>
                    </div>
                </div>

                <div className="space-y-4 divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                SMS Booking & Arrival Alerts
                            </div>
                            <div className="text-[11px] text-[#83918D]">
                                Receive updates to {profile.mobile || profile.email} when a technician is on the way.
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={smsUpdates}
                                disabled={savingPref}
                                onChange={(e) => {
                                    const next = e.target.checked;
                                    setSmsUpdates(next);
                                    void persistPreferences(
                                        { smsUpdates: next },
                                        next ? "SMS updates enabled." : "SMS updates disabled."
                                    );
                                }}
                                className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C6A56B]"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Start OTP Security Notifications
                            </div>
                            <div className="text-[11px] text-[#83918D]">
                                Highlight alerts when provider requests your service start OTP code.
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={otpAlerts}
                                disabled={savingPref}
                                onChange={(e) => {
                                    const next = e.target.checked;
                                    setOtpAlerts(next);
                                    void persistPreferences(
                                        { otpAlerts: next },
                                        next ? "OTP alerts enabled." : "OTP alerts disabled."
                                    );
                                }}
                                className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C6A56B]"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Promotional Offers & Seasonal Deals
                            </div>
                            <div className="text-[11px] text-[#83918D]">
                                Receive periodic discounts for AC servicing, home painting, and seasonal cleanups.
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={promoNotifications}
                                disabled={savingPref}
                                onChange={(e) => {
                                    const next = e.target.checked;
                                    setPromoNotifications(next);
                                    void persistPreferences(
                                        { promoNotifications: next },
                                        next ? "Promotional alerts enabled." : "Promotional alerts disabled."
                                    );
                                }}
                                className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C6A56B]"></div>
                        </label>
                    </div>
                </div>
            </div>

            {/* Language & Regional Defaults */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5 pb-2">
                    <div className="p-2 rounded-xl bg-[#C6A56B]/15 text-[#C6A56B]">
                        <Globe className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                            Language & Regional Hub
                        </h2>
                        <p className="text-xs text-[#83918D]">
                            Choose your preferred interface language and active service region.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                        <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                            Interface Language
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                disabled={savingPref}
                                onClick={() => {
                                    setLanguage("en");
                                    void persistPreferences(
                                        { language: "en" },
                                        "Display language set to English."
                                    );
                                }}
                                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                                    language === "en"
                                        ? "bg-[#C6A56B] text-[#0A1420] border-[#C6A56B]"
                                        : "bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D] border-[#E9E5DD] dark:border-[#1E344F]"
                                }`}
                            >
                                English (EN)
                            </button>
                            <button
                                type="button"
                                disabled={savingPref}
                                onClick={() => {
                                    setLanguage("bn");
                                    void persistPreferences(
                                        { language: "bn" },
                                        "ভাষা পরিবর্তন করা হয়েছে: বাংলা"
                                    );
                                }}
                                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                                    language === "bn"
                                        ? "bg-[#C6A56B] text-[#0A1420] border-[#C6A56B]"
                                        : "bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D] border-[#E9E5DD] dark:border-[#1E344F]"
                                }`}
                            >
                                বাংলা (Bengali)
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                            Primary Service Region
                        </label>
                        <div className="relative">
                            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                            <select
                                value={activeLocation}
                                disabled={savingPref}
                                onChange={(e) => {
                                    const next = e.target.value;
                                    setActiveLocation(next);
                                    void persistPreferences(
                                        { preferredLocation: next },
                                        `Primary service region updated to ${next}`
                                    );
                                }}
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            >
                                {locations.length === 0 ? (
                                    <option value={activeLocation || ""}>
                                        {activeLocation || "Use Profile Address"}
                                    </option>
                                ) : (
                                    locations.map((loc) => (
                                        <option key={loc.id} value={loc.label}>
                                            {loc.label}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* Verified Account Summary */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5 pb-2">
                    <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
                        <Lock className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                            Security & Verified Identity
                        </h2>
                        <p className="text-xs text-[#83918D]">
                            Verified contact details linked to your account.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center gap-3">
                        <Smartphone className="w-5 h-5 text-[#C6A56B]" />
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Mobile Number
                            </div>
                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                                {profile.mobile || "Not provided"}
                            </div>
                        </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center gap-3">
                        <ShieldCheck className="w-5 h-5 text-blue-500" />
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Email & Password Login
                            </div>
                            <div className="text-[11px] text-[#83918D]">
                                {profile.email}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <ChangePasswordForm />

            {/* Session Management */}
            <div className="bg-white dark:bg-[#101F30] border border-rose-200 dark:border-rose-900/40 rounded-2xl p-6 shadow-sm space-y-4">
                <div>
                    <h2 className="text-base font-black text-rose-600 dark:text-rose-400">
                        Data Sync & Session
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Refresh live account data or securely terminate your current customer session.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                        type="button"
                        onClick={() => void handleRefreshData()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B] transition"
                    >
                        <RefreshCw className="w-4 h-4 text-[#C6A56B]" />
                        Refresh Account Data
                    </button>

                    <button
                        type="button"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition shadow-sm"
                    >
                        <LogOut className="w-4 h-4" />
                        {signingOut ? "Signing out…" : "Sign Out of NEXORA"}
                    </button>
                </div>
                {signOutError && (
                    <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                        {signOutError}
                    </p>
                )}
            </div>
        </div>
    );
};

export default CustomerSettingsPage;
