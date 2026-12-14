import React, { useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { ChangePasswordForm } from "../../features/auth/ChangePasswordForm";
import { useOutletContext } from "react-router-dom";
import {
    Save,
    Camera,
    ShieldCheck,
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

export const MyProfilePage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();

    const [organizationName, setOrganizationName] = useState(
        profile.providerProfile.organizationName || profile.organizationName || ""
    );
    const [authorizedContactPerson, setAuthorizedContactPerson] = useState(
        profile.providerProfile.authorizedContactPerson ||
            profile.authorizedContactPerson ||
            ""
    );
    const [fullName, setFullName] = useState(profile.fullName);
    const [mobile, setMobile] = useState(profile.mobile);
    const [bio, setBio] = useState(profile.bio);
    const [address, setAddress] = useState(profile.location.address);
    const [city, setCity] = useState(profile.location.city);
    const [pinCode, setPinCode] = useState(profile.location.pinCode);
    const [yearsExperience, setYearsExperience] = useState(profile.providerProfile.yearsExperience);
    const [expectedCharges, setExpectedCharges] = useState(profile.providerProfile.expectedCharges);
    const [saving, setSaving] = useState(false);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updated = await updateProviderProfile({
                ...(organizationName.trim()
                    ? { organizationName: organizationName.trim() }
                    : {}),
                ...(authorizedContactPerson.trim()
                    ? { authorizedContactPerson: authorizedContactPerson.trim() }
                    : {}),
                fullName: organizationName.trim() || fullName,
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
        <div className="space-y-5 w-full">
        <form onSubmit={handleSave} className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Provider Profile
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Manage your public marketplace presence, contact details, experience, and base visit charges
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Profile Avatar Card */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-col sm:flex-row items-center gap-6">
                <div className="relative group">
                    <img
                        src={profile.profilePhoto || "/provider-avatar.jpg"}
                        alt={profile.fullName}
                        className="w-24 h-24 rounded-2xl object-cover border-2 border-[#B89A56] shadow-sm bg-[#1C1B18]"
                    />
                    <div className="absolute inset-0 rounded-2xl bg-[#0A1D14]/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                        <Camera className="w-6 h-6 text-white" />
                    </div>
                </div>

                <div className="space-y-1.5 text-center sm:text-left">
                    <div className="flex items-center justify-center sm:justify-start gap-2">
                        <h3 className="text-lg font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                            {profile.providerProfile.organizationName || profile.fullName}
                        </h3>
                        {profile.providerProfile.kycStatus === "verified" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4EC] dark:bg-emerald-500/20 text-[#177A4D] dark:text-emerald-400 border border-[#CBE7D6] dark:border-emerald-500/30">
                                <ShieldCheck className="w-3 h-3" /> Verified Organization
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-[#9E7F46] font-semibold">
                        {[
                            profile.providerProfile.mainCategory,
                            ...(profile.providerProfile.additionalCategories || []),
                        ]
                            .filter(Boolean)
                            .join(", ")}{" "}
                        • {profile.location.city}
                        {profile.location.state ? `, ${profile.location.state}` : ""}
                    </p>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        ID: <strong className="font-mono text-[#1C1B18] dark:text-[#F8FAFC]">{profile.id}</strong> • Member since Oct 2026
                    </p>
                </div>
            </div>

            {/* Organization & Contact Details */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                    Organization &amp; Contact Information
                </h3>

                {profile.needsOrganizationProfile ? (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                        Please complete your Company / Organization Name and Authorized Contact Person below to keep your agency profile up to date.
                    </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Company / Organization Name
                        </label>
                        <input
                            type="text"
                            required
                            value={organizationName || fullName}
                            onChange={(e) => {
                                setOrganizationName(e.target.value);
                                setFullName(e.target.value);
                            }}
                            placeholder="e.g. ABC Home Services"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Authorized Contact Person
                        </label>
                        <input
                            type="text"
                            value={authorizedContactPerson}
                            onChange={(e) => setAuthorizedContactPerson(e.target.value)}
                            placeholder="Authorized representative name"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">Mobile Number</label>
                        <input
                            type="tel"
                            required
                            value={mobile}
                            onChange={(e) => setMobile(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">Email Address (Read-only)</label>
                        <input
                            type="email"
                            readOnly
                            value={profile.email}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F2EFE9] dark:bg-[#0B111A]/60 border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8] cursor-not-allowed"
                        />
                    </div>

                    <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">Professional Bio / Introduction</label>
                        <textarea
                            rows={3}
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-medium text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>
                </div>
            </div>

            {/* Address & Operations */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                    Address & Base Charges
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-3">
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">Workshop / Home Address</label>
                        <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">Town / City</label>
                        <input
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">PIN Code</label>
                        <input
                            type="text"
                            value={pinCode}
                            onChange={(e) => setPinCode(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">Years in Trade</label>
                        <input
                            type="number"
                            min={1}
                            max={50}
                            value={yearsExperience}
                            onChange={(e) => setYearsExperience(Number(e.target.value))}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div className="sm:col-span-3">
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Standard Inspection / Base Visit Fee (₹)
                        </label>
                        <input
                            type="number"
                            min={100}
                            max={5000}
                            step={50}
                            value={expectedCharges}
                            onChange={(e) => setExpectedCharges(Number(e.target.value))}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#9E7F46] focus:outline-none focus:border-[#B89A56]"
                        />
                        <p className="text-[10px] text-[#6B675E] dark:text-[#94A3B8] mt-1">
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
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving Changes…" : "Update Profile"}</span>
                </button>
            </div>
        </form>
            <ChangePasswordForm variant="customer" />
        </div>
    );
};
