import React, { useEffect, useState, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import {
    User,
    Phone,
    Shield,
    MapPin,
    Calendar,
    Save,
    Camera,
    CheckCircle2,
    Clock,
    AlertCircle,
    Loader2,
    Trash2,
    ShieldCheck,
} from "lucide-react";
import {
    getAdminProfile,
    updateAdminProfile,
    uploadAdminAvatar,
    type AdminProfileData,
} from "../../features/admin/adminManagementApi";
import { useAdmin } from "../../context/AdminContext";

export const AdminProfilePage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const { updateAdminState } = useAdmin();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [profile, setProfile] = useState<AdminProfileData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // Form fields
    const [fullName, setFullName] = useState("");
    const [mobile, setMobile] = useState("");
    const [address, setAddress] = useState("");
    const [city, setCity] = useState("");
    const [district, setDistrict] = useState("");
    const [stateVal, setStateVal] = useState("");
    const [pinCode, setPinCode] = useState("");
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;
        async function loadProfile() {
            try {
                const data = await getAdminProfile();
                if (isMounted) {
                    setProfile(data);
                    setFullName(data.fullName || "");
                    setMobile(data.mobile || "");
                    setAddress(data.location?.address || "");
                    setCity(data.location?.city || "Cooch Behar");
                    setDistrict(data.location?.district || "Cooch Behar");
                    setStateVal(data.location?.state || "West Bengal");
                    setPinCode(data.location?.pinCode || "736101");
                    setAvatarUrl(data.profilePhoto?.secureUrl || null);
                    updateAdminState(data);
                }
            } catch (err: any) {
                if (isMounted) {
                    setErrorMessage(err.message || "Failed to load administrative profile.");
                }
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }
        loadProfile();
        return () => {
            isMounted = false;
        };
    }, []);

    const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            showToast("Please choose a valid image file (JPEG, PNG, or WEBP).", "error");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            showToast("Avatar image must not exceed 5MB in size.", "error");
            return;
        }

        setIsUploadingPhoto(true);
        setErrorMessage(null);

        try {
            const res = await uploadAdminAvatar(file);
            setAvatarUrl(res.avatarUrl);
            updateAdminState({
                profilePhoto: { secureUrl: res.avatarUrl, publicId: res.publicId },
            });
            showToast("Portrait avatar updated successfully.", "success");
        } catch (err: any) {
            setErrorMessage(err.message || "Failed to upload avatar image.");
            showToast(err.message || "Failed to upload avatar image.", "error");
        } finally {
            setIsUploadingPhoto(false);
        }
    };

    const handleRemovePhoto = async () => {
        try {
            await updateAdminProfile({
                profilePhoto: { secureUrl: "", publicId: "" },
            });
            setAvatarUrl(null);
            updateAdminState({ profilePhoto: undefined });
            showToast("Avatar photo removed. Displaying initials fallback.", "info");
        } catch (err: any) {
            showToast(err.message || "Failed to remove avatar photo.", "error");
        }
    };

    const handleSaveChanges = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMessage(null);
        setSuccessMessage(null);

        if (!fullName.trim()) {
            setErrorMessage("Full name is required.");
            return;
        }

        setIsSaving(true);
        try {
            const updated = await updateAdminProfile({
                fullName: fullName.trim(),
                mobile: mobile.trim(),
                location: {
                    address: address.trim(),
                    city: city.trim(),
                    district: district.trim(),
                    state: stateVal.trim(),
                    pinCode: pinCode.trim(),
                },
            });

            setProfile(updated);
            updateAdminState(updated);
            setSuccessMessage("Administrative profile information saved to system ledger.");
            showToast("Admin profile updated successfully.", "success");
        } catch (err: any) {
            setErrorMessage(err.message || "Failed to update profile details.");
            showToast(err.message || "Failed to update profile details.", "error");
        } finally {
            setIsSaving(false);
        }
    };

    const getInitials = (name: string) => {
        if (!name) return "AD";
        const parts = name.trim().split(" ");
        if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
                <Loader2 className="w-8 h-8 text-[#C6A56B] animate-spin" />
                <span className="text-xs font-semibold text-[#576561] dark:text-[#B3C1BD]">
                    Loading verified administrative credentials…
                </span>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Admin Profile &amp; Governance
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Manage your verified identity, administrative contact points, and operational jurisdiction
                    </p>
                </div>

                <button
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors disabled:opacity-60"
                >
                    {isSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <Save className="w-4 h-4" />
                    )}
                    <span>{isSaving ? "Saving..." : "Save Profile"}</span>
                </button>
            </div>

            {/* Error or Success Banner */}
            {errorMessage && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMessage}</span>
                </div>
            )}

            {successMessage && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMessage}</span>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column: ID Card & Security Overview */}
                <div className="space-y-6">
                    <div className="p-6 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs text-center flex flex-col items-center">
                        {/* Profile Picture with Upload Overlay */}
                        <div className="relative group mb-4">
                            {avatarUrl ? (
                                <img
                                    src={avatarUrl}
                                    alt={profile?.fullName || "Admin"}
                                    className="w-24 h-24 rounded-full object-cover border-2 border-[#C6A56B] shadow-md"
                                />
                            ) : (
                                <div className="w-24 h-24 rounded-full bg-[#101F30] dark:bg-[#C6A56B] text-[#F8F6F1] dark:text-[#101F30] flex items-center justify-center font-headline font-bold text-2xl border-2 border-[#C6A56B] shadow-md">
                                    {getInitials(profile?.fullName || "Admin")}
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={isUploadingPhoto}
                                className="absolute bottom-0 right-0 p-2 rounded-full bg-[#C6A56B] text-[#101F30] shadow-md hover:bg-[#E0C797] transition-all cursor-pointer"
                                title="Upload new portrait photo"
                                aria-label="Upload new portrait photo"
                            >
                                {isUploadingPhoto ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Camera className="w-4 h-4" />
                                )}
                            </button>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={handlePhotoSelect}
                            />
                        </div>

                        {avatarUrl && (
                            <button
                                type="button"
                                onClick={handleRemovePhoto}
                                className="text-[11px] text-red-500 hover:text-red-600 flex items-center gap-1 mb-3 transition-colors"
                            >
                                <Trash2 className="w-3 h-3" />
                                <span>Remove Photo</span>
                            </button>
                        )}

                        <h2 className="font-headline font-bold text-lg text-[#101F30] dark:text-[#F8F6F1]">
                            {profile?.fullName || "Super Admin"}
                        </h2>
                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                            {profile?.email}
                        </p>

                        <div className="flex items-center gap-2 mt-3">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]">
                                <ShieldCheck className="w-3 h-3" />
                                <span>{profile?.role === "admin" ? "Master Admin" : profile?.role}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                <span className="capitalize">{profile?.status || "Active"}</span>
                            </span>
                        </div>

                        {/* Security Metadata Box */}
                        <div className="w-full mt-6 pt-5 border-t border-[#E9E5DD] dark:border-[#1E344F] text-left space-y-2.5 text-xs">
                            <div className="flex items-center justify-between text-[#576561] dark:text-[#B3C1BD]">
                                <span className="flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-[#83918D]" />
                                    <span>Last Active</span>
                                </span>
                                <span className="font-mono font-medium text-[#101F30] dark:text-[#F8F6F1]">
                                    {profile?.lastLoginAt
                                        ? new Date(profile.lastLoginAt).toLocaleDateString("en-IN", {
                                              day: "2-digit",
                                              month: "short",
                                              hour: "2-digit",
                                              minute: "2-digit",
                                          })
                                        : "Current Session"}
                                </span>
                            </div>

                            <div className="flex items-center justify-between text-[#576561] dark:text-[#B3C1BD]">
                                <span className="flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-[#83918D]" />
                                    <span>Member Since</span>
                                </span>
                                <span className="font-mono font-medium text-[#101F30] dark:text-[#F8F6F1]">
                                    {profile?.createdAt
                                        ? new Date(profile.createdAt).toLocaleDateString("en-IN", {
                                              day: "2-digit",
                                              month: "short",
                                              year: "numeric",
                                          })
                                        : "Nov 2026"}
                                </span>
                            </div>

                            <div className="flex items-center justify-between text-[#576561] dark:text-[#B3C1BD]">
                                <span className="flex items-center gap-1.5">
                                    <Shield className="w-3.5 h-3.5 text-[#83918D]" />
                                    <span>Two-Factor Auth</span>
                                </span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                    Enforced (MFA)
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column: Editable Profile Details */}
                <div className="lg:col-span-2 space-y-6">
                    <form onSubmit={handleSaveChanges} className="space-y-6">
                        {/* Section: Personal & Contact Information */}
                        <div className="p-6 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4">
                            <div className="flex items-center gap-2 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                                <User className="w-5 h-5 text-[#C6A56B]" />
                                <div>
                                    <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                        Administrative Credentials
                                    </h3>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                        Verified account identity for marketplace governance
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                <div>
                                    <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Full Name
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            value={fullName}
                                            onChange={(e) => setFullName(e.target.value)}
                                            placeholder="Sanjib Sen"
                                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                            required
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Administrative Email
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="email"
                                            value={profile?.email || ""}
                                            disabled
                                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#F2EFE9] dark:bg-[#152335] text-[#83918D] cursor-not-allowed font-mono"
                                        />
                                        <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                                    </div>
                                    <span className="text-[11px] text-[#83918D] mt-1 block">
                                        Secured via email-dispatched MFA challenge codes
                                    </span>
                                </div>

                                <div>
                                    <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Mobile Phone Number
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="tel"
                                            value={mobile}
                                            onChange={(e) => setMobile(e.target.value)}
                                            placeholder="+91 98765 43210"
                                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden font-mono"
                                        />
                                        <Phone className="w-3.5 h-3.5 text-[#83918D] absolute right-3 top-1/2 -translate-y-1/2" />
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Designated Staff Role
                                    </label>
                                    <input
                                        type="text"
                                        value="Super Administrator (Full System Scope)"
                                        disabled
                                        className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#F2EFE9] dark:bg-[#152335] text-[#83918D] cursor-not-allowed font-medium"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section: Operational Jurisdiction & Headquarters */}
                        <div className="p-6 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4">
                            <div className="flex items-center gap-2 border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                                <MapPin className="w-5 h-5 text-[#C6A56B]" />
                                <div>
                                    <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                        Operational Office &amp; Jurisdiction
                                    </h3>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                        Location headquarters for regional marketplace dispatches
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4 text-xs">
                                <div>
                                    <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Office / Dispatch Address
                                    </label>
                                    <input
                                        type="text"
                                        value={address}
                                        onChange={(e) => setAddress(e.target.value)}
                                        placeholder="District Administrative Complex, Sagar Dighi Road"
                                        className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            City / Town
                                        </label>
                                        <input
                                            type="text"
                                            value={city}
                                            onChange={(e) => setCity(e.target.value)}
                                            placeholder="Cooch Behar"
                                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            District
                                        </label>
                                        <input
                                            type="text"
                                            value={district}
                                            onChange={(e) => setDistrict(e.target.value)}
                                            placeholder="Cooch Behar"
                                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            State
                                        </label>
                                        <input
                                            type="text"
                                            value={stateVal}
                                            onChange={(e) => setStateVal(e.target.value)}
                                            placeholder="West Bengal"
                                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                            PIN Code
                                        </label>
                                        <input
                                            type="text"
                                            value={pinCode}
                                            onChange={(e) => setPinCode(e.target.value)}
                                            placeholder="736101"
                                            className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden font-mono"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Save Action Footer */}
                        <div className="flex items-center justify-end gap-3 pt-2">
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
                            >
                                {isSaving ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Save className="w-4 h-4" />
                                )}
                                <span>{isSaving ? "Saving Credentials..." : "Save Profile Details"}</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default AdminProfilePage;
