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
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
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
            <PortalHeaderBanner>
                <div>
                    <h1 className="text-2xl font-extrabold text-[#1C1B18] dark:text-[#F8FAFC] tracking-tight">
                        Account & App Settings
                    </h1>
                    <p className="text-xs sm:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Customize your display theme, notification alerts, language preferences, and security.
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Appearance Theme Selector */}
            <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div>
                    <h2 className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Visual Theme & Appearance
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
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
                        className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition ${
                            theme === "light"
                                ? "bg-[#FAF1DA]/70 border-[#B89A56] ring-2 ring-[#E06236]/20"
                                : "bg-[#FAF8F4] dark:bg-[#0B111A] border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50"
                        }`}
                    >
                        <div className="p-2.5 rounded-xl bg-[#FAF1DA] text-[#9E7F46]">
                            <Sun className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    Light Theme
                                </span>
                                {theme === "light" && <Check className="w-4 h-4 text-[#9E7F46]" />}
                            </div>
                            <p className="text-xs text-[#8C877E] mt-1">
                                Warm Ivory background (#FAF9F5) with deep forest green & terracotta accents.
                            </p>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setTheme("dark");
                            showToast("Dark mode activated (Deep Pine).");
                        }}
                        className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition ${
                            theme === "dark"
                                ? "bg-[#19402D]/60 border-[#B89A56] ring-2 ring-[#E06236]/20"
                                : "bg-[#FAF8F4] dark:bg-[#0B111A] border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50"
                        }`}
                    >
                        <div className="p-2.5 rounded-xl bg-[#1C1B18] text-[#84B89B]">
                            <Moon className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    Dark Theme
                                </span>
                                {theme === "dark" && <Check className="w-4 h-4 text-[#9E7F46]" />}
                            </div>
                            <p className="text-xs text-[#8C877E] mt-1">
                                Deep Pine (#0B1D14) & Forest Green surfaces with muted sage tones for night use.
                            </p>
                        </div>
                    </button>
                </div>
            </div>

            {/* Notification Preferences */}
            <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5 pb-2">
                    <div className="p-2 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46]">
                        <Bell className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Notification Preferences
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Control how you receive status alerts and booking confirmations.
                        </p>
                    </div>
                </div>

                <div className="space-y-4 divide-y divide-[#E7E5DE] dark:divide-[#1E293B]">
                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                SMS Booking & Arrival Alerts
                            </div>
                            <div className="text-[11px] text-[#8C877E]">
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
                            <div className="w-11 h-6 bg-[#E5E3DC] peer-focus:outline-none rounded-full peer dark:bg-[#1F4231] peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#B89A56]"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Start OTP Security Notifications
                            </div>
                            <div className="text-[11px] text-[#8C877E]">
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
                            <div className="w-11 h-6 bg-[#E5E3DC] peer-focus:outline-none rounded-full peer dark:bg-[#1F4231] peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#B89A56]"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Promotional Offers & Seasonal Deals
                            </div>
                            <div className="text-[11px] text-[#8C877E]">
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
                            <div className="w-11 h-6 bg-[#E5E3DC] peer-focus:outline-none rounded-full peer dark:bg-[#1F4231] peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#B89A56]"></div>
                        </label>
                    </div>
                </div>
            </div>

            {/* Language & Regional Defaults */}
            <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5 pb-2">
                    <div className="p-2 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46]">
                        <Globe className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Language & Regional Hub
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Choose your preferred interface language and active service region.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                        <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-2">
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
                                        ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56]"
                                        : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B]"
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
                                        ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56]"
                                        : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B]"
                                }`}
                            >
                                বাংলা (Bengali)
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider mb-2">
                            Primary Service Region
                        </label>
                        <div className="relative">
                            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9E7F46]" />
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
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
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
            <div className="bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] rounded-[20px] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5 pb-2">
                    <div className="p-2 rounded-xl bg-[#F2EFE9] dark:bg-[#1B2434] text-[#1C1B18] dark:text-[#E2B94B]">
                        <Lock className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-extrabold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Security & Verified Identity
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Verified contact details linked to your account.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] flex items-center gap-3">
                        <Smartphone className="w-5 h-5 text-[#9E7F46]" />
                        <div>
                            <div className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Mobile Number
                            </div>
                            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                                {profile.mobile || "Not provided"}
                            </div>
                        </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] flex items-center gap-3">
                        <ShieldCheck className="w-5 h-5 text-[#1C1B18] dark:text-[#E2B94B]" />
                        <div>
                            <div className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Email & Password Login
                            </div>
                            <div className="text-[11px] text-[#8C877E]">
                                {profile.email}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <ChangePasswordForm variant="customer" />

            {/* Session Management */}
            <div className="bg-white dark:bg-[#131B29] border border-rose-200 dark:border-rose-900/40 rounded-[20px] p-6 shadow-[0_2px_8px_rgba(17,49,34,0.03)] space-y-4">
                <div>
                    <h2 className="text-base font-extrabold text-rose-600 dark:text-rose-400">
                        Data Sync & Session
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Refresh live account data or securely terminate your current customer session.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                        type="button"
                        onClick={() => void handleRefreshData()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#B89A56] transition"
                    >
                        <RefreshCw className="w-4 h-4 text-[#9E7F46]" />
                        Refresh Account Data
                    </button>

                    <button
                        type="button"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition shadow-xs"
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
