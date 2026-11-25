import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Save,
    Camera,
    ShieldCheck,
    KeyRound,
    Eye,
    EyeOff,
} from "lucide-react";
import {
    updateProviderProfile,
    type ProviderProfileData,
} from "../../features/provider/providerApi";
import { changePassword, AuthApiError } from "../../features/auth/authApi";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData>>;
    showToast: (msg: string) => void;
}

export const MyProfilePage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();

    const [fullName, setFullName] = useState(profile.fullName);
    const [mobile, setMobile] = useState(profile.mobile);
    const [bio, setBio] = useState(profile.bio);
    const [address, setAddress] = useState(profile.location.address);
    const [city, setCity] = useState(profile.location.city);
    const [pinCode, setPinCode] = useState(profile.location.pinCode);
    const [yearsExperience, setYearsExperience] = useState(profile.providerProfile.yearsExperience);
    const [expectedCharges, setExpectedCharges] = useState(profile.providerProfile.expectedCharges);
    const [saving, setSaving] = useState(false);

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

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updated = await updateProviderProfile({
                fullName,
                mobile,
                bio,
                address,
                city,
                pinCode,
                yearsExperience: Number(yearsExperience),
                expectedCharges: Number(expectedCharges),
            });
            setProfile(updated);
            showToast("Professional profile details updated successfully!");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <form onSubmit={handleSave} className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    My Provider Profile
                </h2>
                <p className="text-xs text-[#83918D]">
                    Manage your public marketplace presence, contact details, experience, and base visit charges
                </p>
            </div>

            {/* Profile Avatar Card */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm flex flex-col sm:flex-row items-center gap-6">
                <div className="relative group">
                    <img
                        src={profile.profilePhoto || "/provider-avatar.jpg"}
                        alt={profile.fullName}
                        className="w-24 h-24 rounded-2xl object-cover border-2 border-[#C6A56B] shadow-md bg-[#182C43]"
                    />
                    <div className="absolute inset-0 rounded-2xl bg-[#0A1420]/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                        <Camera className="w-6 h-6 text-white" />
                    </div>
                </div>

                <div className="space-y-1.5 text-center sm:text-left">
                    <div className="flex items-center justify-center sm:justify-start gap-2">
                        <h3 className="text-lg font-black text-[#101F30] dark:text-[#F8F6F1]">
                            {profile.fullName}
                        </h3>
                        {profile.providerProfile.kycStatus === "verified" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                                <ShieldCheck className="w-3 h-3" /> Verified Pro
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-[#C6A56B] font-semibold">
                        Master {profile.providerProfile.mainCategory} • {profile.location.city}, West Bengal
                    </p>
                    <p className="text-xs text-[#83918D]">
                        ID: <strong className="font-mono text-[#101F30] dark:text-[#F8F6F1]">{profile.id}</strong> • Member since Oct 2026
                    </p>
                </div>
            </div>

            {/* Personal Details */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                    Personal & Contact Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">Full Name</label>
                        <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">Mobile Number</label>
                        <input
                            type="tel"
                            required
                            value={mobile}
                            onChange={(e) => setMobile(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>

                    <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">Email Address (Read-only)</label>
                        <input
                            type="email"
                            readOnly
                            value={profile.email}
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#83918D] cursor-not-allowed"
                        />
                    </div>

                    <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">Professional Bio / Introduction</label>
                        <textarea
                            rows={3}
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-medium text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>
                </div>
            </div>

            {/* Address & Operations */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                    Address & Base Charges
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-3">
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">Workshop / Home Address</label>
                        <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">Town / City</label>
                        <input
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">PIN Code</label>
                        <input
                            type="text"
                            value={pinCode}
                            onChange={(e) => setPinCode(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">Years in Trade</label>
                        <input
                            type="number"
                            min={1}
                            max={50}
                            value={yearsExperience}
                            onChange={(e) => setYearsExperience(Number(e.target.value))}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>

                    <div className="sm:col-span-3">
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase">
                            Standard Inspection / Base Visit Fee (₹)
                        </label>
                        <input
                            type="number"
                            min={100}
                            max={5000}
                            step={50}
                            value={expectedCharges}
                            onChange={(e) => setExpectedCharges(Number(e.target.value))}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#C6A56B] focus:outline-none focus:border-[#C6A56B]"
                        />
                        <p className="text-[10px] text-[#83918D] mt-1">
                            Shown to customers on the landing page for initial doorstep visit & inspection.
                        </p>
                    </div>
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
                    <span>{saving ? "Saving Changes…" : "Update Profile"}</span>
                </button>
            </div>
        </form>

        {/* Account Security & Password Card */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4 max-w-4xl">
            <div className="flex items-center gap-2.5 pb-2">
                <div className="p-2 rounded-xl bg-amber-500/15 text-[#C6A56B]">
                    <KeyRound className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Account Security & Password
                    </h3>
                    <p className="text-xs text-[#83918D]">
                        Change your account password to safeguard your provider access
                    </p>
                </div>
            </div>

            <form onSubmit={handlePasswordChange} className="space-y-4 max-w-lg">
                <div>
                    <label className="block text-xs font-bold text-[#83918D] uppercase mb-1">
                        Current or Temporary Password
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
                    className="px-5 py-2.5 rounded-xl text-xs font-black bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#0A1420] hover:bg-[#1E344F] dark:hover:bg-[#E0C797] transition shadow-sm disabled:opacity-60"
                >
                    {passwordUpdating ? "Updating Password…" : "Update Password"}
                </button>
            </form>
        </div>
    </div>
);
};
