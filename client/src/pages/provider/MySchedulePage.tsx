import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Clock,
    MapPin,
    ChevronLeft,
    ChevronRight,
    User,
    Calendar,
} from "lucide-react";
import type { ProviderProfileData } from "../../features/provider/mockProviderData";

interface OutletContextType {
    profile: ProviderProfileData;
}

interface ScheduleSlot {
    time: string;
    bookingId?: string;
    customer?: string;
    service?: string;
    location?: string;
    status: "BOOKED" | "AVAILABLE" | "TRAVEL_BUFFER";
}

const SAMPLE_SCHEDULE: ScheduleSlot[] = [
    { time: "08:00 AM", status: "AVAILABLE" },
    { time: "09:00 AM", status: "AVAILABLE" },
    {
        time: "10:30 AM",
        bookingId: "BK-8291",
        customer: "Ranjit Roy",
        service: "Geyser Power Point 16A Dedicated Line",
        location: "Kamarpara, Ward 11, Dinhata",
        status: "BOOKED",
    },
    { time: "12:00 PM", status: "TRAVEL_BUFFER" },
    {
        time: "01:45 PM",
        bookingId: "BK-8290",
        customer: "Moushumi Das",
        service: "Submersible Pump Starter Box Contactor",
        location: "Bamanhat Bazar Link, Cooch Behar",
        status: "BOOKED",
    },
    { time: "03:30 PM", status: "AVAILABLE" },
    { time: "05:00 PM", status: "AVAILABLE" },
    { time: "06:30 PM", status: "AVAILABLE" },
    { time: "08:00 PM", status: "AVAILABLE" },
];

export const MySchedulePage: React.FC = () => {
    const { profile } = useOutletContext<OutletContextType>();
    const [selectedDate, setSelectedDate] = useState("Today, Nov 23, 2026");

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Daily Itinerary & Schedule Calendar
                    </h2>
                    <p className="text-xs text-[#83918D]">
                        Visual hourly appointment grid, travel buffers, and reserved job intervals
                    </p>
                </div>

                {/* Date Navigator */}
                <div className="flex items-center gap-2 p-1 rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F]">
                    <button
                        type="button"
                        onClick={() => setSelectedDate("Yesterday, Nov 22, 2026")}
                        className="p-1.5 rounded-lg text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43]"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] px-2 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#C6A56B]" />
                        {selectedDate}
                    </span>
                    <button
                        type="button"
                        onClick={() => setSelectedDate("Tomorrow, Nov 24, 2026")}
                        className="p-1.5 rounded-lg text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#F8F6F1] dark:hover:bg-[#182C43]"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Shift Summary Banner */}
            <div className="p-4 rounded-xl bg-[#F8F6F1] dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#C6A56B]" />
                    <span>
                        Configured Shift: <strong>{profile.providerProfile.workingStart} - {profile.providerProfile.workingEnd}</strong>
                    </span>
                    <span className="text-[#83918D]">• (12.5 hrs active window)</span>
                </div>
                <div className="flex items-center gap-4 text-[11px]">
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#C6A56B]" /> 2 Booked Jobs
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> 1 Transit Buffer
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> 6 Open Slots
                    </span>
                </div>
            </div>

            {/* Hourly Slot Timeline */}
            <div className="space-y-3">
                {SAMPLE_SCHEDULE.map((slot, index) => {
                    const isBooked = slot.status === "BOOKED";
                    const isBuffer = slot.status === "TRAVEL_BUFFER";

                    return (
                        <div
                            key={index}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border transition-all ${
                                isBooked
                                    ? "bg-white dark:bg-[#101F30] border-[#C6A56B] shadow-sm"
                                    : isBuffer
                                    ? "bg-slate-100 dark:bg-slate-900/40 border-dashed border-slate-300 dark:border-slate-800 text-[#83918D]"
                                    : "bg-white/60 dark:bg-[#101F30]/50 border-[#E9E5DD] dark:border-[#1E344F]"
                            }`}
                        >
                            {/* Time Column */}
                            <div className="flex items-center gap-3 sm:w-48 shrink-0">
                                <span className="font-mono text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {slot.time}
                                </span>
                                <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                        isBooked
                                            ? "bg-[#C6A56B] text-[#0A1420]"
                                            : isBuffer
                                            ? "bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                    }`}
                                >
                                    {slot.status.replace(/_/g, " ")}
                                </span>
                            </div>

                            {/* Details Column */}
                            <div className="flex-1 my-2 sm:my-0 sm:px-4">
                                {isBooked ? (
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs font-bold text-[#C6A56B]">
                                                {slot.bookingId}
                                            </span>
                                            <h4 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                                {slot.service}
                                            </h4>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#576561] dark:text-[#83918D]">
                                            <span className="flex items-center gap-1">
                                                <User className="w-3 h-3 text-[#C6A56B]" /> {slot.customer}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <MapPin className="w-3 h-3 text-[#C6A56B]" /> {slot.location}
                                            </span>
                                        </div>
                                    </div>
                                ) : isBuffer ? (
                                    <p className="text-xs italic">
                                        Transit buffer between Dinhata Town and Bamanhat Rural Zone (~18 km)
                                    </p>
                                ) : (
                                    <p className="text-xs text-[#83918D]">
                                        Open for instant dispatch or customer scheduled appointments
                                    </p>
                                )}
                            </div>

                            {/* Action Column */}
                            <div className="shrink-0 text-right">
                                {isBooked ? (
                                    <a
                                        href={`/provider/bookings?id=${slot.bookingId}`}
                                        className="inline-block px-3 py-1.5 rounded-lg bg-[#182C43] text-[#C6A56B] text-xs font-bold hover:bg-[#101F30]"
                                    >
                                        Open Job Dossier
                                    </a>
                                ) : (
                                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                        Accepting Calls
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
