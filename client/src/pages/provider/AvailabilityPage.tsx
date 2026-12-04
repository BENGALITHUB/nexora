import React, { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
    AlertCircle,
    Calendar,
    Clock,
    Coffee,
    Copy,
    Flame,
    Plus,
    Power,
    Save,
    Trash2,
} from "lucide-react";
import {
    updateProviderAvailability,
    type ProviderProfileData,
    type TemporaryUnavailablePeriodItem,
    type WeekdayScheduleEntry,
} from "../../features/provider/providerApi";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData | null>>;
    showToast: (msg: string) => void;
}

const DAYS_OF_WEEK: WeekdayScheduleEntry["day"][] = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

function buildInitialWeekly(pp: ProviderProfileData["providerProfile"]): WeekdayScheduleEntry[] {
    if (Array.isArray(pp.weeklySchedule) && pp.weeklySchedule.length === 7) {
        return pp.weeklySchedule.map((d) => ({
            ...d,
            breaks: Array.isArray(d.breaks) ? d.breaks.map((b) => ({ ...b })) : [],
        }));
    }
    const activeSet = new Set(
        Array.isArray(pp.serviceDays) && pp.serviceDays.length > 0
            ? pp.serviceDays
            : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    );
    const defaultStart = pp.workingStart || "09:00";
    const defaultEnd = pp.workingEnd || "18:00";
    const defaultBreaks =
        pp.breakStart && pp.breakEnd
            ? [{ id: "brk-default", startTime: pp.breakStart, endTime: pp.breakEnd, label: "Break" }]
            : [];

    return DAYS_OF_WEEK.map((day) => ({
        day,
        enabled: activeSet.has(day),
        startTime: defaultStart,
        endTime: defaultEnd,
        breaks: defaultBreaks.map((b) => ({ ...b })),
    }));
}

function buildInitialExceptions(
    pp: ProviderProfileData["providerProfile"]
): TemporaryUnavailablePeriodItem[] {
    if (Array.isArray(pp.temporaryUnavailablePeriods)) {
        return pp.temporaryUnavailablePeriods.map((ex) => ({ ...ex }));
    }
    if (pp.temporaryOffDate) {
        return [
            {
                id: "legacy-vacation-off",
                date: pp.temporaryOffDate,
                fullDay: true,
                reason: "Temporary Vacation / Holiday Mode",
            },
        ];
    }
    return [];
}

function toMins(hhmm?: string | null): number | null {
    if (!hhmm) return null;
    const [h, m] = hhmm.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
}

