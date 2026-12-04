import React, { useEffect, useState, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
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
                <Loader2 className="w-8 h-8 text-[#B69348] animate-spin" />
                <span className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                    Loading verified administrative credentials…
                </span>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Admin Profile &amp; Governance
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Manage your verified identity, administrative contact points, and operational jurisdiction
                    </p>
                </div>

                <button
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors disabled:opacity-60"
                >
                    {isSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <Save className="w-4 h-4" />
                    )}
                    <span>{isSaving ? "Saving..." : "Save Profile"}</span>
                </button>
            </AdminHeaderBanner>

            {/* Error or Success Banner */}
            {errorMessage && (
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMessage}</span>
                </div>
            )}

            {successMessage && (
                <div className="p-4 rounded-2xl bg-[#E6F4EC] dark:bg-[#16A34A]/20 border border-[#CBEAD7] dark:border-[#16A34A]/30 text-xs text-[#16A34A] dark:text-[#4ADE80] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMessage}</span>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column: ID Card & Security Overview */}
                <div className="space-y-6">
                    <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs text-center flex flex-col items-center">
                        {/* Profile Picture with Upload Overlay */}
                        <div className="relative group mb-4">
                            {avatarUrl ? (
                                <img
                                    src={avatarUrl}
                                    alt={profile?.fullName || "Admin"}
                                    className="w-24 h-24 rounded-full object-cover border-2 border-[#C6A56B] shadow-md"
                                />
                            ) : (
                                <div className="w-24 h-24 rounded-full bg-[#1C1B18] dark:bg-[#D4AF37] text-white dark:text-[#0B111A] flex items-center justify-center font-bold text-2xl border-2 border-[#C6A56B] shadow-md">
                                    {getInitials(profile?.fullName || "Admin")}
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={isUploadingPhoto}
                                className="absolute bottom-0 right-0 p-2 rounded-full bg-[#C6A56B] text-[#1C1B18] shadow-md hover:bg-[#E0C797] transition-all cursor-pointer"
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

                        <h2 className="font-bold tracking-tight text-lg text-[#1C1B18] dark:text-[#F8FAFC]">
                            {profile?.fullName || "Super Admin"}
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                            {profile?.email}
                        </p>

                        <div className="flex items-center gap-2 mt-3">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]">
                                <ShieldCheck className="w-3 h-3" />
                                <span>{profile?.role === "admin" ? "Master Admin" : profile?.role}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]"></span>
                                <span className="capitalize">{profile?.status || "Active"}</span>
                            </span>
                        </div>

                        {/* Security Metadata Box */}
                        <div className="w-full mt-6 pt-5 border-t border-[#EAE6DC] dark:border-[#1E293B] text-left space-y-2.5 text-xs">
                            <div className="flex items-center justify-between text-[#6B675E] dark:text-[#94A3B8]">
                                <span className="flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-[#8C877E] dark:text-[#94A3B8]" />
                                    <span>Last Active</span>
                                </span>
                                <span className="font-mono font-medium tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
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

                            <div className="flex items-center justify-between text-[#6B675E] dark:text-[#94A3B8]">
                                <span className="flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-[#8C877E] dark:text-[#94A3B8]" />
                                    <span>Member Since</span>
                                </span>
                                <span className="font-mono font-medium tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {profile?.createdAt
                                        ? new Date(profile.createdAt).toLocaleDateString("en-IN", {
                                              day: "2-digit",
                                              month: "short",
                                              year: "numeric",
                                          })
                                        : "Nov 2026"}
                                </span>
                            </div>

                            <div className="flex items-center justify-between text-[#6B675E] dark:text-[#94A3B8]">
                                <span className="flex items-center gap-1.5">
                                    <Shield className="w-3.5 h-3.5 text-[#8C877E] dark:text-[#94A3B8]" />
                                    <span>Two-Factor Auth</span>
                                </span>
                                <span className="font-semibold text-[#16A34A] dark:text-[#4ADE80]">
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
                        <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                            <div className="flex items-center gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                                <User className="w-5 h-5 text-[#B69348]" />
                                <div>
                                    <h3 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Administrative Credentials
                                    </h3>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        Verified account identity for marketplace governance
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                <div>
                                    <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Full Name
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            value={fullName}
                                            onChange={(e) => setFullName(e.target.value)}
                                            placeholder="Sanjib Sen"
                                            className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                            required
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Administrative Email
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="email"
                                            value={profile?.email || ""}
                                            disabled
                                            className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#F2EFE9] dark:bg-[#0B111A]/70 text-[#8C877E] dark:text-[#94A3B8] cursor-not-allowed font-mono"
                                        />
                                        <CheckCircle2 className="w-4 h-4 text-[#16A34A] absolute right-3 top-1/2 -translate-y-1/2" />
                                    </div>
                                    <span className="text-[11px] text-[#8C877E] dark:text-[#94A3B8] mt-1 block">
                                        Secured via email-dispatched MFA challenge codes
                                    </span>
                                </div>

                                <div>
                                    <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Mobile Phone Number
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="tel"
                                            value={mobile}
                                            onChange={(e) => setMobile(e.target.value)}
                                            placeholder="+91 98765 43210"
                                            className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                                        />
                                        <Phone className="w-3.5 h-3.5 text-[#8C877E] dark:text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2" />
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Designated Staff Role
                                    </label>
                                    <input
                                        type="text"
                                        value="Super Administrator (Full System Scope)"
                                        disabled
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#F2EFE9] dark:bg-[#0B111A]/70 text-[#8C877E] dark:text-[#94A3B8] cursor-not-allowed font-medium"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section: Operational Jurisdiction & Headquarters */}
                        <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                            <div className="flex items-center gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                                <MapPin className="w-5 h-5 text-[#B69348]" />
                                <div>
                                    <h3 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                        Operational Office &amp; Jurisdiction
                                    </h3>
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        Location headquarters for regional marketplace dispatches
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4 text-xs">
                                <div>
                                    <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Office / Dispatch Address
                                    </label>
                                    <input
                                        type="text"
                                        value={address}
                                        onChange={(e) => setAddress(e.target.value)}
                                        placeholder="District Administrative Complex, Sagar Dighi Road"
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                            City / Town
                                        </label>
                                        <input
                                            type="text"
                                            value={city}
                                            onChange={(e) => setCity(e.target.value)}
                                            placeholder="Cooch Behar"
                                            className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                            District
                                        </label>
                                        <input
                                            type="text"
                                            value={district}
                                            onChange={(e) => setDistrict(e.target.value)}
                                            placeholder="Cooch Behar"
                                            className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                            State
                                        </label>
                                        <input
                                            type="text"
                                            value={stateVal}
                                            onChange={(e) => setStateVal(e.target.value)}
                                            placeholder="West Bengal"
                                            className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                            PIN Code
                                        </label>
                                        <input
                                            type="text"
                                            value={pinCode}
                                            onChange={(e) => setPinCode(e.target.value)}
                                            placeholder="736101"
                                            className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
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
                                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors disabled:opacity-60"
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
