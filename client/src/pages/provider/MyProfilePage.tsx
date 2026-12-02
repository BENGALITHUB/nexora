import React, { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Calendar,
    Camera,
    CheckCircle2,
    Clock,
    LogOut,
    Mail,
    MapPin,
    Phone,
    Save,
    ShieldAlert,
    ShieldCheck,
    Upload,
    User,
} from "lucide-react";
import { ChangePasswordForm } from "../../features/auth/ChangePasswordForm";
import { useAccountSignOut } from "../../features/auth/useAccountSignOut";
import {
    formatDisplayDate,
    getInitials,
    updateProviderProfile,
    uploadProviderAvatar,
    type ProviderProfileData,
} from "../../features/provider/providerApi";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData | null>>;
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

function getKycBadge(status?: string) {
    if (status === "verified") {
        return {
            label: "Verified Pro",
            className:
                "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30",
            verified: true,
        };
    }
    if (status === "rejected" || status === "resubmission_required") {
        return {
            label: status === "rejected" ? "KYC Rejected" : "Resubmission Required",
            className:
                "bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30",
            verified: false,
        };
    }
    if (status === "under_review" || status === "pending") {
        return {
            label: status === "under_review" ? "KYC Under Review" : "KYC Pending",
            className:
                "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
            verified: false,
        };
    }
    return {
        label: "KYC Not Submitted",
        className:
            "bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700",
        verified: false,
    };
}

