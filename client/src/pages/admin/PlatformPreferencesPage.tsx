import React, { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import {
    Save,
    Radar,
    BadgeIndianRupee,
    Ban,
    MapPin,
    BellRing,
    KeyRound,
    CheckCircle2,
    AlertCircle,
    Loader2,
    RefreshCw,
    ShieldAlert,
    Plus,
    Trash2,
    ToggleLeft,
    ToggleRight,
    Repeat,
} from "lucide-react";
import {
    getPlatformPreferences,
    updatePlatformPreferences,
    type PlatformPreferencesData,
    type DistrictLocationConfig,
} from "../../features/admin/adminManagementApi";

export const PlatformPreferencesPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [activeTab, setActiveTab] = useState<
        "matching" | "commission" | "cancellation" | "locations" | "notifications" | "passwordPolicy" | "ongoingEnquiries"
    >("matching");

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // Matching State
    const [primaryRadiusKm, setPrimaryRadiusKm] = useState(5);
    const [secondaryRadiusKm, setSecondaryRadiusKm] = useState(10);
    const [providerTimeoutSeconds, setProviderTimeoutSeconds] = useState(60);
    const [maxDispatchCandidates, setMaxDispatchCandidates] = useState(5);
    const [autoRetryDispatch, setAutoRetryDispatch] = useState(true);
    const [surgeMultiplier, setSurgeMultiplier] = useState(1.2);

    // Commission State
    const [standardCommissionPercent, setStandardCommissionPercent] = useState(10);
    const [emergencySurchargePercent, setEmergencySurchargePercent] = useState(15);
    const [minimumPlatformFee, setMinimumPlatformFee] = useState(50);
    const [settlementCycle, setSettlementCycle] = useState<"daily" | "weekly" | "biweekly" | "monthly">("weekly");
    const [instantPayoutFeePercent, setInstantPayoutFeePercent] = useState(1.5);

    // Cancellation State
    const [freeCancellationWindowMinutes, setFreeCancellationWindowMinutes] = useState(15);
    const [customerLateCancellationFee, setCustomerLateCancellationFee] = useState(100);
    const [providerNoShowPenaltyFee, setProviderNoShowPenaltyFee] = useState(200);
    const [autoCancelUnassignedMinutes, setAutoCancelUnassignedMinutes] = useState(30);

    // Locations State
    const [districts, setDistricts] = useState<DistrictLocationConfig[]>([]);
    const [newDistrictName, setNewDistrictName] = useState("");
    const [newDistrictRadius, setNewDistrictRadius] = useState(10);
    const [newDistrictPincodes, setNewDistrictPincodes] = useState("");

    // Notifications State
    const [otpExpiryMinutes, setOtpExpiryMinutes] = useState(5);
    const [maxOtpAttempts, setMaxOtpAttempts] = useState(5);
    const [resendCooldownSeconds, setResendCooldownSeconds] = useState(60);
    const [smsSenderId, setSmsSenderId] = useState("NXORWB");
    const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(true);
    const [smsAlertsEnabled, setSmsAlertsEnabled] = useState(true);
    const [operationalAlertsEnabled, setOperationalAlertsEnabled] = useState(true);

    // Password Policy State
    const [customerMinLength, setCustomerMinLength] = useState(8);
    const [providerMinLength, setProviderMinLength] = useState(8);
    const [maxPasswordLength, setMaxPasswordLength] = useState(72);
    const [tempPasswordLength, setTempPasswordLength] = useState(12);
    const [requireUppercase, setRequireUppercase] = useState(true);
    const [requireNumber, setRequireNumber] = useState(true);
    const [requireSpecialChar, setRequireSpecialChar] = useState(true);
    const [forceChangeOnFirstLogin, setForceChangeOnFirstLogin] = useState(true);

    // Ongoing service enquiry policies
    const [ongoingEnquiriesEnabled, setOngoingEnquiriesEnabled] = useState(true);
    const [ongoingDefaultExpiryDays, setOngoingDefaultExpiryDays] = useState(7);
    const [ongoingMaxExtensions, setOngoingMaxExtensions] = useState(3);

    const loadPreferences = async () => {
        setIsLoading(true);
        setErrorMessage(null);
        try {
            const data = await getPlatformPreferences();
            if (data) {
                // Matching
                setPrimaryRadiusKm(data.matching.primaryRadiusKm);
                setSecondaryRadiusKm(data.matching.secondaryRadiusKm);
                setProviderTimeoutSeconds(data.matching.providerTimeoutSeconds);
                setMaxDispatchCandidates(data.matching.maxDispatchCandidates);
                setAutoRetryDispatch(data.matching.autoRetryDispatch);
                setSurgeMultiplier(data.matching.surgeMultiplier);

                // Commission
                setStandardCommissionPercent(data.commission.standardCommissionPercent);
                setEmergencySurchargePercent(data.commission.emergencySurchargePercent);
                setMinimumPlatformFee(data.commission.minimumPlatformFee);
                setSettlementCycle(data.commission.settlementCycle);
                setInstantPayoutFeePercent(data.commission.instantPayoutFeePercent);

                // Cancellation
                setFreeCancellationWindowMinutes(data.cancellation.freeCancellationWindowMinutes);
                setCustomerLateCancellationFee(data.cancellation.customerLateCancellationFee);
                setProviderNoShowPenaltyFee(data.cancellation.providerNoShowPenaltyFee);
                setAutoCancelUnassignedMinutes(data.cancellation.autoCancelUnassignedMinutes);

                // Locations
                setDistricts(data.locations.supportedDistricts || []);

                // Notifications
                setOtpExpiryMinutes(data.notifications.otpExpiryMinutes);
                setMaxOtpAttempts(data.notifications.maxOtpAttempts);
                setResendCooldownSeconds(data.notifications.resendCooldownSeconds);
                setSmsSenderId(data.notifications.smsSenderId);
                setEmailAlertsEnabled(data.notifications.emailAlertsEnabled);
                setSmsAlertsEnabled(data.notifications.smsAlertsEnabled);
                setOperationalAlertsEnabled(data.notifications.operationalAlertsEnabled);

                // Password Policy
                if (data.passwordPolicy) {
                    setCustomerMinLength(data.passwordPolicy.customerMinLength);
                    setProviderMinLength(data.passwordPolicy.providerMinLength);
                    setMaxPasswordLength(data.passwordPolicy.maxLength);
                    setTempPasswordLength(data.passwordPolicy.tempPasswordLength);
                    setRequireUppercase(data.passwordPolicy.requireUppercase);
                    setRequireNumber(data.passwordPolicy.requireNumber);
                    setRequireSpecialChar(data.passwordPolicy.requireSpecialChar);
                    setForceChangeOnFirstLogin(data.passwordPolicy.forceChangeOnFirstLogin);
                }
                setOngoingEnquiriesEnabled(data.ongoingEnquiries?.enabled ?? true);
                setOngoingDefaultExpiryDays(data.ongoingEnquiries?.defaultExpiryDays ?? 7);
                setOngoingMaxExtensions(data.ongoingEnquiries?.maxExtensions ?? 3);
            }
        } catch (err: any) {
            setErrorMessage(err.message || "Failed to load platform preferences.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadPreferences();
    }, []);

    const handleSavePreferences = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setErrorMessage(null);
        setSuccessMessage(null);

        try {
            const payload: Partial<PlatformPreferencesData> = {
                matching: {
                    primaryRadiusKm,
                    secondaryRadiusKm,
                    providerTimeoutSeconds,
                    maxDispatchCandidates,
                    autoRetryDispatch,
                    surgeMultiplier,
                },
                commission: {
                    standardCommissionPercent,
                    emergencySurchargePercent,
                    minimumPlatformFee,
                    settlementCycle,
                    instantPayoutFeePercent,
                },
                cancellation: {
                    freeCancellationWindowMinutes,
                    customerLateCancellationFee,
                    providerNoShowPenaltyFee,
                    autoCancelUnassignedMinutes,
                },
                locations: {
                    supportedDistricts: districts,
                },
                notifications: {
                    otpExpiryMinutes,
                    maxOtpAttempts,
                    resendCooldownSeconds,
                    smsSenderId,
                    emailAlertsEnabled,
                    smsAlertsEnabled,
                    operationalAlertsEnabled,
                },
                passwordPolicy: {
                    customerMinLength,
                    providerMinLength,
                    maxLength: maxPasswordLength,
                    tempPasswordLength,
                    requireUppercase,
                    requireNumber,
                    requireSpecialChar,
                    forceChangeOnFirstLogin,
                },
                ongoingEnquiries: {
                    enabled: ongoingEnquiriesEnabled,
                    defaultExpiryDays: ongoingDefaultExpiryDays,
                    maxExtensions: ongoingMaxExtensions,
                },
            };

            await updatePlatformPreferences(payload);
            setSuccessMessage("Platform preferences updated successfully and logged in Admin Audit Ledger.");
            showToast("Platform preferences updated and active.", "success");
        } catch (err: any) {
            setErrorMessage(err.message || "Failed to save platform preferences.");
            showToast(err.message || "Failed to save platform preferences.", "error");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleDistrictActive = (id: string) => {
        setDistricts((prev) =>
            prev.map((d) => (d.id === id ? { ...d, active: !d.active } : d))
        );
    };

    const handleAddDistrict = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newDistrictName.trim()) return;

        const pincodesArray = newDistrictPincodes
            .split(",")
            .map((p) => p.trim())
            .filter((p) => /^\d{6}$/.test(p));

        const newDist: DistrictLocationConfig = {
            id: `loc-${Date.now().toString(36)}`,
            name: newDistrictName.trim(),
            state: "West Bengal",
            active: true,
            pincodes: pincodesArray.length > 0 ? pincodesArray : ["736101"],
            serviceRadiusKm: Number(newDistrictRadius) || 10,
        };

        setDistricts((prev) => [...prev, newDist]);
        setNewDistrictName("");
        setNewDistrictPincodes("");
        setNewDistrictRadius(10);
        showToast(`Added ${newDist.name} to operational locations. Remember to save changes.`, "info");
    };

    const handleDeleteDistrict = (id: string) => {
        setDistricts((prev) => prev.filter((d) => d.id !== id));
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
                <Loader2 className="w-8 h-8 text-[#B69348] animate-spin" />
                <span className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                    Loading platform preferences from database…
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
                        Platform Preferences &amp; Economics
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Central operational policies, matching algorithms, commission model, and regional boundaries
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={loadPreferences}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                        title="Reload from database"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reload</span>
                    </button>

                    <button
                        onClick={handleSavePreferences}
                        disabled={isSaving}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors disabled:opacity-60"
                    >
                        {isSaving ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Save className="w-4 h-4" />
                        )}
                        <span>{isSaving ? "Saving..." : "Save Preferences"}</span>
                    </button>
                </div>
            </AdminHeaderBanner>

            {/* Banners */}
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

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#EAE6DC] dark:border-[#1E293B]">
                <button
                    onClick={() => setActiveTab("matching")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                        activeTab === "matching"
                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-2xs"
                            : "text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                    }`}
                >
                    <Radar className="w-4 h-4" />
                    <span>Provider Matching</span>
                </button>

                <button
                    onClick={() => setActiveTab("commission")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                        activeTab === "commission"
                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-2xs"
                            : "text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                    }`}
                >
                    <BadgeIndianRupee className="w-4 h-4" />
                    <span>Commission &amp; Economics</span>
                </button>

                <button
                    onClick={() => setActiveTab("cancellation")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                        activeTab === "cancellation"
                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-2xs"
                            : "text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                    }`}
                >
                    <Ban className="w-4 h-4" />
                    <span>Cancellation Rules</span>
                </button>

                <button
                    onClick={() => setActiveTab("locations")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                        activeTab === "locations"
                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-2xs"
                            : "text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                    }`}
                >
                    <MapPin className="w-4 h-4" />
                    <span>Supported Locations ({districts.filter((d) => d.active).length})</span>
                </button>

                <button
                    onClick={() => setActiveTab("notifications")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                        activeTab === "notifications"
                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-2xs"
                            : "text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                    }`}
                >
                    <BellRing className="w-4 h-4" />
                    <span>OTP &amp; Notifications</span>
                </button>

                <button
                    onClick={() => setActiveTab("passwordPolicy")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                        activeTab === "passwordPolicy"
                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-2xs"
                            : "text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                    }`}
                >
                    <KeyRound className="w-4 h-4" />
                    <span>Password Policy</span>
                </button>

                <button
                    onClick={() => setActiveTab("ongoingEnquiries")}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                        activeTab === "ongoingEnquiries"
                            ? "bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30] shadow-xs"
                            : "text-[#576561] dark:text-[#B3C1BD] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43]"
                    }`}
                >
                    <Repeat className="w-4 h-4" />
                    <span>Ongoing Enquiries</span>
                </button>
            </div>

            {/* Tab Contents */}
            <form onSubmit={handleSavePreferences} className="space-y-6">
                {/* 1. Provider Matching */}
                {activeTab === "matching" && (
                    <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-6 animate-in fade-in duration-150">
                        <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Algorithmic Dispatch &amp; Matching Radar
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Radius thresholds and timeout timers for dispatching service requests to registered local providers
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-xs">
                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Primary Search Radius (km)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={1}
                                        max={50}
                                        value={primaryRadiusKm}
                                        onChange={(e) => setPrimaryRadiusKm(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        KM
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Immediate vicinity dispatched during Phase 1 matching
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Secondary Expansion Radius (km)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={2}
                                        max={100}
                                        value={secondaryRadiusKm}
                                        onChange={(e) => setSecondaryRadiusKm(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        KM
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Secondary boundary if no provider accepts in primary radius
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Provider Acceptance Timeout (seconds)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={15}
                                        max={300}
                                        value={providerTimeoutSeconds}
                                        onChange={(e) => setProviderTimeoutSeconds(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        SEC
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Timer before booking offer cascades to the next nearby provider
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Max Concurrent Dispatch Candidates
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={maxDispatchCandidates}
                                    onChange={(e) => setMaxDispatchCandidates(Number(e.target.value))}
                                    className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                />
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Number of eligible providers queued simultaneously
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Surge Pricing Multiplier
                                </label>
                                <input
                                    type="number"
                                    step="0.05"
                                    min={1.0}
                                    max={3.0}
                                    value={surgeMultiplier}
                                    onChange={(e) => setSurgeMultiplier(Number(e.target.value))}
                                    className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                />
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Applied during peak emergency hours or adverse weather
                                </span>
                            </div>

                            <div className="flex flex-col justify-center">
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-2">
                                    Auto-Retry Cascading Dispatch
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setAutoRetryDispatch((p) => !p)}
                                    className="flex items-center gap-2 text-left"
                                >
                                    {autoRetryDispatch ? (
                                        <ToggleRight className="w-8 h-8 text-[#B69348]" />
                                    ) : (
                                        <ToggleLeft className="w-8 h-8 text-[#8C877E] dark:text-[#94A3B8]" />
                                    )}
                                    <span className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {autoRetryDispatch ? "Enabled (Auto-reroute)" : "Disabled (Manual match)"}
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. Commission & Economics */}
                {activeTab === "commission" && (
                    <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-6 animate-in fade-in duration-150">
                        <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Marketplace Economics &amp; Commission Model
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Standard fees retained by NEXORA from gross booking amounts and disbursement intervals
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-xs">
                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Standard Platform Commission (%)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={0}
                                        max={40}
                                        value={standardCommissionPercent}
                                        onChange={(e) => setStandardCommissionPercent(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        %
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Directly affects provider earnings calculation across all bookings
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Emergency Service Surcharge (%)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={0}
                                        max={50}
                                        value={emergencySurchargePercent}
                                        onChange={(e) => setEmergencySurchargePercent(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        %
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Added for under-30-minute urgent emergency manpower requests
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Minimum Platform Retainer Fee (₹)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={0}
                                        max={500}
                                        value={minimumPlatformFee}
                                        onChange={(e) => setMinimumPlatformFee(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        ₹
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Floor fee retained on micro-jobs and minor diagnostics
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Automated Settlement Interval
                                </label>
                                <select
                                    value={settlementCycle}
                                    onChange={(e) => setSettlementCycle(e.target.value as any)}
                                    className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-medium"
                                >
                                    <option value="daily">Daily Bank IMPS Batch</option>
                                    <option value="weekly">Weekly (Every Tuesday &amp; Friday)</option>
                                    <option value="biweekly">Bi-weekly (1st &amp; 16th)</option>
                                    <option value="monthly">Monthly Consolidate</option>
                                </select>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Schedule for automated payouts to verified provider accounts
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Instant Payout Fee (%)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        max={10}
                                        value={instantPayoutFeePercent}
                                        onChange={(e) => setInstantPayoutFeePercent(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        %
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Deducted when a service provider requests on-demand immediate payout
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. Cancellation Rules */}
                {activeTab === "cancellation" && (
                    <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-6 animate-in fade-in duration-150">
                        <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Cancellation Windows &amp; Penalties
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Transparent rules governing booking cancellations, grace windows, and compensation deductions
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Customer Free Cancellation Window (minutes)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={0}
                                        max={120}
                                        value={freeCancellationWindowMinutes}
                                        onChange={(e) => setFreeCancellationWindowMinutes(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        MIN
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Grace period after booking confirmation where 100% refund is issued
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Customer Late Cancellation Fee (₹)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={0}
                                        max={1000}
                                        value={customerLateCancellationFee}
                                        onChange={(e) => setCustomerLateCancellationFee(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        ₹
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Compensated to assigned professional if customer cancels while provider is en route
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Provider No-Show Penalty Fee (₹)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={0}
                                        max={2000}
                                        value={providerNoShowPenaltyFee}
                                        onChange={(e) => setProviderNoShowPenaltyFee(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        ₹
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Deducted from provider's next settlement if they accept but fail to arrive
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Auto-Cancel If Unassigned (minutes)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={5}
                                        max={180}
                                        value={autoCancelUnassignedMinutes}
                                        onChange={(e) => setAutoCancelUnassignedMinutes(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        MIN
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Triggers automatic full customer refund if no nearby professional accepts
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                {/* 4. Supported Locations */}
                {activeTab === "locations" && (
                    <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-6 animate-in fade-in duration-150">
                        <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                                <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                    Operational Territories &amp; Postal Codes
                                </h2>
                                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                    Active regional districts, PIN code coverages, and dispatch boundaries
                                </p>
                            </div>
                            <span className="text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]">
                                {districts.filter((d) => d.active).length} Active Jurisdictions
                            </span>
                        </div>

                        {/* Districts List */}
                        <div className="space-y-3">
                            {districts.map((d) => (
                                <div
                                    key={d.id}
                                    className={`p-4 rounded-xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs ${
                                        d.active
                                            ? "border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A]"
                                            : "border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/30 opacity-60"
                                    }`}
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold tracking-tight text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {d.name}
                                            </span>
                                            <span className="text-[10px] text-[#8C877E] dark:text-[#94A3B8] uppercase tracking-wide">
                                                {d.state}
                                            </span>
                                            {d.active ? (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]">
                                                    LIVE
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F2EFE9] dark:bg-[#192336] text-[#8C877E] dark:text-[#94A3B8]">
                                                    OFFLINE
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                            <span className="font-semibold">Serviced PINs:</span>
                                            {d.pincodes.map((pin) => (
                                                <span
                                                    key={pin}
                                                    className="px-2 py-0.5 rounded-md bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] font-mono tabular-nums text-[10px]"
                                                >
                                                    {pin}
                                                </span>
                                            ))}
                                            <span className="ml-2 font-mono tabular-nums text-[#8C877E] dark:text-[#94A3B8]">
                                                (Max Range: {d.serviceRadiusKm} km)
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3 self-end md:self-center">
                                        <button
                                            type="button"
                                            onClick={() => toggleDistrictActive(d.id)}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                                        >
                                            {d.active ? (
                                                <>
                                                    <span className="w-2 h-2 rounded-full bg-[#16A34A]"></span>
                                                    <span>Active</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="w-2 h-2 rounded-full bg-gray-400"></span>
                                                    <span>Paused</span>
                                                </>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleDeleteDistrict(d.id)}
                                            className="p-1.5 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                            title="Remove territory"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Add Location Sub-Form */}
                        <div className="pt-4 border-t border-[#EAE6DC] dark:border-[#1E293B]">
                            <h3 className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC] mb-3">
                                Expand to New Sub-District / Operational Zone
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                <input
                                    type="text"
                                    value={newDistrictName}
                                    onChange={(e) => setNewDistrictName(e.target.value)}
                                    placeholder="Zone / Sub-district Name (e.g. Sitalkuchi)"
                                    className="px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                />
                                <input
                                    type="text"
                                    value={newDistrictPincodes}
                                    onChange={(e) => setNewDistrictPincodes(e.target.value)}
                                    placeholder="Comma PIN codes (e.g. 736158, 736159)"
                                    className="px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                                />
                                <div className="flex gap-2">
                                    <input
                                        type="number"
                                        min={1}
                                        max={50}
                                        value={newDistrictRadius}
                                        onChange={(e) => setNewDistrictRadius(Number(e.target.value))}
                                        placeholder="Radius (KM)"
                                        className="w-24 px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddDistrict}
                                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] font-semibold text-xs transition-colors"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add Territory</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 5. OTP & Notifications */}
                {activeTab === "notifications" && (
                    <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-6 animate-in fade-in duration-150">
                        <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Security Verification &amp; Broadcast Gateways
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                One-Time Password lifecycle controls, rate limiting locks, and operational SMS/Email dispatching
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-xs">
                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    OTP Validity Lifetime (minutes)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={1}
                                        max={30}
                                        value={otpExpiryMinutes}
                                        onChange={(e) => setOtpExpiryMinutes(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        MIN
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Time before customer or admin MFA OTP code expires
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Max Verification Attempts
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={10}
                                    value={maxOtpAttempts}
                                    onChange={(e) => setMaxOtpAttempts(Number(e.target.value))}
                                    className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                />
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Failed entries before the challenge is permanently invalidated
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Resend Cooldown (seconds)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={15}
                                        max={300}
                                        value={resendCooldownSeconds}
                                        onChange={(e) => setResendCooldownSeconds(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        SEC
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Throttle period before user can click "Resend Code"
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    SMS DLT Header / Sender ID
                                </label>
                                <input
                                    type="text"
                                    maxLength={10}
                                    value={smsSenderId}
                                    onChange={(e) => setSmsSenderId(e.target.value.toUpperCase())}
                                    className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold"
                                />
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Registered Telecom DLT Entity Header (e.g. NXORWB)
                                </span>
                            </div>

                            <div className="flex flex-col justify-center">
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Email Verification Dispatch
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setEmailAlertsEnabled((p) => !p)}
                                    className="flex items-center gap-2 text-left mt-1"
                                >
                                    {emailAlertsEnabled ? (
                                        <ToggleRight className="w-8 h-8 text-[#B69348]" />
                                    ) : (
                                        <ToggleLeft className="w-8 h-8 text-[#8C877E] dark:text-[#94A3B8]" />
                                    )}
                                    <span className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {emailAlertsEnabled ? "Enabled (SMTP Active)" : "Disabled"}
                                    </span>
                                </button>
                            </div>

                            <div className="flex flex-col justify-center">
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Operational Admin Alerts
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setOperationalAlertsEnabled((p) => !p)}
                                    className="flex items-center gap-2 text-left mt-1"
                                >
                                    {operationalAlertsEnabled ? (
                                        <ToggleRight className="w-8 h-8 text-[#B69348]" />
                                    ) : (
                                        <ToggleLeft className="w-8 h-8 text-[#8C877E] dark:text-[#94A3B8]" />
                                    )}
                                    <span className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {operationalAlertsEnabled ? "Active (High priority alerts)" : "Muted"}
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* 6. Password Policy */}
                {activeTab === "passwordPolicy" && (
                    <div className="p-6 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-6 animate-in fade-in duration-150">
                        <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Password Policy &amp; Credential Security
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Configure minimum and maximum password lengths, complexity rules, and temporary credential policies for Customers and Service Providers
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-xs">
                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Customer Min Password Length
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={6}
                                        max={32}
                                        value={customerMinLength}
                                        onChange={(e) => setCustomerMinLength(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        CHARS
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Minimum characters required for Customer account passwords (6–32)
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Provider Min Password Length
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={6}
                                        max={32}
                                        value={providerMinLength}
                                        onChange={(e) => setProviderMinLength(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        CHARS
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Minimum characters required for Service Provider account passwords (6–32)
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Maximum Password Length
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={16}
                                        max={128}
                                        value={maxPasswordLength}
                                        onChange={(e) => setMaxPasswordLength(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        CHARS
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Upper length cap across all Customer and Provider passwords (16–128)
                                </span>
                            </div>

                            <div>
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Auto-Generated Temp Password Length
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min={8}
                                        max={32}
                                        value={tempPasswordLength}
                                        onChange={(e) => setTempPasswordLength(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                        CHARS
                                    </span>
                                </div>
                                <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                    Length of temporary credentials issued on Admin approval
                                </span>
                            </div>

                            <div className="flex flex-col justify-center">
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Require Uppercase Letter (A–Z)
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setRequireUppercase((p) => !p)}
                                    className="flex items-center gap-2 text-left mt-1"
                                >
                                    {requireUppercase ? (
                                        <ToggleRight className="w-8 h-8 text-[#B69348]" />
                                    ) : (
                                        <ToggleLeft className="w-8 h-8 text-[#8C877E] dark:text-[#94A3B8]" />
                                    )}
                                    <span className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {requireUppercase ? "Enforced" : "Optional"}
                                    </span>
                                </button>
                            </div>

                            <div className="flex flex-col justify-center">
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Require Numeric Digit (0–9)
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setRequireNumber((p) => !p)}
                                    className="flex items-center gap-2 text-left mt-1"
                                >
                                    {requireNumber ? (
                                        <ToggleRight className="w-8 h-8 text-[#B69348]" />
                                    ) : (
                                        <ToggleLeft className="w-8 h-8 text-[#8C877E] dark:text-[#94A3B8]" />
                                    )}
                                    <span className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {requireNumber ? "Enforced" : "Optional"}
                                    </span>
                                </button>
                            </div>

                            <div className="flex flex-col justify-center">
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Require Special Character
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setRequireSpecialChar((p) => !p)}
                                    className="flex items-center gap-2 text-left mt-1"
                                >
                                    {requireSpecialChar ? (
                                        <ToggleRight className="w-8 h-8 text-[#B69348]" />
                                    ) : (
                                        <ToggleLeft className="w-8 h-8 text-[#8C877E] dark:text-[#94A3B8]" />
                                    )}
                                    <span className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {requireSpecialChar ? "Enforced (!@#$...)" : "Optional"}
                                    </span>
                                </button>
                            </div>

                            <div className="flex flex-col justify-center">
                                <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                    Force Password Change on First Login
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setForceChangeOnFirstLogin((p) => !p)}
                                    className="flex items-center gap-2 text-left mt-1"
                                >
                                    {forceChangeOnFirstLogin ? (
                                        <ToggleRight className="w-8 h-8 text-[#B69348]" />
                                    ) : (
                                        <ToggleLeft className="w-8 h-8 text-[#8C877E] dark:text-[#94A3B8]" />
                                    )}
                                    <span className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {forceChangeOnFirstLogin ? "Mandatory on 1st Login" : "Disabled"}
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Ongoing Enquiry Policy */}
                {activeTab === "ongoingEnquiries" && (
                    <div className="p-6 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-6 animate-in fade-in duration-150">
                        <div className="border-b border-[#E9E5DD] dark:border-[#1E344F] pb-4">
                            <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                                Ongoing Service Enquiry Policy
                            </h2>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                Control new enquiry intake, default expiry, and the maximum deadline extensions. Existing enquiry deadlines are not changed by these settings.
                            </p>
                        </div>
                        <div className="grid gap-6 md:grid-cols-3">
                            <div className="flex flex-col justify-center">
                                <label className="block font-semibold text-xs text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                    Allow new ongoing enquiries
                                </label>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={ongoingEnquiriesEnabled}
                                    aria-label="Allow new ongoing enquiries"
                                    onClick={() => setOngoingEnquiriesEnabled((value) => !value)}
                                    className="flex items-center gap-2 text-left mt-1"
                                >
                                    {ongoingEnquiriesEnabled ? <ToggleRight className="w-8 h-8 text-[#C6A56B]" /> : <ToggleLeft className="w-8 h-8 text-[#83918D]" />}
                                    <span className="font-semibold text-xs text-[#101F30] dark:text-[#F8F6F1]">
                                        {ongoingEnquiriesEnabled ? "Enabled" : "Disabled"}
                                    </span>
                                </button>
                            </div>
                            <div>
                                <label htmlFor="ongoing-default-expiry" className="block font-semibold text-xs text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                    Default enquiry expiry (days)
                                </label>
                                <input id="ongoing-default-expiry" type="number" min={1} max={90} required value={ongoingDefaultExpiryDays} onChange={(e) => setOngoingDefaultExpiryDays(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold" />
                                <span className="mt-1 block text-[11px] text-[#576561] dark:text-[#B3C1BD]">New enquiries expire after 1–90 days (default: 7).</span>
                            </div>
                            <div>
                                <label htmlFor="ongoing-max-extensions" className="block font-semibold text-xs text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                    Maximum deadline extensions
                                </label>
                                <input id="ongoing-max-extensions" type="number" min={0} max={10} required value={ongoingMaxExtensions} onChange={(e) => setOngoingMaxExtensions(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold" />
                                <span className="mt-1 block text-[11px] text-[#576561] dark:text-[#B3C1BD]">Allowed range: 0–10 extensions per enquiry.</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Audit Safety Warning Notice */}
                <div className="p-4 rounded-2xl border border-[#EDE0C2] dark:border-[#D4AF37]/35 bg-[#FAF1DA]/70 dark:bg-[#131B29] text-xs text-[#1C1B18] dark:text-[#F8FAFC] flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-[#B69348] shrink-0 mt-0.5" />
                    <div>
                        <div className="font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                            Audit Trail Compliance Notice
                        </div>
                        <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-0.5 leading-relaxed">
                            Every modification saved here is cryptographically timestamped and committed to the
                            tamper-evident <strong>Admin Audit Log</strong> with your administrator credentials,
                            IP address, and exact delta parameters.
                        </p>
                    </div>
                </div>

                {/* Bottom Action Footer */}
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
                        <span>{isSaving ? "Saving System Policies..." : "Save Platform Preferences"}</span>
                    </button>
                </div>
            </form>
        </div>
    );
};

export default PlatformPreferencesPage;
