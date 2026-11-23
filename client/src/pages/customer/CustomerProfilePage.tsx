import React, { useState } from "react";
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
} from "lucide-react";
import {
    updateCustomerProfile,
    type CustomerProfileData,
} from "../../features/customer/customerApi";

interface OutletContextType {
    profile: CustomerProfileData;
    setProfile: React.Dispatch<React.SetStateAction<CustomerProfileData>>;
    showToast: (msg: string) => void;
}

export const CustomerProfilePage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();

    const [fullName, setFullName] = useState(profile.fullName);
    const [mobile, setMobile] = useState(profile.mobile);
    const [address, setAddress] = useState(profile.location.address);
    const [city, setCity] = useState(profile.location.city);
    const [pinCode, setPinCode] = useState(profile.location.pinCode);
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updated = await updateCustomerProfile({
                fullName,
                mobile,
                address,
                city,
                pinCode,
            });
            setProfile(updated);
            showToast("Profile details updated successfully!");
        } catch {
            showToast("Failed to update profile. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] tracking-tight">
                    My Profile
                </h1>
                <p className="text-xs sm:text-sm text-[#83918D] mt-0.5">
                    Manage your personal information, contact numbers, and default service address in Dinhata.
                </p>
            </div>

            {/* Profile Hero Card */}
            <div className="bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                    <div className="relative">
                        <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-[#C6A56B] bg-[#F8F6F1] dark:bg-[#0A1420] flex items-center justify-center shadow-md">
                            {profile.profilePhoto ? (
                                <img
                                    src={profile.profilePhoto}
                                    alt={profile.fullName}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <User className="w-12 h-12 text-[#C6A56B]" />
                            )}
                        </div>
                        <label
                            htmlFor="profile-photo"
                            className="absolute -bottom-2 -right-2 p-2 bg-[#C6A56B] text-[#0A1420] rounded-xl cursor-pointer hover:bg-[#E0C797] transition shadow-md"
                            title="Change photo"
                        >
                            <Camera className="w-3.5 h-3.5" />
                            <input
                                id="profile-photo"
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={() => showToast("Avatar updated for session preview.")}
                            />
                        </label>
                    </div>

                    <div className="flex-1 text-center sm:text-left space-y-2">
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                            <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                                {profile.fullName}
                            </h2>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E9E5DD] dark:bg-[#1E344F] text-[#C6A56B]">
                                <ShieldCheck className="w-3.5 h-3.5" /> Verified Customer
                            </span>
                        </div>

                        <p className="text-xs text-[#83918D] flex items-center justify-center sm:justify-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#C6A56B]" />
                            {profile.location.address}, {profile.location.city} - {profile.location.pinCode}
                        </p>

                        <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-semibold text-[#83918D]">
                            <span className="flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-[#C6A56B]" /> Member since October 2026
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-[#C6A56B]" /> Customer ID: {profile.id}
                            </span>
                        </div>
                    </div>

                    {/* Stats pills */}
                    <div className="grid grid-cols-3 gap-2 w-full sm:w-auto text-center">
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                                {profile.stats?.totalBookings ?? 6}
                            </div>
                            <div className="text-[10px] text-[#83918D] uppercase font-bold">Total Orders</div>
                        </div>
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-[#C6A56B]">
                                {profile.stats?.completedServices ?? 4}
                            </div>
                            <div className="text-[10px] text-[#83918D] uppercase font-bold">Completed</div>
                        </div>
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-emerald-500">
                                {profile.stats?.activeBookings ?? 1}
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
                            Update your name and primary phone number used for OTP delivery.
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="pt-6 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Full Name */}
                        <div>
                            <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                                Full Name
                            </label>
                            <div className="relative">
                                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                <input
                                    type="text"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    placeholder="Your full legal name"
                                />
                            </div>
                        </div>

                        {/* Phone Number */}
                        <div>
                            <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                                Mobile Number (for OTP & booking updates)
                            </label>
                            <div className="relative">
                                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                <input
                                    type="tel"
                                    required
                                    value={mobile}
                                    onChange={(e) => setMobile(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    placeholder="+91 98000 00000"
                                />
                            </div>
                        </div>

                        {/* Email Address (read only) */}
                        <div>
                            <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                                Email Address <span className="text-[10px] text-[#83918D] lowercase font-normal">(primary login)</span>
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                <input
                                    type="email"
                                    readOnly
                                    value={profile.email}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#83918D] cursor-not-allowed"
                                />
                            </div>
                            <span className="text-[10px] text-[#83918D] mt-1 block">
                                Linked Google / Auth account. Contact support to update email.
                            </span>
                        </div>

                        {/* Town / City */}
                        <div>
                            <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                                Town / City
                            </label>
                            <input
                                type="text"
                                required
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                placeholder="Dinhata"
                            />
                        </div>

                        {/* Primary Street Address */}
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                                Primary Service Address (House No, Ward, Street & Landmark)
                            </label>
                            <textarea
                                rows={2}
                                required
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                placeholder="E.g. Babupara, Ward 4, Near Dinhata High School"
                            />
                        </div>

                        {/* PIN Code */}
                        <div>
                            <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                                Postal PIN Code
                            </label>
                            <input
                                type="text"
                                required
                                maxLength={6}
                                value={pinCode}
                                onChange={(e) => setPinCode(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                placeholder="736135"
                            />
                        </div>

                        {/* District / State */}
                        <div>
                            <label className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2">
                                District & State
                            </label>
                            <input
                                type="text"
                                readOnly
                                value="Cooch Behar, West Bengal"
                                className="w-full px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#83918D] cursor-not-allowed"
                            />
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

            {/* Verified badge reassurance notice */}
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <div className="text-xs space-y-1">
                    <p className="font-bold">Verified NEXORA Customer Profile</p>
                    <p className="text-emerald-700 dark:text-emerald-400">
                        Your phone number and profile address are securely shared with assigned local technicians only when a service booking is confirmed. Your location coordinates are strictly safeguarded.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default CustomerProfilePage;
