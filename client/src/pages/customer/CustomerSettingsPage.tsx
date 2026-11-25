import React, { useState } from "react";
import { ChangePasswordForm } from "../../features/auth/ChangePasswordForm";
import { useAccountSignOut } from "../../features/auth/useAccountSignOut";
import { useOutletContext } from "react-router-dom";
import {
    Sun,
    Moon,
    Bell,
    Globe,
    LogOut,
    Trash2,
    Check,
    Lock,
    Smartphone,
    MapPin,
    Eye,
    EyeOff,
    KeyRound,
    ShieldCheck,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import type { CustomerProfileData } from "../../features/customer/customerApi";
import { changePassword, AuthApiError } from "../../features/auth/authApi";

interface OutletContextType {
    profile: CustomerProfileData;
    showToast: (msg: string) => void;
}

export const CustomerSettingsPage: React.FC = () => {
    const { profile, showToast } = useOutletContext<OutletContextType>();
    const { theme, setTheme } = useTheme();
    const { signOut, signingOut, signOutError } = useAccountSignOut();

    // Notification states
    const [smsUpdates, setSmsUpdates] = useState(true);
    const [otpAlerts, setOtpAlerts] = useState(true);
    const [promoNotifications, setPromoNotifications] = useState(false);

    // Language state
    const [language, setLanguage] = useState<"en" | "bn">("en");

    // Location state
    const [activeLocation, setActiveLocation] = useState("Dinhata Town (736135)");

    // Password change states
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [passwordUpdating, setPasswordUpdating] = useState(false);
    const [passwordError, setPasswordError] = useState("");
    const [passwordSuccess, setPasswordSuccess] = useState("");

    const handlePasswordChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordError("");
        setPasswordSuccess("");

        if (!currentPassword) {
            setPasswordError("Please enter your current password.");
            return;
        }
        if (newPassword.length < 8) {
            setPasswordError("New password must be at least 8 characters long.");
            return;
        }
        if (
            !/[A-Z]/.test(newPassword) ||
            !/[a-z]/.test(newPassword) ||
            !/\d/.test(newPassword) ||
            !/[^A-Za-z0-9]/.test(newPassword)
        ) {
            setPasswordError(
                "New password must include uppercase, lowercase, number, and special character."
            );
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordError("New password and confirmation do not match.");
            return;
        }

        setPasswordUpdating(true);
        try {
            await changePassword({ currentPassword, newPassword });
            setPasswordSuccess("Password updated successfully!");
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            showToast("Password updated successfully!");
        } catch (err) {
            if (err instanceof AuthApiError) {
                setPasswordError(err.message);
            } else {
                setPasswordError("Failed to update password. Please check your credentials.");
            }
        } finally {
            setPasswordUpdating(false);
        }
    };

    const handleClearCache = () => {
        if (!window.confirm("Clear offline cached customer data? You will remain logged in.")) return;
        try {
            const keysToRemove = [
                "nexora_customer_profile_v1",
                "nexora_customer_requests_v1",
                "nexora_customer_bookings_v1",
                "nexora_customer_manpower_v1",
                "nexora_customer_messages_v1",
                "nexora_customer_payments_v1",
                "nexora_customer_reviews_v1",
                "nexora_customer_addresses_v1",
                "nexora_customer_notifications_v1",
                "nexora_customer_complaints_v1",
            ];
            keysToRemove.forEach((k) => localStorage.removeItem(k));
            showToast("Offline local storage cleared. Fresh data will reload.");
            setTimeout(() => window.location.reload(), 1000);
        } catch {
            showToast("Failed to clear local cache.");
        }
    };

    const handleSignOut = () => {
        if (!window.confirm("Are you sure you want to sign out from NEXORA?")) return;
        void signOut();
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] tracking-tight">
                    Account & App Settings
                </h1>
                <p className="text-xs sm:text-sm text-[#83918D] mt-0.5">
                    Customize your display theme, SMS notifications, language preferences, and security.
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
                    {/* Light Mode */}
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

                    {/* Dark Mode */}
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
                    {/* SMS Booking Updates */}
                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                SMS Booking & Arrival Alerts
                            </div>
                            <div className="text-[11px] text-[#83918D]">
                                Receive instant SMS to {profile.mobile} when a technician is on the way.
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={smsUpdates}
                                onChange={(e) => {
                                    setSmsUpdates(e.target.checked);
                                    showToast(e.target.checked ? "SMS updates enabled." : "SMS updates disabled.");
                                }}
                                className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C6A56B]"></div>
                        </label>
                    </div>

                    {/* Service Start OTP Notifications */}
                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Start OTP Security Notifications
                            </div>
                            <div className="text-[11px] text-[#83918D]">
                                Push alert and screen highlight when provider requests the start OTP code.
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={otpAlerts}
                                onChange={(e) => {
                                    setOtpAlerts(e.target.checked);
                                    showToast(e.target.checked ? "OTP alerts enabled." : "OTP alerts disabled.");
                                }}
                                className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C6A56B]"></div>
                        </label>
                    </div>

                    {/* Promotions */}
                    <div className="flex items-center justify-between pt-3">
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Promotional Offers & Seasonal Deals
                            </div>
                            <div className="text-[11px] text-[#83918D]">
                                Receive periodic discounts for AC servicing, home painting, and festive cleanups.
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={promoNotifications}
                                onChange={(e) => {
                                    setPromoNotifications(e.target.checked);
                                    showToast(e.target.checked ? "Promos enabled." : "Promos disabled.");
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
                            Choose your preferred UI language and primary service town in North Bengal.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    {/* Language selector */}
                    <div>
                        <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                            Interface Language
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setLanguage("en");
                                    showToast("Display language set to English.");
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
                                onClick={() => {
                                    setLanguage("bn");
                                    showToast("ভাষা পরিবর্তন করা হয়েছে: বাংলা");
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

                    {/* Default Location */}
                    <div>
                        <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                            Primary Marketplace Town
                        </label>
                        <div className="relative">
                            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                            <select
                                value={activeLocation}
                                onChange={(e) => {
                                    setActiveLocation(e.target.value);
                                    showToast(`Active marketplace set to ${e.target.value}`);
                                }}
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                            >
                                <option value="Dinhata Town (736135)">Dinhata Town (PIN 736135)</option>
                                <option value="Cooch Behar City (736101)">Cooch Behar City (PIN 736101)</option>
                                <option value="Tufanganj (736159)">Tufanganj (PIN 736159)</option>
                                <option value="Mathabhanga (736146)">Mathabhanga (PIN 736146)</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* Account & Security */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm space-y-6">
                <div className="flex items-center gap-2.5 pb-2">
                    <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
                        <Lock className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                            Security & Credentials
                        </h2>
                        <p className="text-xs text-[#83918D]">
                            Verified credentials and password management.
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
                                Verified • {profile.mobile}
                            </div>
                        </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center gap-3">
                        <ShieldCheck className="w-5 h-5 text-blue-500" />
                        <div>
                            <div className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Email and password
                            </div>
                            <div className="text-[11px] text-[#83918D]">
                                Sign in using your verified email
                            </div>
                        </div>
                    </div>
                </div>

                {/* Change Password Sub-section */}
                <div className="border-t border-[#E9E5DD] dark:border-[#1E344F] pt-5">
                    <div className="flex items-center gap-2 mb-4">
                        <KeyRound className="w-4 h-4 text-[#C6A56B]" />
                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Change Password
                        </h3>
                    </div>

                    <form onSubmit={handlePasswordChange} className="space-y-4 max-w-lg">
                        <div>
                            <label className="block text-xs font-bold text-[#83918D] uppercase mb-1">
                                Current Password
                            </label>
                            <div className="relative">
                                <input
                                    type={showCurrentPassword ? "text" : "password"}
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    placeholder="Enter current password"
                                    className="w-full px-4 py-2.5 pr-10 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#83918D] hover:text-[#101F30] dark:hover:text-white"
                                >
                                    {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-[#83918D] uppercase mb-1">
                                    New Password
                                </label>
                                <div className="relative">
                                    <input
                                        type={showNewPassword ? "text" : "password"}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Min 8 characters"
                                        className="w-full px-4 py-2.5 pr-10 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowNewPassword(!showNewPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#83918D] hover:text-[#101F30] dark:hover:text-white"
                                    >
                                        {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#83918D] uppercase mb-1">
                                    Confirm New Password
                                </label>
                                <div className="relative">
                                    <input
                                        type={showConfirmPassword ? "text" : "password"}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Repeat new password"
                                        className="w-full px-4 py-2.5 pr-10 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#83918D] hover:text-[#101F30] dark:hover:text-white"
                                    >
                                        {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {passwordError && (
                            <p className="text-xs font-bold text-rose-500">
                                {passwordError}
                            </p>
                        )}
                        {passwordSuccess && (
                            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                {passwordSuccess}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={passwordUpdating}
                            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#0A1420] hover:bg-[#1E344F] dark:hover:bg-[#E0C797] transition shadow-sm disabled:opacity-60"
                        >
                            {passwordUpdating ? "Updating Password…" : "Update Password"}
                        </button>
                    </form>
                </div>
            </div>

            <ChangePasswordForm />
            {/* Danger Zone: Cache & Logout */}
            <div className="bg-white dark:bg-[#101F30] border border-rose-200 dark:border-rose-900/40 rounded-2xl p-6 shadow-sm space-y-4">
                <div>
                    <h2 className="text-base font-black text-rose-600 dark:text-rose-400">
                        Data Management & Session
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Clear offline browser cache or securely terminate your current customer session.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                        type="button"
                        onClick={handleClearCache}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B] transition"
                    >
                        <Trash2 className="w-4 h-4 text-amber-500" />
                        Clear Local Offline Cache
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
                {signOutError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{signOutError}</p>}
            </div>
        </div>
    );
};

export default CustomerSettingsPage;
