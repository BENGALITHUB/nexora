import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
    AlertCircle,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Clock,
    Coffee,
    Loader2,
    MapPin,
    Phone,
    RefreshCw,
    ShieldOff,
    User,
    Wifi,
    WifiOff,
    Zap,
} from "lucide-react";
import {
    formatDisplayDate,
    getProviderSchedule,
    type ProviderProfileData,
    type ProviderScheduleResponse,
    type ScheduleDaySummary,
    type ScheduleSlotItem,
} from "../../features/provider/providerApi";
import { createChatSocket } from "../../features/customer/chatSocket";

interface OutletContextType {
    profile: ProviderProfileData;
}

function getTodayIso(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
    const d = new Date(`${isoDate}T00:00:00Z`);
    const next = new Date(d.getTime() + deltaDays * 86_400_000);
    return next.toISOString().slice(0, 10);
}

function formatTime12(hhmm?: string | null): string {
    if (!hhmm) return "—";
    const [hStr, mStr] = hhmm.split(":");
    const h24 = Number(hStr);
    const m = Number(mStr);
    if (Number.isNaN(h24) || Number.isNaN(m)) return hhmm;
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

function getStageBadge(stage?: ScheduleSlotItem["stage"]) {
    if (stage === "ONGOING") {
        return "bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30";
    }
    if (stage === "COMPLETED") {
        return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30";
    }
    return "bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] border border-[#C6A56B]/40";
}

export const MySchedulePage: React.FC = () => {
    const { profile } = useOutletContext<OutletContextType>();
    const [view, setView] = useState<"daily" | "weekly">("daily");
    const [selectedDate, setSelectedDate] = useState<string>(getTodayIso);
    const [schedule, setSchedule] = useState<ProviderScheduleResponse | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [socketConnected, setSocketConnected] = useState<boolean>(false);

    const viewRef = useRef(view);
    const selectedDateRef = useRef(selectedDate);
    const hadDisconnectRef = useRef(false);
    const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        viewRef.current = view;
    }, [view]);

    useEffect(() => {
        selectedDateRef.current = selectedDate;
    }, [selectedDate]);

    const loadSchedule = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        setError(null);
        try {
            const data = await getProviderSchedule(view, selectedDate);
            setSchedule(data);
        } catch (err) {
            if (!silent) {
                setError(
                    err instanceof Error ? err.message : "Failed to load provider schedule."
                );
            }
        } finally {
            if (!silent) setLoading(false);
        }
    }, [view, selectedDate]);

    useEffect(() => {
        void loadSchedule();
    }, [loadSchedule]);

    // Real-time Socket.IO subscription with auto-reconnect sync
    useEffect(() => {
        let socket: ReturnType<typeof createChatSocket> | null = null;
        try {
            socket = createChatSocket();
        } catch {
            setSocketConnected(false);
            return;
        }

        const scheduleSilentRefresh = () => {
            if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
            refreshTimerRef.current = setTimeout(() => {
                void loadSchedule(true);
            }, 150);
        };

        const handleConnect = () => {
            setSocketConnected(true);
            if (hadDisconnectRef.current) {
                hadDisconnectRef.current = false;
                scheduleSilentRefresh();
            }
        };

        const handleDisconnect = () => {
            hadDisconnectRef.current = true;
            setSocketConnected(false);
        };

        const handleScheduleUpdated = (payload?: {
            reason?: string;
            scheduledDate?: string;
        }) => {
            const isWeekly = viewRef.current === "weekly";
            const matchesDate =
                !payload?.scheduledDate ||
                payload.scheduledDate === selectedDateRef.current ||
                payload.reason === "AVAILABILITY_CHANGED";
            if (isWeekly || matchesDate) {
                scheduleSilentRefresh();
            }
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("connect_error", handleDisconnect);
        socket.on("provider:schedule-updated", handleScheduleUpdated);

        return () => {
            if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
            socket?.off("connect", handleConnect);
            socket?.off("disconnect", handleDisconnect);
            socket?.off("connect_error", handleDisconnect);
            socket?.off("provider:schedule-updated", handleScheduleUpdated);
            socket?.disconnect();
        };
    }, [loadSchedule]);

    // REST polling fallback when Socket.IO is unavailable or disconnected
    useEffect(() => {
        if (socketConnected) return;
        const interval = setInterval(() => {
            void loadSchedule(true);
        }, 30_000);
        return () => clearInterval(interval);
    }, [socketConnected, loadSchedule]);

    const todayIso = getTodayIso();
    const stepDays = view === "weekly" ? 7 : 1;

    const handlePrevious = () => {
        setSelectedDate((prev) => shiftIsoDate(prev, -stepDays));
    };

    const handleNext = () => {
        setSelectedDate((prev) => shiftIsoDate(prev, stepDays));
    };

    const handleToday = () => {
        setSelectedDate(todayIso);
    };

    const workingStart =
        schedule?.workingHours.workingStart || profile.providerProfile.workingStart || "09:00";
    const workingEnd =
        schedule?.workingHours.workingEnd || profile.providerProfile.workingEnd || "18:00";
    const breakStart = schedule?.workingHours.breakStart || profile.providerProfile.breakStart;
    const breakEnd = schedule?.workingHours.breakEnd || profile.providerProfile.breakEnd;

    const renderSlotRow = (slot: ScheduleSlotItem) => {
        const isBooked = slot.type === "BOOKED";
        const isOngoing = slot.type === "ONGOING";
        const isBreak = slot.type === "BREAK";
        const isUnavailable = slot.type === "UNAVAILABLE";

        return (
            <div
                key={slot.id}
                className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl border transition-all ${
                    isBooked
                        ? "bg-white dark:bg-[#101F30] border-[#C6A56B]/70 shadow-xs"
                        : isOngoing
                        ? "bg-indigo-500/5 dark:bg-indigo-500/10 border-indigo-400/60 dark:border-indigo-500/40 shadow-xs"
                        : isBreak
                        ? "bg-amber-500/5 dark:bg-amber-500/10 border-dashed border-amber-500/40"
                        : isUnavailable
                        ? "bg-slate-100 dark:bg-slate-900/50 border-dashed border-slate-300 dark:border-slate-700"
                        : "bg-white/70 dark:bg-[#101F30]/60 border-[#E9E5DD] dark:border-[#1E344F]"
                }`}
            >
                {/* Time & Interval Type */}
                <div className="flex flex-wrap items-center gap-2.5 lg:w-64 shrink-0">
                    <span className="font-mono text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        {slot.startTime} – {slot.endTime}
                    </span>
                    <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                            isBooked
                                ? "bg-[#C6A56B] text-[#0A1420]"
                                : isOngoing
                                ? "bg-indigo-600 text-white"
                                : isBreak
                                ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                : isUnavailable
                                ? "bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                        }`}
                    >
                        {isOngoing ? "ONGOING" : slot.type}
                    </span>
                    {isOngoing && slot.agreedFrequency && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                            {slot.agreedFrequency}
                        </span>
                    )}
                    {isBooked && slot.stage && (
                        <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${getStageBadge(
                                slot.stage
                            )}`}
                        >
                            {slot.stage}
                        </span>
                    )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                    {isBooked || isOngoing ? (
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-[#9E7F46] dark:text-[#C6A56B]">
                                    {isOngoing ? slot.engagementId : slot.bookingId}
                                </span>
                                <h4 className="text-xs sm:text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {slot.serviceName}
                                </h4>
                                {isOngoing ? (
                                    <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                                        (Ongoing Commitment)
                                    </span>
                                ) : (
                                    slot.bookingStatus && (
                                        <span className="text-[10px] font-semibold text-[#83918D]">
                                            ({slot.bookingStatus.replace(/_/g, " ")})
                                        </span>
                                    )
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#576561] dark:text-[#B3C1BD]">
                                <span className="inline-flex items-center gap-1">
                                    <User className="w-3.5 h-3.5 text-[#C6A56B]" />
                                    {slot.customerName}
                                </span>
                                {slot.contactUnlocked && slot.customerPhone && (
                                    <span className="inline-flex items-center gap-1 font-mono">
                                        <Phone className="w-3.5 h-3.5 text-[#C6A56B]" />
                                        {slot.customerPhone}
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-[#C6A56B]" />
                                    {slot.location}
                                </span>
                                {typeof slot.distanceKm === "number" && (
                                    <span className="text-[11px] font-semibold text-[#83918D]">
                                        {slot.distanceKm.toFixed(1)} km away
                                    </span>
                                )}
                            </div>
                        </div>
                    ) : isBreak ? (
                        <p className="text-xs font-medium text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                            <Coffee className="w-3.5 h-3.5 shrink-0" />
                            <span>{slot.reason || "Configured break interval"}</span>
                        </p>
                    ) : isUnavailable ? (
                        <p className="text-xs font-medium text-[#576561] dark:text-[#83918D] flex items-center gap-1.5">
                            <ShieldOff className="w-3.5 h-3.5 shrink-0" />
                            <span>{slot.reason || "Unavailable period"}</span>
                        </p>
                    ) : (
                        <p className="text-xs text-[#83918D]">
                            Open slot available for customer appointments
                        </p>
                    )}
                </div>

                {/* Action */}
                <div className="shrink-0 flex items-center justify-end">
                    {isOngoing ? (
                        <Link
                            to="/provider/ongoing-engagements"
                            className="inline-flex items-center px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:opacity-90 transition"
                        >
                            Manage Engagement
                        </Link>
                    ) : isBooked && slot.bookingId ? (
                        <Link
                            to={`/provider/bookings?id=${encodeURIComponent(slot.bookingId)}`}
                            className="inline-flex items-center px-3.5 py-2 rounded-lg bg-[#101F30] dark:bg-[#182C43] text-[#F8F6F1] dark:text-[#C6A56B] text-xs font-bold hover:opacity-90 transition"
                        >
                            Open Job Dossier
                        </Link>
                    ) : isBreak ? (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            Break
                        </span>
                    ) : isUnavailable ? (
                        <span className="text-[11px] font-semibold text-[#83918D]">
                            Unavailable
                        </span>
                    ) : (
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            Available
                        </span>
                    )}
                </div>
            </div>
        );
    };

    const renderWeeklyDayCard = (day: ScheduleDaySummary) => {
        const scheduledSlots = day.slots.filter(
            (s) => s.type === "BOOKED" || s.type === "ONGOING"
        );
        const isToday = day.date === todayIso;

        return (
            <div
                key={day.date}
                className={`p-4 rounded-2xl border bg-white dark:bg-[#101F30] shadow-xs flex flex-col justify-between gap-3 ${
                    isToday
                        ? "border-[#C6A56B] ring-1 ring-[#C6A56B]/30"
                        : "border-[#E9E5DD] dark:border-[#1E344F]"
                }`}
            >
                <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                                    {day.weekday}
                                </span>
                                {isToday && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#C6A56B] text-[#0A1420]">
                                        TODAY
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-[#83918D] mt-0.5">
                                {formatDisplayDate(day.date)}
                            </p>
                        </div>

                        <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                day.dayStatus === "ACTIVE"
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                    : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            }`}
                        >
                            {day.dayStatus.replace(/_/g, " ")}
                        </span>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                        <span className="px-2 py-0.5 rounded bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]">
                            {day.bookedJobsCount} Booked
                        </span>
                        {(day.ongoingCommitmentsCount ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                                {day.ongoingCommitmentsCount} Ongoing
                            </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                            {day.availableSlotsCount} Open
                        </span>
                        {(day.breakPeriodsCount > 0 || day.unavailablePeriodsCount > 0) && (
                            <span className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[#576561] dark:text-[#B3C1BD]">
                                {day.breakPeriodsCount + day.unavailablePeriodsCount} Blocked
                            </span>
                        )}
                    </div>

                    {day.unavailableReason && scheduledSlots.length === 0 ? (
                        <p className="text-xs text-[#83918D] italic py-2">
                            {day.unavailableReason}
                        </p>
                    ) : scheduledSlots.length === 0 ? (
                        <p className="text-xs text-[#83918D] py-2">
                            No confirmed bookings on this day. {day.availableSlotsCount} open slots
                            available.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {scheduledSlots.map((slot) => (
                                <div
                                    key={slot.id}
                                    className={`p-2.5 rounded-xl border space-y-1 ${
                                        slot.type === "ONGOING"
                                            ? "bg-indigo-500/5 dark:bg-indigo-500/10 border-indigo-400/40"
                                            : "bg-[#F8F6F1] dark:bg-[#0A1420] border-[#E9E5DD] dark:border-[#1E344F]"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono text-[11px] font-bold text-[#9E7F46] dark:text-[#C6A56B]">
                                            {slot.startTime}
                                        </span>
                                        {slot.type === "ONGOING" ? (
                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-indigo-600 text-white">
                                                {slot.agreedFrequency || "ONGOING"}
                                            </span>
                                        ) : (
                                            <span
                                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${getStageBadge(
                                                    slot.stage
                                                )}`}
                                            >
                                                {slot.stage}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                        {slot.serviceName}
                                    </p>
                                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#83918D]">
                                        <span className="truncate">{slot.customerName}</span>
                                        {slot.type === "ONGOING" ? (
                                            <Link
                                                to="/provider/ongoing-engagements"
                                                className="font-bold text-indigo-600 dark:text-indigo-300 hover:underline shrink-0"
                                            >
                                                Manage Engagement
                                            </Link>
                                        ) : (
                                            slot.bookingId && (
                                                <Link
                                                    to={`/provider/bookings?id=${encodeURIComponent(
                                                        slot.bookingId
                                                    )}`}
                                                    className="font-bold text-[#C6A56B] hover:underline shrink-0"
                                                >
                                                    Open Job Dossier
                                                </Link>
                                            )
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setSelectedDate(day.date);
                        setView("daily");
                    }}
                    className="w-full py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] text-[11px] font-bold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B] transition"
                >
                    View Day Timeline
                </button>
            </div>
        );
    };

    const currentDay = schedule?.days[0];
    const summary = schedule?.summary;

    return (
        <div className="w-full space-y-6">
            {/* Header & Controls */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl sm:text-2xl font-black text-[#101F30] dark:text-[#F8F6F1] tracking-tight flex flex-wrap items-center gap-2.5">
                        <span>My Schedule &amp; Availability Timeline</span>
                        <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                socketConnected
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            }`}
                        >
                            {socketConnected ? (
                                <>
                                    <Wifi className="w-3 h-3" /> Live Sync
                                </>
                            ) : (
                                <>
                                    <WifiOff className="w-3 h-3" /> Auto-Sync (REST)
                                </>
                            )}
                        </span>
                    </h2>
                    <p className="text-xs sm:text-sm text-[#83918D] mt-0.5">
                        Real-time daily and weekly booking schedule synced with your working hours
                        and availability settings.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* View Switcher */}
                    <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                        <button
                            type="button"
                            onClick={() => setView("daily")}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                                view === "daily"
                                    ? "bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#0A1420]"
                                    : "text-[#576561] dark:text-[#B3C1BD]"
                            }`}
                        >
                            Daily View
                        </button>
                        <button
                            type="button"
                            onClick={() => setView("weekly")}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                                view === "weekly"
                                    ? "bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#0A1420]"
                                    : "text-[#576561] dark:text-[#B3C1BD]"
                            }`}
                        >
                            Weekly View
                        </button>
                    </div>

                    {/* Date Navigator */}
                    <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                        <button
                            type="button"
                            onClick={handlePrevious}
                            aria-label={view === "weekly" ? "Previous week" : "Previous day"}
                            className="p-1.5 rounded-lg text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43]"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>

                        <div className="flex items-center gap-1.5 px-2">
                            <Calendar className="w-3.5 h-3.5 text-[#C6A56B]" />
                            <input
                                type="date"
                                aria-label="Select schedule date"
                                value={selectedDate}
                                onChange={(e) => {
                                    if (e.target.value) setSelectedDate(e.target.value);
                                }}
                                className="bg-transparent text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={handleNext}
                            aria-label={view === "weekly" ? "Next week" : "Next day"}
                            className="p-1.5 rounded-lg text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43]"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleToday}
                        className="px-3.5 py-2 rounded-xl border border-[#C6A56B]/50 bg-[#C6A56B]/10 text-[#9E7F46] dark:text-[#C6A56B] text-xs font-bold hover:bg-[#C6A56B]/20 transition"
                    >
                        Today
                    </button>

                    <button
                        type="button"
                        onClick={() => void loadSchedule()}
                        disabled={loading}
                        aria-label="Refresh schedule"
                        className="p-2 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-[#576561] dark:text-[#B3C1BD] hover:border-[#C6A56B] disabled:opacity-50"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                    </button>
                </div>
            </div>

            {/* Configured Working Hours & Summary Banner */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 p-4 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                            <Clock className="w-4 h-4 text-[#C6A56B]" />
                            <span>
                                {view === "daily" && currentDay?.dayStatus === "DAY_OFF" ? (
                                    <>
                                        Configured Shift:{" "}
                                        <strong className="text-slate-500 dark:text-slate-300">
                                            Day Off ({currentDay.weekday})
                                        </strong>
                                    </>
                                ) : (
                                    <>
                                        Configured Shift:{" "}
                                        <strong>
                                            {formatTime12(workingStart)} – {formatTime12(workingEnd)}
                                        </strong>
                                    </>
                                )}
                            </span>
                        </div>
                        <Link
                            to="/provider/availability"
                            className="text-[11px] font-bold text-[#9E7F46] dark:text-[#C6A56B] hover:underline"
                        >
                            Edit Availability
                        </Link>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#83918D]">
                        {schedule && (
                            <span>
                                {schedule.workingHours.activeWindowHours} hrs active window
                            </span>
                        )}
                        {schedule && !schedule.workingHours.isAvailable && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                                Dispatch Offline (weekly hours preserved)
                            </span>
                        )}
                        {breakStart && breakEnd && (
                            <span>
                                • Break: {formatTime12(breakStart)} – {formatTime12(breakEnd)}
                            </span>
                        )}
                        {view === "weekly" && schedule && (
                            <span>
                                • {formatDisplayDate(schedule.startDate)} –{" "}
                                {formatDisplayDate(schedule.endDate)}
                            </span>
                        )}
                    </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                        <p className="text-[10px] font-bold uppercase text-[#83918D]">
                            Booked Jobs
                        </p>
                        <p className="text-lg font-black text-[#9E7F46] dark:text-[#C6A56B] mt-0.5">
                            {summary?.bookedJobsCount ?? 0}
                        </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                        <p className="text-[10px] font-bold uppercase text-[#83918D]">
                            Available Slots
                        </p>
                        <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {summary?.availableSlotsCount ?? 0}
                        </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                        <p className="text-[10px] font-bold uppercase text-[#83918D]">
                            Break / Unavailable
                        </p>
                        <p className="text-lg font-black text-[#101F30] dark:text-[#F8F6F1] mt-0.5">
                            {(summary?.breakPeriodsCount ?? 0) +
                                (summary?.unavailablePeriodsCount ?? 0)}
                        </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                        <p className="text-[10px] font-bold uppercase text-[#83918D]">
                            Pending Offers
                        </p>
                        <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                            {summary?.pendingOffersCount ?? 0}
                        </p>
                    </div>
                </div>
            </div>

            {/* Error State */}
            {error && (
                <div
                    role="alert"
                    className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
                >
                    <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadSchedule()}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Loading State */}
            {loading && !schedule ? (
                <div className="flex items-center justify-center py-16 text-xs text-[#83918D] gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[#C6A56B]" />
                    <span>Loading schedule from database…</span>
                </div>
            ) : !schedule ? null : view === "daily" ? (
                <div className="space-y-3">
                    {currentDay && (
                        <div className="flex items-center justify-between text-xs text-[#576561] dark:text-[#B3C1BD]">
                            <span>
                                <strong>{currentDay.weekday}</strong>,{" "}
                                {formatDisplayDate(currentDay.date)}
                            </span>
                            {currentDay.unavailableReason && (
                                <span className="px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-[11px] font-semibold">
                                    {currentDay.unavailableReason}
                                </span>
                            )}
                        </div>
                    )}

                    {!currentDay || currentDay.slots.length === 0 ? (
                        <div className="p-10 rounded-2xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] text-center space-y-2">
                            <Calendar className="w-8 h-8 text-[#C6A56B] mx-auto opacity-75" />
                            <p className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                No schedule intervals for {formatDisplayDate(selectedDate)}
                            </p>
                            <p className="text-xs text-[#83918D]">
                                Update your working hours in My Availability to generate open slots.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {currentDay.slots.map(renderSlotRow)}
                        </div>
                    )}
                </div>
            ) : (
                /* Weekly 7-Day View */
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                    {schedule.days.map(renderWeeklyDayCard)}
                </div>
            )}

            {/* Separate Pending Offers Section */}
            {schedule && schedule.pendingOffers.length > 0 && (
                <div className="p-5 rounded-2xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/30 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <Zap className="w-4 h-4 text-amber-500" />
                            <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                Pending Service Offers ({schedule.pendingOffers.length})
                            </h3>
                        </div>
                        <Link
                            to="/provider/requests"
                            className="text-xs font-bold text-[#9E7F46] dark:text-[#C6A56B] hover:underline"
                        >
                            Review &amp; Respond
                        </Link>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {schedule.pendingOffers.map((offer) => (
                            <div
                                key={offer.id}
                                className="p-3.5 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-3"
                            >
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                        {offer.serviceName}
                                    </p>
                                    <p className="text-[11px] text-[#83918D] mt-0.5">
                                        {formatDisplayDate(offer.requestedDate)} at{" "}
                                        {offer.preferredTime} • {offer.locality}
                                        {typeof offer.distanceKm === "number"
                                            ? ` • ${offer.distanceKm.toFixed(1)} km`
                                            : ""}
                                    </p>
                                </div>
                                <Link
                                    to="/provider/requests"
                                    className="px-3 py-1.5 rounded-lg bg-[#C6A56B] text-[#0A1420] text-[11px] font-black shrink-0"
                                >
                                    Respond
                                </Link>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