export const AvailabilityPage: React.FC = () => {
    const { profile, setProfile, showToast } = useOutletContext<OutletContextType>();

    const pp = profile.providerProfile;
    const [isAvailable, setIsAvailable] = useState(pp.isAvailable);
    const [weeklySchedule, setWeeklySchedule] = useState<WeekdayScheduleEntry[]>(() =>
        buildInitialWeekly(pp)
    );
    const [exceptions, setExceptions] = useState<TemporaryUnavailablePeriodItem[]>(() =>
        buildInitialExceptions(pp)
    );
    const [emergencyJobs, setEmergencyJobs] = useState(Boolean(pp.emergencyJobsEnabled));

    // New exception form state
    const [newExDate, setNewExDate] = useState("");
    const [newExFullDay, setNewExFullDay] = useState(true);
    const [newExStart, setNewExStart] = useState("13:00");
    const [newExEnd, setNewExEnd] = useState("16:00");
    const [newExReason, setNewExReason] = useState("");

    const [saving, setSaving] = useState(false);
    const [isDirty, setIsDirty] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    useEffect(() => {
        if (isDirty) return;
        setIsAvailable(pp.isAvailable);
        setWeeklySchedule(buildInitialWeekly(pp));
        setExceptions(buildInitialExceptions(pp));
        setEmergencyJobs(Boolean(pp.emergencyJobsEnabled));
    }, [pp, isDirty]);

    const updateDay = (
        dayName: WeekdayScheduleEntry["day"],
        updater: (prev: WeekdayScheduleEntry) => WeekdayScheduleEntry
    ) => {
        setErrorMessage(null);
        setSuccessMessage(null);
        setIsDirty(true);
        setWeeklySchedule((prev) => prev.map((d) => (d.day === dayName ? updater(d) : d)));
    };

    const handleCopyFirstActiveToAll = () => {
        const source = weeklySchedule.find((d) => d.enabled) || weeklySchedule[0];
        setSuccessMessage(null);
        setIsDirty(true);
        setWeeklySchedule((prev) =>
            prev.map((d) =>
                d.enabled
                    ? {
                          ...d,
                          startTime: source.startTime,
                          endTime: source.endTime,
                          breaks: source.breaks.map((b, i) => ({
                              ...b,
                              id: `brk-${d.day.toLowerCase()}-${i + 1}`,
                          })),
                      }
                    : d
            )
        );
        showToast(`Copied ${source.day}'s hours and breaks to all active weekdays.`);
    };

    const handleAddBreak = (dayName: WeekdayScheduleEntry["day"]) => {
        updateDay(dayName, (d) => ({
            ...d,
            breaks: [
                ...d.breaks,
                {
                    id: `brk-${dayName.toLowerCase()}-${Date.now()}`,
                    startTime: "13:00",
                    endTime: "14:00",
                    label: "Lunch Break",
                },
            ],
        }));
    };

    const handleAddException = () => {
        setErrorMessage(null);
        if (!newExDate) {
            setErrorMessage("Please select a date for the temporary unavailable period.");
            return;
        }
        if (!newExFullDay) {
            const s = toMins(newExStart);
            const e = toMins(newExEnd);
            if (s === null || e === null || e <= s) {
                setErrorMessage("Unavailable period end time must be later than start time.");
                return;
            }
        }
        setExceptions((prev) => [
            ...prev,
            {
                id: `exc-${newExDate}-${Date.now()}`,
                date: newExDate,
                fullDay: newExFullDay,
                startTime: newExFullDay ? null : newExStart,
                endTime: newExFullDay ? null : newExEnd,
                reason: newExReason.trim() || "Temporary Unavailable",
            },
        ]);
        setSuccessMessage(null);
        setIsDirty(true);
        setNewExDate("");
        setNewExReason("");
    };

    const validateClientSide = (): string | null => {
        for (const d of weeklySchedule) {
            if (!d.enabled) continue;
            const ws = toMins(d.startTime);
            const we = toMins(d.endTime);
            if (ws === null || we === null || we <= ws) {
                return `End time must be later than start time for ${d.day}.`;
            }
            const sorted = [...d.breaks].sort(
                (a, b) => (toMins(a.startTime) ?? 0) - (toMins(b.startTime) ?? 0)
            );
            for (let i = 0; i < sorted.length; i++) {
                const brk = sorted[i];
                const bs = toMins(brk.startTime);
                const be = toMins(brk.endTime);
                if (bs === null || be === null || be <= bs) {
                    return `Break end time must be later than start time on ${d.day}.`;
                }
                if (bs < ws || be > we) {
                    return `Break ${brk.startTime}–${brk.endTime} on ${d.day} must fall within working hours (${d.startTime}–${d.endTime}).`;
                }
                if (i > 0 && bs < (toMins(sorted[i - 1].endTime) ?? 0)) {
                    return `Break intervals on ${d.day} cannot overlap.`;
                }
            }
        }
        return null;
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMessage(null);
        setSuccessMessage(null);

        const clientErr = validateClientSide();
        if (clientErr) {
            setErrorMessage(clientErr);
            showToast(clientErr);
            return;
        }

        const firstEnabled = weeklySchedule.find((d) => d.enabled) || weeklySchedule[0];
        setSaving(true);
        try {
            const updated = await updateProviderAvailability({
                isAvailable,
                availabilityStatus: isAvailable ? "available" : "unavailable",
                workingStart: firstEnabled.startTime,
                workingEnd: firstEnabled.endTime,
                serviceDays: weeklySchedule.filter((d) => d.enabled).map((d) => d.day),
                weeklySchedule,
                temporaryUnavailablePeriods: exceptions,
                emergencyJobsEnabled: emergencyJobs,
            });
            setProfile(updated);
            setIsDirty(false);
            setSuccessMessage("Weekly schedule, breaks, and availability settings saved.");
            showToast("Availability and weekly working hours saved!");
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : "Failed to save availability settings.";
            setErrorMessage(msg);
            showToast(msg);
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSave} className="space-y-6 w-full">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        My Working Availability &amp; Weekly Hours
                    </h2>
                    <p className="text-xs sm:text-sm text-[#83918D] mt-0.5">
                        Configure per-weekday hours, break intervals, regular days off, and temporary
                        unavailable periods.
                    </p>
                </div>
                <Link
                    to="/provider/schedule"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#C6A56B]/50 bg-[#C6A56B]/10 text-[#9E7F46] dark:text-[#C6A56B] text-xs font-bold hover:bg-[#C6A56B]/20 transition self-start sm:self-auto"
                >
                    <Calendar className="w-4 h-4" />
                    <span>View in My Schedule</span>
                </Link>
            </div>

            {errorMessage && (
                <div
                    role="alert"
                    className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-start gap-2.5"
                >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                </div>
            )}

            {successMessage && (
                <div
                    role="status"
                    className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                    {successMessage}
                </div>
            )}

            {/* Master Availability Switch */}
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
                        <p className="text-xs text-[#576561] dark:text-[#83918D] max-w-2xl">
                            {isAvailable
                                ? `You are currently ONLINE. The NEXORA geo-routing engine ${
                                      profile.location?.city ? `in ${profile.location.city} ` : ""
                                  }matches you only during your active working hours and open slots.`
                                : "You are currently OFFLINE. New customer requests are paused until you switch back online."}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setSuccessMessage(null);
                            setIsDirty(true);
                            setIsAvailable(!isAvailable);
                        }}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-black transition-all shadow-md shrink-0 ${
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

            {/* Per-Weekday Working Hours, Regular Days Off & Breaks */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                    <div className="flex items-center gap-2">
                        <Clock className="w-5 h-5 text-[#C6A56B]" />
                        <div>
                            <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Weekday Working Hours &amp; Break Intervals
                            </h3>
                            <p className="text-[11px] text-[#83918D]">
                                Set custom start/end hours, breaks, or mark regular days off per
                                weekday.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        {isDirty && (
                            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold">
                                Unsaved changes
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={handleCopyFirstActiveToAll}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B]"
                        >
                            <Copy className="w-3.5 h-3.5 text-[#C6A56B]" />
                            <span>Copy Hours to All Active Days</span>
                        </button>
                    </div>
                </div>

                <div className="space-y-3">
                    {weeklySchedule.map((dayEntry) => (
                        <div
                            key={dayEntry.day}
                            className={`p-4 rounded-xl border transition-all space-y-3 ${
                                dayEntry.enabled
                                    ? "bg-[#F8F6F1]/70 dark:bg-[#0A1420]/60 border-[#E9E5DD] dark:border-[#1E344F]"
                                    : "bg-slate-100/70 dark:bg-slate-900/40 border-dashed border-slate-300 dark:border-slate-700 opacity-80"
                            }`}
                        >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-[160px]">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            updateDay(dayEntry.day, (d) => ({
                                                ...d,
                                                enabled: !d.enabled,
                                            }))
                                        }
                                        className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                                            dayEntry.enabled
                                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                                                : "bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                                        }`}
                                    >
                                        {dayEntry.enabled ? "Working" : "Day Off"}
                                    </button>
                                    <span className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {dayEntry.day}
                                    </span>
                                </div>

                                {dayEntry.enabled ? (
                                    <div className="flex flex-wrap items-center gap-3 flex-1">
                                        <div className="flex items-center gap-2">
                                            <label className="text-[11px] font-bold uppercase text-[#83918D]">
                                                Start
                                            </label>
                                            <input
                                                type="time"
                                                aria-label={`${dayEntry.day} start time`}
                                                value={dayEntry.startTime}
                                                onChange={(e) =>
                                                    updateDay(dayEntry.day, (d) => ({
                                                        ...d,
                                                        startTime: e.target.value,
                                                    }))
                                                }
                                                className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]"
                                            />
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <label className="text-[11px] font-bold uppercase text-[#83918D]">
                                                End
                                            </label>
                                            <input
                                                type="time"
                                                aria-label={`${dayEntry.day} end time`}
                                                value={dayEntry.endTime}
                                                onChange={(e) =>
                                                    updateDay(dayEntry.day, (d) => ({
                                                        ...d,
                                                        endTime: e.target.value,
                                                    }))
                                                }
                                                className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]"
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleAddBreak(dayEntry.day)}
                                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C6A56B]/50 text-[11px] font-bold text-[#9E7F46] dark:text-[#C6A56B] hover:bg-[#C6A56B]/10"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                            <span>Add Break</span>
                                        </button>
                                    </div>
                                ) : (
                                    <span className="text-xs italic text-[#83918D]">
                                        Marked as regular weekly day off
                                    </span>
                                )}
                            </div>

                            {dayEntry.enabled && dayEntry.breaks.length > 0 && (
                                <div className="pl-2 sm:pl-6 space-y-2 border-l-2 border-[#C6A56B]/40">
                                    {dayEntry.breaks.map((brk, idx) => (
                                        <div
                                            key={brk.id || idx}
                                            className="flex flex-wrap items-center gap-2.5"
                                        >
                                            <Coffee className="w-3.5 h-3.5 text-[#C6A56B]" />
                                            <input
                                                type="text"
                                                value={brk.label || ""}
                                                onChange={(e) =>
                                                    updateDay(dayEntry.day, (d) => ({
                                                        ...d,
                                                        breaks: d.breaks.map((b, i) =>
                                                            i === idx
                                                                ? { ...b, label: e.target.value }
                                                                : b
                                                        ),
                                                    }))
                                                }
                                                placeholder="Break label"
                                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#101F30] dark:text-[#F8F6F1] w-32"
                                            />
                                            <input
                                                type="time"
                                                value={brk.startTime}
                                                onChange={(e) =>
                                                    updateDay(dayEntry.day, (d) => ({
                                                        ...d,
                                                        breaks: d.breaks.map((b, i) =>
                                                            i === idx
                                                                ? { ...b, startTime: e.target.value }
                                                                : b
                                                        ),
                                                    }))
                                                }
                                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-mono text-[#101F30] dark:text-[#F8F6F1]"
                                            />
                                            <span className="text-xs text-[#83918D]">to</span>
                                            <input
                                                type="time"
                                                value={brk.endTime}
                                                onChange={(e) =>
                                                    updateDay(dayEntry.day, (d) => ({
                                                        ...d,
                                                        breaks: d.breaks.map((b, i) =>
                                                            i === idx
                                                                ? { ...b, endTime: e.target.value }
                                                                : b
                                                        ),
                                                    }))
                                                }
                                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-mono text-[#101F30] dark:text-[#F8F6F1]"
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateDay(dayEntry.day, (d) => ({
                                                        ...d,
                                                        breaks: d.breaks.filter((_, i) => i !== idx),
                                                    }))
                                                }
                                                aria-label={`Remove break ${idx + 1}`}
                                                className="p-1 text-rose-500 hover:text-rose-600"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Emergency Dispatch & Temporary Unavailable Periods */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-4 p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-3">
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
                            onChange={(e) => {
                                setSuccessMessage(null);
                                setIsDirty(true);
                                setEmergencyJobs(e.target.checked);
                            }}
                            className="w-5 h-5 rounded text-[#C6A56B] focus:ring-[#C6A56B] cursor-pointer"
                        />
                    </div>
                    <p className="text-xs text-[#576561] dark:text-[#83918D]">
                        Receive urgent immediate breakdowns outside regular appointment queues.
                    </p>
                </div>

                <div className="xl:col-span-8 p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-4">
                    <div className="flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-[#C6A56B]" />
                        <div>
                            <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Temporary Unavailable Periods (Date Exceptions)
                            </h4>
                            <p className="text-[11px] text-[#83918D]">
                                Block a full vacation day or a specific time window on a future
                                date.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                        <div className="sm:col-span-3">
                            <label className="block text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                Date
                            </label>
                            <input
                                type="date"
                                aria-label="Exception date"
                                value={newExDate}
                                onChange={(e) => setNewExDate(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] py-2">
                                <input
                                    type="checkbox"
                                    checked={newExFullDay}
                                    onChange={(e) => setNewExFullDay(e.target.checked)}
                                />
                                Full Day
                            </label>
                        </div>

                        {!newExFullDay && (
                            <>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                        From
                                    </label>
                                    <input
                                        type="time"
                                        value={newExStart}
                                        onChange={(e) => setNewExStart(e.target.value)}
                                        className="w-full px-2.5 py-2 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-mono"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                        To
                                    </label>
                                    <input
                                        type="time"
                                        value={newExEnd}
                                        onChange={(e) => setNewExEnd(e.target.value)}
                                        className="w-full px-2.5 py-2 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-mono"
                                    />
                                </div>
                            </>
                        )}

                        <div className={newExFullDay ? "sm:col-span-5" : "sm:col-span-3"}>
                            <label className="block text-[10px] font-bold uppercase text-[#83918D] mb-1">
                                Reason
                            </label>
                            <input
                                type="text"
                                value={newExReason}
                                onChange={(e) => setNewExReason(e.target.value)}
                                placeholder="e.g. Family function, Clinic visit"
                                className="w-full px-3 py-2 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                            />
                        </div>

                        <div className="sm:col-span-12 flex justify-end">
                            <button
                                type="button"
                                onClick={handleAddException}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C6A56B] text-xs font-bold text-[#9E7F46] dark:text-[#C6A56B] hover:bg-[#C6A56B]/10"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Unavailable Period</span>
                            </button>
                        </div>
                    </div>

                    {exceptions.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                            {exceptions.map((ex, idx) => (
                                <div
                                    key={ex.id || idx}
                                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs"
                                >
                                    <div>
                                        <span className="font-mono font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {ex.date}
                                        </span>{" "}
                                        <span className="text-[#9E7F46] dark:text-[#C6A56B] font-semibold">
                                            ({ex.fullDay ? "Full Day" : `${ex.startTime}–${ex.endTime}`})
                                        </span>{" "}
                                        <span className="text-[#576561] dark:text-[#B3C1BD]">
                                            — {ex.reason || "Temporary Unavailable"}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSuccessMessage(null);
                                            setIsDirty(true);
                                            setExceptions((prev) => prev.filter((_, i) => i !== idx));
                                        }}
                                        aria-label={`Remove exception ${ex.date}`}
                                        className="p-1 text-rose-500 hover:text-rose-600"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-2">
                <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-black transition-all shadow-md disabled:opacity-50"
                >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving Schedule…" : "Save Availability Settings"}</span>
                </button>
            </div>
        </form>
    );
};
