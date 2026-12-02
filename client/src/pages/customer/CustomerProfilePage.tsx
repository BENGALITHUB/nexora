import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import {
    User,
    Mail,
    Phone,
    MapPin,
    ShieldCheck,
    Save,
    Calendar,
    CheckCircle2,
    Clock,
    Camera,
    LogOut,
    Upload,
} from "lucide-react";
import { ChangePasswordForm } from "../../features/auth/ChangePasswordForm";
import { useAccountSignOut } from "../../features/auth/useAccountSignOut";
import {
    updateCustomerProfile,
    uploadCustomerAvatar,
    formatDisplayDate,
    getInitials,
    type CustomerProfileData,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    setProfile: React.Dispatch<React.SetStateAction<CustomerProfileData | null>>;
    refreshData: () => Promise<void>;
    showToast: (msg: string) => void;
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
]);

export const CustomerProfilePage: React.FC = () => {
    const { profile, setProfile, refreshData, showToast } =
        useOutletContext<OutletContextType>();
    const { signOut, signingOut, signOutError } = useAccountSignOut();

    const [fullName, setFullName] = useState(profile.fullName);
    const [mobile, setMobile] = useState(profile.mobile);
    const [address, setAddress] = useState(profile.location.address);
    const [city, setCity] = useState(profile.location.city);
    const [district, setDistrict] = useState(profile.location.district);
    const [stateVal, setStateVal] = useState(profile.location.state);
    const [pinCode, setPinCode] = useState(profile.location.pinCode);
    const [saving, setSaving] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    useEffect(() => {
        setFullName(profile.fullName);
        setMobile(profile.mobile);
        setAddress(profile.location.address);
        setCity(profile.location.city);
        setDistrict(profile.location.district);
        setStateVal(profile.location.state);
        setPinCode(profile.location.pinCode);
    }, [profile]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setErrorMessage(null);
        setSuccessMessage(null);
        try {
            const updated = await updateCustomerProfile({
                fullName,
                mobile,
                address,
                city,
                district,
                state: stateVal,
                pinCode,
            });
            setProfile(updated);
            await refreshData();
            setSuccessMessage("Profile details updated successfully.");
            showToast("Profile details updated successfully!");
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : "Failed to update profile details.";
            setErrorMessage(msg);
            showToast(msg);
        } finally {
            setSaving(false);
        }
    };

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setErrorMessage(null);
        setSuccessMessage(null);

        if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
            const msg = "Please upload a valid JPEG, PNG, WEBP, or GIF image.";
            setErrorMessage(msg);
            showToast(msg);
            e.target.value = "";
            return;
        }
        if (file.size > MAX_AVATAR_BYTES) {
            const msg = "Profile picture must be 5 MB or smaller.";
            setErrorMessage(msg);
            showToast(msg);
            e.target.value = "";
            return;
        }

        setUploadingAvatar(true);
        try {
            const res = await uploadCustomerAvatar(file);
            setProfile(res.customer);
            await refreshData();
            setSuccessMessage("Profile picture uploaded and updated.");
            showToast("Profile photo updated successfully!");
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : "Failed to upload profile photo.";
            setErrorMessage(msg);
            showToast(msg);
        } finally {
            setUploadingAvatar(false);
            e.target.value = "";
        }
    };

    const handleSignOut = () => {
        void signOut();
    };

    const locationLine =
        [profile.location.address, profile.location.city, profile.location.pinCode]
            .filter(Boolean)
            .join(", ") || "Address not updated yet";

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] tracking-tight">
                    My Profile
                </h1>
                <p className="text-xs sm:text-sm text-[#83918D] mt-0.5">
                    Manage your personal information, profile picture, password, and account session.
                </p>
            </div>

            {errorMessage && (
                <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                    {errorMessage}
                </div>
            )}

            {successMessage && (
                <div
                    role="status"
                    className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                    {successMessage}
                </div>
            )}

            {/* Profile Hero Card */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                    <div className="flex flex-col items-center gap-2">
                        <div className="relative">
                            <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-[#C6A56B] bg-[#182C43] flex items-center justify-center shadow-md">
                                {profile.profilePhoto ? (
                                    <img
                                        src={profile.profilePhoto}
                                        alt={profile.fullName}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <span className="text-xl font-black text-[#C6A56B]">
                                        {getInitials(profile.fullName)}
                                    </span>
                                )}
                            </div>
                            <label
                                htmlFor="profile-photo"
                                className={`absolute -bottom-2 -right-2 p-2 bg-[#C6A56B] text-[#0A1420] rounded-xl cursor-pointer hover:bg-[#E0C797] transition shadow-md ${
                                    uploadingAvatar ? "opacity-50 pointer-events-none" : ""
                                }`}
                                title="Upload profile picture"
                            >
                                <Camera className="w-3.5 h-3.5" />
                                <input
                                    id="profile-photo"
                                    aria-label="Upload profile picture"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    className="hidden"
                                    disabled={uploadingAvatar}
                                    onChange={(e) => void handleAvatarChange(e)}
                                />
                            </label>
                        </div>

                        <label
                            htmlFor="profile-photo"
                            className={`inline-flex items-center gap-1 text-[11px] font-bold text-[#9E7F46] dark:text-[#C6A56B] hover:underline cursor-pointer ${
                                uploadingAvatar ? "opacity-50 pointer-events-none" : ""
                            }`}
                        >
                            <Upload className="w-3 h-3" />
                            <span>{uploadingAvatar ? "Uploading photo…" : "Change Photo"}</span>
                        </label>
                    </div>

                    <div className="flex-1 text-center sm:text-left space-y-2">
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                            <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                                {profile.fullName}
                            </h2>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E9E5DD] dark:bg-[#1E344F] text-[#C6A56B]">
                                <ShieldCheck className="w-3.5 h-3.5" />{" "}
                                {profile.status === "active" ? "Verified Customer" : profile.status}
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-[#576561] dark:text-[#B3C1BD]">
                            <span className="flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-[#C6A56B]" />
                                {profile.email}
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-[#C6A56B]" />
                                {profile.mobile || "Not provided"}
                            </span>
                        </div>

                        <p className="text-xs text-[#83918D] flex items-center justify-center sm:justify-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                            {locationLine}
                        </p>

                        <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-semibold text-[#83918D]">
                            {profile.createdAt && (
                                <span className="flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-[#C6A56B]" /> Member since{" "}
                                    {formatDisplayDate(profile.createdAt)}
                                </span>
                            )}
                            <span className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-[#C6A56B]" /> Customer ID: {profile.id}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 w-full sm:w-auto text-center">
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                                {profile.stats?.totalBookings ?? 0}
                            </div>
                            <div className="text-[10px] text-[#83918D] uppercase font-bold">Total Orders</div>
                        </div>
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-[#C6A56B]">
                                {profile.stats?.completedServices ?? 0}
                            </div>
                            <div className="text-[10px] text-[#83918D] uppercase font-bold">Completed</div>
                        </div>
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-emerald-500">
                                {profile.stats?.activeBookings ?? 0}
                            </div>
                            <div className="text-[10px] text-[#83918D] uppercase font-bold">Active</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit Profile Form */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between pb-5 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                    <div>
                        <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Personal & Contact Information
                        </h3>
                        <p className="text-xs text-[#83918D]">
                            Update your name, contact phone number, and primary service address.
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="pt-6 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div>
                            <label
                                htmlFor="customer-full-name"
                                className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                            >
                                Full Name
                            </label>
                            <div className="relative">
                                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                <input
                                    id="customer-full-name"
                                    type="text"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    placeholder="Your full legal name"
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="customer-mobile"
                                className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                            >
                                Mobile Number
                            </label>
                            <div className="relative">
                                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                <input
                                    id="customer-mobile"
                                    type="tel"
                                    required
                                    value={mobile}
                                    onChange={(e) => setMobile(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    placeholder="+91 98000 00000"
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="customer-email"
                                className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                            >
                                Email Address{" "}
                                <span className="text-[10px] text-[#83918D] lowercase font-normal">
                                    (primary login)
                                </span>
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                <input
                                    id="customer-email"
                                    type="email"
                                    readOnly
                                    value={profile.email}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#83918D] cursor-not-allowed"
                                />
                            </div>
                            <span className="text-[10px] text-[#83918D] mt-1 block">
                                Verified login email. Contact support to update email.
                            </span>
                        </div>

                        <div>
                            <label
                                htmlFor="customer-city"
                                className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                            >
                                Town / City
                            </label>
                            <input
                                id="customer-city"
                                type="text"
                                required
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                placeholder="City or town"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label
                                htmlFor="customer-address"
                                className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                            >
                                Primary Service Address (House No, Ward, Street & Landmark)
                            </label>
                            <textarea
                                id="customer-address"
                                rows={2}
                                required
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                placeholder="House No, Street, Landmark"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="customer-pincode"
                                className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                            >
                                Postal PIN Code
                            </label>
                            <input
                                id="customer-pincode"
                                type="text"
                                required
                                pattern="\d{6}"
                                maxLength={6}
                                value={pinCode}
                                onChange={(e) => setPinCode(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                placeholder="6-digit PIN code"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label
                                    htmlFor="customer-district"
                                    className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                >
                                    District
                                </label>
                                <input
                                    id="customer-district"
                                    type="text"
                                    value={district}
                                    onChange={(e) => setDistrict(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    placeholder="District"
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="customer-state"
                                    className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                >
                                    State
                                </label>
                                <input
                                    id="customer-state"
                                    type="text"
                                    value={stateVal}
                                    onChange={(e) => setStateVal(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    placeholder="State"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black bg-[#C6A56B] text-[#0A1420] hover:bg-[#E0C797] disabled:opacity-50 transition shadow-sm"
                        >
                            <Save className="w-4 h-4" />
                            {saving ? "Saving Changes…" : "Save Profile Details"}
                        </button>
                    </div>
                </form>
            </div>

            {/* Password Management */}
            <ChangePasswordForm />

            {/* Account Session & Logout */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Account Session
                    </h3>
                    <p className="text-xs text-[#83918D]">
                        End your current NEXORA Customer Portal session on this browser.
                    </p>
                    {signOutError && (
                        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                            {signOutError}
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={signingOut}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white transition shadow-sm self-start sm:self-auto"
                >
                    <LogOut className="w-4 h-4" />
                    {signingOut ? "Signing out…" : "Log Out"}
                </button>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <div className="text-xs space-y-1">
                    <p className="font-bold">Protected Customer Account</p>
                    <p className="text-emerald-700 dark:text-emerald-400">
                        Your phone number and profile address are shared with assigned local technicians only when a service booking is confirmed.
                    </p>
                </div>
            </div>
        </div>
    );
};
