import React, { useState } from "react";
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
        <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    My Working Availability & Shift Schedule
                </h2>
                <p className="text-xs text-[#83918D]">
                    Configure real-time dispatch eligibility, emergency night call acceptance, and operational hours
                </p>
            </div>

            {/* Master Availability Switch Hero Card */}
            <div
                className={`p-6 rounded-2xl border transition-all ${
                    isAvailable
                        ? "bg-emerald-500/10 dark:bg-emerald-950/20 border-emerald-500/30"
                        : "bg-slate-200/60 dark:bg-slate-800/40 border-slate-300 dark:border-slate-700"
                }`}
            >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span
                                className={`w-3 h-3 rounded-full ${
                                    isAvailable ? "bg-emerald-500 animate-ping" : "bg-slate-500"
                                }`}
                            />
                            <h3 className="text-base font-black text-[#101F30] dark:text-[#F8F6F1]">
                                Master Real-Time Dispatch Status
                            </h3>
                        </div>
                        <p className="text-xs text-[#576561] dark:text-[#83918D] max-w-xl">
                            {isAvailable
                                ? "You are currently ONLINE. The NEXORA geo-routing engine in Dinhata will match you with incoming instant customer requests."
                                : "You are currently OFFLINE. Customers cannot place instant bookings with you until you switch back online."}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsAvailable(!isAvailable)}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-black transition-all shadow-md ${
                            isAvailable
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                : "bg-slate-700 hover:bg-slate-800 text-white"
                        }`}
                    >
                        <Power className="w-4 h-4" />
                        <span>{isAvailable ? "SWITCH TO OFFLINE" : "GO ONLINE FOR JOBS"}</span>
                    </button>
                </div>
            </div>

            {/* Daily Working Shift Hours */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-[#C6A56B]" />
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        Standard Daily Working Hours
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase tracking-wider">
                            Shift Start Time
                        </label>
                        <input
                            type="time"
                            value={workingStart}
                            onChange={(e) => setWorkingStart(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                        <p className="text-[10px] text-[#83918D] mt-1">Recommended: 08:00 AM</p>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#83918D] mb-1 uppercase tracking-wider">
                            Shift End Time
                        </label>
                        <input
                            type="time"
                            value={workingEnd}
                            onChange={(e) => setWorkingEnd(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                        <p className="text-[10px] text-[#83918D] mt-1">Recommended: 08:00 PM</p>
                    </div>
                </div>
            </div>

            {/* Weekly Working Days Selection */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-[#C6A56B]" />
                        <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Active Service Days (Weekly)
                        </h3>
                    </div>
                    <span className="text-xs text-[#83918D]">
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
                                        ? "bg-[#C6A56B] text-[#0A1420] border-[#C6A56B] shadow-sm"
                                        : "bg-[#F8F6F1] dark:bg-[#0A1420] text-[#576561] dark:text-[#83918D] border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/50"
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
                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Flame className="w-5 h-5 text-amber-500" />
                            <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Emergency Dispatch Mode
                            </h4>
                        </div>
                        <input
                            type="checkbox"
                            checked={emergencyJobs}
                            onChange={(e) => setEmergencyJobs(e.target.checked)}
                            className="w-5 h-5 rounded text-[#C6A56B] focus:ring-[#C6A56B] cursor-pointer"
                        />
                    </div>
                    <p className="text-xs text-[#576561] dark:text-[#83918D]">
                        Receive urgent late-night breakdowns (e.g. meter sparking, burst water main). Emergency jobs
                        carry an automatic <strong>1.5x rate multiplier</strong> credited to your earnings.
                    </p>
                </div>

                {/* Holiday / Vacation Mode */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-3">
                    <div className="flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-[#C6A56B]" />
                        <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            Temporary Vacation / Holiday Mode
                        </h4>
                    </div>
                    <p className="text-xs text-[#576561] dark:text-[#83918D]">
                        Going out of town? Set a date to automatically pause jobs without affecting your platform CSAT rating.
                    </p>
                    <input
                        type="date"
                        value={temporaryOffDate}
                        onChange={(e) => setTemporaryOffDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                    />
                </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-2">
                <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md"
                >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving Schedule…" : "Save Availability Settings"}</span>
                </button>
            </div>
        </form>
    );
};
