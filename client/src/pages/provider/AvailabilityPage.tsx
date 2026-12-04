import React, { useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import {
    Clock,
    Power,
    Flame,
    Calendar,
    Save,
} from "lucide-react";
import {
    updateProviderAvailability,
    type ProviderProfileData,
} from "../../features/provider/providerApi";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData>>;
    showToast: (msg: string) => void;
}

const DAYS_OF_WEEK = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

export const AvailabilityPage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();

    const pp = profile.providerProfile;
    const [isAvailable, setIsAvailable] = useState(pp.isAvailable);
    const [workingStart, setWorkingStart] = useState(pp.workingStart || "08:00");
    const [workingEnd, setWorkingEnd] = useState(pp.workingEnd || "20:30");
    const [serviceDays, setServiceDays] = useState<string[]>(
        pp.serviceDays || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    );
    const [emergencyJobs, setEmergencyJobs] = useState(pp.emergencyJobsEnabled !== false);
    const [temporaryOffDate, setTemporaryOffDate] = useState(pp.temporaryOffDate || "");
    const [saving, setSaving] = useState(false);

    const toggleDay = (day: string) => {
        if (serviceDays.includes(day)) {
            setServiceDays(serviceDays.filter((d) => d !== day));
        } else {
            setServiceDays([...serviceDays, day]);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updated = await updateProviderAvailability({
                isAvailable,
                availabilityStatus: isAvailable ? "available" : "unavailable",
                workingStart,
                workingEnd,
                serviceDays,
                emergencyJobsEnabled: emergencyJobs,
                temporaryOffDate: temporaryOffDate || null,
            });
            setProfile(updated);
            showToast("Availability and working hours schedule successfully updated!");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSave} className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        My Working Availability & Shift Schedule
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Configure real-time dispatch eligibility, emergency night call acceptance, and operational hours
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Master Availability Switch Hero Card */}
            <div
                className={`p-6 rounded-2xl border transition-all ${
                    isAvailable
                        ? "bg-emerald-500/10 dark:bg-emerald-950/20 border-emerald-500/30"
                        : "bg-[#F2EFE9] dark:bg-[#131B29] border-[#EAE6DC] dark:border-[#1E293B]"
                }`}
            >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${
                                    isAvailable ? "bg-emerald-500" : "bg-[#7A857F]"
                                }`}
                            />
                            <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Master Real-Time Dispatch Status
                            </h3>
                        </div>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] max-w-xl">
                            {isAvailable
                                ? "You are currently ONLINE. The NEXORA geo-routing engine in Dinhata will match you with incoming instant customer requests."
                                : "You are currently OFFLINE. Customers cannot place instant bookings with you until you switch back online."}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsAvailable(!isAvailable)}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs ${
                            isAvailable
                                ? "bg-[#0F9D58] hover:bg-[#0B874B] text-white"
                                : "bg-[#1C1B18] hover:bg-[#2E2C27] text-white"
                        }`}
                    >
                        <Power className="w-4 h-4" />
                        <span>{isAvailable ? "SWITCH TO OFFLINE" : "GO ONLINE FOR JOBS"}</span>
                    </button>
                </div>
            </div>

            {/* Daily Working Shift Hours */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                        <Clock className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Standard Daily Working Hours
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Shift Start Time
                        </label>
                        <input
                            type="time"
                            value={workingStart}
                            onChange={(e) => setWorkingStart(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                        <p className="text-[10px] text-[#6B675E] dark:text-[#94A3B8] mt-1">Recommended: 08:00 AM</p>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Shift End Time
                        </label>
                        <input
                            type="time"
                            value={workingEnd}
                            onChange={(e) => setWorkingEnd(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                        <p className="text-[10px] text-[#6B675E] dark:text-[#94A3B8] mt-1">Recommended: 08:00 PM</p>
                    </div>
                </div>
            </div>

            {/* Weekly Working Days Selection */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <Calendar className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Active Service Days (Weekly)
                        </h3>
                    </div>
                    <span className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Active: <strong>{serviceDays.length} days/week</strong>
                    </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                    {DAYS_OF_WEEK.map((day) => {
                        const isSelected = serviceDays.includes(day);
                        return (
                            <button
                                key={day}
                                type="button"
                                onClick={() => toggleDay(day)}
                                className={`py-3 px-2 rounded-xl text-xs font-bold border transition-all text-center ${
                                    isSelected
                                        ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] border-[#B89A56] shadow-xs"
                                        : "bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50"
                                }`}
                            >
                                <span className="block">{day.slice(0, 3)}</span>
                                <span className="text-[10px] font-normal block mt-0.5">
                                    {isSelected ? "Active" : "Off"}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Emergency Midnight Calls & Vacation Mode */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Emergency Toggle */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                                <Flame className="w-4 h-4" />
                            </div>
                            <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Emergency Dispatch Mode
                            </h4>
                        </div>
                        <input
                            type="checkbox"
                            checked={emergencyJobs}
                            onChange={(e) => setEmergencyJobs(e.target.checked)}
                            className="w-5 h-5 rounded accent-[#E06236] text-[#9E7F46] focus:ring-[#E06236] cursor-pointer"
                        />
                    </div>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Receive urgent late-night breakdowns (e.g. meter sparking, burst water main). Emergency jobs
                        carry an automatic <strong>1.5x rate multiplier</strong> credited to your earnings.
                    </p>
                </div>

                {/* Holiday / Vacation Mode */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                            <Calendar className="w-4 h-4" />
                        </div>
                        <h4 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                            Temporary Vacation / Holiday Mode
                        </h4>
                    </div>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Going out of town? Set a date to automatically pause jobs without affecting your platform CSAT rating.
                    </p>
                    <input
                        type="date"
                        value={temporaryOffDate}
                        onChange={(e) => setTemporaryOffDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                    />
                </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-2">
                <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving Schedule…" : "Save Availability Settings"}</span>
                </button>
            </div>
        </form>
    );
};