export const MyProfilePage: React.FC = () => {
    const { profile, setProfile, refreshData, showToast } =
        useOutletContext<OutletContextType>();
    const { signOut, signingOut, signOutError } = useAccountSignOut();

    const [fullName, setFullName] = useState(profile.fullName || "");
    const [mobile, setMobile] = useState(profile.mobile || "");
    const [bio, setBio] = useState(profile.bio || "");
    const [address, setAddress] = useState(profile.location?.address || "");
    const [city, setCity] = useState(profile.location?.city || "");
    const [district, setDistrict] = useState(profile.location?.district || "");
    const [stateVal, setStateVal] = useState(profile.location?.state || "");
    const [pinCode, setPinCode] = useState(profile.location?.pinCode || "");
    const [yearsExperience, setYearsExperience] = useState<number>(
        profile.providerProfile?.yearsExperience ?? 0
    );
    const [expectedCharges, setExpectedCharges] = useState<number>(
        profile.providerProfile?.expectedCharges ?? 0
    );

    const [saving, setSaving] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    useEffect(() => {
        setFullName(profile.fullName || "");
        setMobile(profile.mobile || "");
        setBio(profile.bio || "");
        setAddress(profile.location?.address || "");
        setCity(profile.location?.city || "");
        setDistrict(profile.location?.district || "");
        setStateVal(profile.location?.state || "");
        setPinCode(profile.location?.pinCode || "");
        setYearsExperience(profile.providerProfile?.yearsExperience ?? 0);
        setExpectedCharges(profile.providerProfile?.expectedCharges ?? 0);
    }, [profile]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setErrorMessage(null);
        setSuccessMessage(null);
        try {
            const updated = await updateProviderProfile({
                fullName: fullName.trim(),
                mobile: mobile.trim(),
                bio: bio.trim(),
                address: address.trim(),
                city: city.trim(),
                district: district.trim(),
                state: stateVal.trim(),
                pinCode: pinCode.trim(),
                yearsExperience: Number(yearsExperience) || 0,
                expectedCharges: Number(expectedCharges) || 0,
            });
            setProfile(updated);
            await refreshData();
            setSuccessMessage("Professional profile details updated successfully.");
            showToast("Professional profile details updated successfully!");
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
            const res = await uploadProviderAvatar(file);
            setProfile(res.provider);
            await refreshData();
            setSuccessMessage("Profile photo uploaded and saved.");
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

    const kycBadge = getKycBadge(profile.providerProfile?.kycStatus);
    const regionLine = [
        profile.location?.city,
        profile.location?.district,
        profile.location?.state,
    ]
        .filter(Boolean)
        .join(", ");
    const addressSummary =
        [profile.location?.address, regionLine, profile.location?.pinCode]
            .filter(Boolean)
            .join(", ") || "Address not updated yet";
    const headlineSub = [
        profile.providerProfile?.mainCategory || "Service Provider",
        regionLine || undefined,
    ]
        .filter(Boolean)
        .join(" • ");

    return (
        <div className="w-full space-y-6">
            {/* Page Heading */}
            <div>
                <h2 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] tracking-tight">
                    My Provider Profile
                </h2>
                <p className="text-xs sm:text-sm text-[#83918D] mt-0.5">
                    Manage your public marketplace identity, contact details, service address,
                    experience, and inspection charges.
                </p>
            </div>

            {errorMessage && (
                <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                    {errorMessage}
                </div>
            )}

            {successMessage && (
                <div
                    role="status"
                    className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                    {successMessage}
                </div>
            )}

            {/* Full-Width Profile Hero Card */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm">
                <div className="flex flex-col lg:flex-row items-center lg:items-start gap-6">
                    {/* Avatar + Upload */}
                    <div className="flex flex-col items-center gap-2 shrink-0">
                        <div className="relative">
                            <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-[#C6A56B] bg-[#182C43] flex items-center justify-center shadow-md">
                                {profile.profilePhoto ? (
                                    <img
                                        src={profile.profilePhoto}
                                        alt={profile.fullName}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <span className="text-2xl font-black text-[#C6A56B]">
                                        {getInitials(profile.fullName)}
                                    </span>
                                )}
                            </div>
                            <label
                                htmlFor="provider-profile-photo"
                                className={`absolute -bottom-2 -right-2 p-2 bg-[#C6A56B] text-[#0A1420] rounded-xl cursor-pointer hover:bg-[#E0C797] transition shadow-md ${
                                    uploadingAvatar ? "opacity-50 pointer-events-none" : ""
                                }`}
                                title="Upload profile picture"
                            >
                                <Camera className="w-3.5 h-3.5" />
                                <input
                                    id="provider-profile-photo"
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
                            htmlFor="provider-profile-photo"
                            className={`inline-flex items-center gap-1 text-[11px] font-bold text-[#9E7F46] dark:text-[#C6A56B] hover:underline cursor-pointer ${
                                uploadingAvatar ? "opacity-50 pointer-events-none" : ""
                            }`}
                        >
                            <Upload className="w-3 h-3" />
                            <span>{uploadingAvatar ? "Uploading…" : "Change Photo"}</span>
                        </label>
                    </div>

                    {/* Identity Details */}
                    <div className="flex-1 min-w-0 text-center lg:text-left space-y-2">
                        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                            <h3 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1] truncate">
                                {profile.fullName}
                            </h3>
                            <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${kycBadge.className}`}
                            >
                                {kycBadge.verified ? (
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                ) : (
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                )}
                                {kycBadge.label}
                            </span>
                        </div>

                        <p className="text-xs font-bold text-[#9E7F46] dark:text-[#C6A56B]">
                            {headlineSub}
                        </p>

                        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs text-[#576561] dark:text-[#B3C1BD]">
                            <span className="flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                {profile.email}
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                                {profile.mobile || "Not provided"}
                            </span>
                        </div>

                        <p className="text-xs text-[#83918D] flex items-center justify-center lg:justify-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                            <span>{addressSummary}</span>
                        </p>

                        <div className="pt-1 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs font-semibold text-[#83918D]">
                            {profile.createdAt && (
                                <span className="flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-[#C6A56B]" /> Member
                                    since {formatDisplayDate(profile.createdAt)}
                                </span>
                            )}
                            <span className="flex items-center gap-1.5 font-mono">
                                <Clock className="w-3.5 h-3.5 text-[#C6A56B]" /> ID: {profile.id}
                            </span>
                        </div>
                    </div>

                    {/* Live Marketplace Stats */}
                    <div className="grid grid-cols-3 gap-2.5 w-full lg:w-auto lg:min-w-[300px] text-center shrink-0">
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                                {profile.providerProfile?.completedJobsCount ?? 0}
                            </div>
                            <div className="text-[10px] text-[#83918D] uppercase font-bold mt-0.5">
                                Completed
                            </div>
                        </div>
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-[#C6A56B]">
                                {(profile.providerProfile?.averageRating ?? 0) > 0
                                    ? profile.providerProfile.averageRating.toFixed(1)
                                    : "—"}
                            </div>
                            <div className="text-[10px] text-[#83918D] uppercase font-bold mt-0.5">
                                Avg Rating
                            </div>
                        </div>
                        <div className="p-3 bg-[#F8F6F1] dark:bg-[#0A1420] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="text-base font-black text-emerald-600 dark:text-emerald-400">
                                {profile.providerProfile?.todayBookingsCount ?? 0}
                            </div>
                            <div className="text-[10px] text-[#83918D] uppercase font-bold mt-0.5">
                                Today
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Editable Profile Form - Full-Width Responsive 12-Column Grid */}
            <form onSubmit={handleSave} className="space-y-6">
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                    {/* Personal & Contact Card */}
                    <div className="xl:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-5">
                        <div className="pb-4 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Personal &amp; Contact Information
                            </h3>
                            <p className="text-xs text-[#83918D] mt-0.5">
                                Keep your legal name, mobile number, and professional introduction up
                                to date.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label
                                    htmlFor="provider-full-name"
                                    className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                >
                                    Full Name
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                    <input
                                        id="provider-full-name"
                                        type="text"
                                        required
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="Your full legal name"
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="provider-mobile"
                                    className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                >
                                    Mobile Number
                                </label>
                                <div className="relative">
                                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                    <input
                                        id="provider-mobile"
                                        type="tel"
                                        required
                                        value={mobile}
                                        onChange={(e) => setMobile(e.target.value)}
                                        placeholder="+91 98000 00000"
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>
                            </div>

                            <div className="sm:col-span-2">
                                <label
                                    htmlFor="provider-email"
                                    className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                >
                                    Email Address{" "}
                                    <span className="text-[10px] text-[#83918D] lowercase font-normal">
                                        (verified login)
                                    </span>
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#83918D]" />
                                    <input
                                        id="provider-email"
                                        type="email"
                                        readOnly
                                        value={profile.email}
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#83918D] cursor-not-allowed"
                                    />
                                </div>
                            </div>

                            <div className="sm:col-span-2">
                                <label
                                    htmlFor="provider-bio"
                                    className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                >
                                    Professional Bio / Introduction
                                </label>
                                <textarea
                                    id="provider-bio"
                                    rows={4}
                                    maxLength={1000}
                                    value={bio}
                                    onChange={(e) => setBio(e.target.value)}
                                    placeholder="Describe your trade certifications, core specialties, tools carried, and areas covered..."
                                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-medium text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                />
                                <p className="text-[10px] text-[#83918D] mt-1">
                                    Displayed on your public provider card when customers browse
                                    nearby specialists.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Address & Trade Credentials Card */}
                    <div className="xl:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-5 flex flex-col justify-between">
                        <div className="space-y-5">
                            <div className="pb-4 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                                <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    Address &amp; Base Visit Charges
                                </h3>
                                <p className="text-xs text-[#83918D] mt-0.5">
                                    Used for proximity matching and transparent customer quotes.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2">
                                    <label
                                        htmlFor="provider-address"
                                        className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                    >
                                        Workshop / Home Address
                                    </label>
                                    <input
                                        id="provider-address"
                                        type="text"
                                        value={address}
                                        onChange={(e) => setAddress(e.target.value)}
                                        placeholder="House / Shop No, Street, Landmark"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="provider-city"
                                        className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                    >
                                        Town / City
                                    </label>
                                    <input
                                        id="provider-city"
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="City or town"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="provider-pincode"
                                        className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                    >
                                        PIN Code
                                    </label>
                                    <input
                                        id="provider-pincode"
                                        type="text"
                                        pattern="\d{6}"
                                        maxLength={6}
                                        value={pinCode}
                                        onChange={(e) => setPinCode(e.target.value)}
                                        placeholder="6-digit PIN"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="provider-district"
                                        className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                    >
                                        District
                                    </label>
                                    <input
                                        id="provider-district"
                                        type="text"
                                        value={district}
                                        onChange={(e) => setDistrict(e.target.value)}
                                        placeholder="District"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="provider-state"
                                        className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                    >
                                        State
                                    </label>
                                    <input
                                        id="provider-state"
                                        type="text"
                                        value={stateVal}
                                        onChange={(e) => setStateVal(e.target.value)}
                                        placeholder="State"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="provider-experience"
                                        className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                    >
                                        Years in Trade
                                    </label>
                                    <input
                                        id="provider-experience"
                                        type="number"
                                        min={0}
                                        max={60}
                                        value={yearsExperience}
                                        onChange={(e) => setYearsExperience(Number(e.target.value))}
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="provider-charges"
                                        className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider mb-2"
                                    >
                                        Base Visit Fee (₹)
                                    </label>
                                    <input
                                        id="provider-charges"
                                        type="number"
                                        min={0}
                                        max={50000}
                                        step={10}
                                        value={expectedCharges}
                                        onChange={(e) => setExpectedCharges(Number(e.target.value))}
                                        className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#9E7F46] dark:text-[#C6A56B] focus:outline-none focus:border-[#C6A56B]"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="pt-4 border-t border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-3">
                            <p className="text-[10px] text-[#83918D]">
                                {expectedCharges > 0
                                    ? `Shown as ₹${expectedCharges.toLocaleString("en-IN")} base visit fee`
                                    : "Shown as Price on request"}
                            </p>
                            <button
                                type="submit"
                                disabled={saving}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-sm disabled:opacity-50 shrink-0"
                            >
                                <Save className="w-4 h-4" />
                                <span>{saving ? "Saving…" : "Save Profile"}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </form>

            {/* Security & Session Management - Balanced 12-Column Row */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7">
                    <ChangePasswordForm />
                </div>

                <div className="xl:col-span-5 space-y-4">
                    <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <h3 className="text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Account Session
                            </h3>
                            <p className="text-xs text-[#83918D] mt-0.5">
                                Sign out of your NEXORA Provider Portal on this browser.
                            </p>
                            {signOutError && (
                                <p
                                    role="alert"
                                    className="text-xs text-rose-600 dark:text-rose-400 mt-1"
                                >
                                    {signOutError}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => void signOut()}
                            disabled={signingOut}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white transition shadow-sm shrink-0"
                        >
                            <LogOut className="w-4 h-4" />
                            <span>{signingOut ? "Signing out…" : "Log Out"}</span>
                        </button>
                    </div>

                    <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                        <div className="text-xs space-y-1">
                            <p className="font-bold">Protected Provider Account</p>
                            <p className="text-emerald-700 dark:text-emerald-400">
                                Customers only receive your direct contact number after you accept
                                a service request or booking assignment.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
