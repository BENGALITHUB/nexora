import React, { useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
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
        <div className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Daily Itinerary & Schedule Calendar
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Visual hourly appointment grid, travel buffers, and reserved job intervals
                    </p>
                </div>

                {/* Date Navigator */}
                <div className="flex items-center gap-2 p-1 rounded-full bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B]">
                    <button
                        type="button"
                        onClick={() => setSelectedDate("Yesterday, Nov 22, 2026")}
                        className="p-1.5 rounded-full text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] px-2 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#9E7F46]" />
                        {selectedDate}
                    </span>
                    <button
                        type="button"
                        onClick={() => setSelectedDate("Tomorrow, Nov 24, 2026")}
                        className="p-1.5 rounded-full text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8FAFC] hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </PortalHeaderBanner>

            {/* Shift Summary Banner */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#9E7F46]" />
                    <span>
                        Configured Shift: <strong>{profile.providerProfile.workingStart} - {profile.providerProfile.workingEnd}</strong>
                    </span>
                    <span className="text-[#6B675E] dark:text-[#94A3B8]">• (12.5 hrs active window)</span>
                </div>
                <div className="flex items-center gap-4 text-[11px]">
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#B89A56]" /> 2 Booked Jobs
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#7A857F]" /> 1 Transit Buffer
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
                            className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border transition-all ${
                                isBooked
                                    ? "bg-white dark:bg-[#131B29] border-[#B89A56] shadow-[0_1px_2px_rgba(17,49,34,0.03)]"
                                    : isBuffer
                                    ? "bg-[#F2EFE9] dark:bg-[#0B111A] border-dashed border-[#D8D5CC] dark:border-[#243044] text-[#6B675E] dark:text-[#94A3B8]"
                                    : "bg-white/75 dark:bg-[#131B29]/60 border-[#EAE6DC] dark:border-[#1E293B]"
                            }`}
                        >
                            {/* Time Column */}
                            <div className="flex items-center gap-3 sm:w-48 shrink-0">
                                <span className="text-xs font-bold tabular-nums text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {slot.time}
                                </span>
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                        isBooked
                                            ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A]"
                                            : isBuffer
                                            ? "bg-[#E7E5DE] dark:bg-[#1C273A] text-[#6B675E] dark:text-[#94A3B8]"
                                            : "bg-[#E6F4EC] dark:bg-emerald-500/10 text-[#177A4D] dark:text-emerald-400 border border-[#CBE7D6] dark:border-emerald-500/20"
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
                                            <span className="text-xs font-bold text-[#9E7F46] tracking-tight">
                                                {slot.bookingId}
                                            </span>
                                            <h4 className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {slot.service}
                                            </h4>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                            <span className="flex items-center gap-1">
                                                <User className="w-3 h-3 text-[#9E7F46]" /> {slot.customer}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <MapPin className="w-3 h-3 text-[#9E7F46]" /> {slot.location}
                                            </span>
                                        </div>
                                    </div>
                                ) : isBuffer ? (
                                    <p className="text-xs italic">
                                        Transit buffer between Dinhata Town and Bamanhat Rural Zone (~18 km)
                                    </p>
                                ) : (
                                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                        Open for instant dispatch or customer scheduled appointments
                                    </p>
                                )}
                            </div>

                            {/* Action Column */}
                            <div className="shrink-0 text-right">
                                {isBooked ? (
                                    <a
                                        href={`/provider/bookings?id=${slot.bookingId}`}
                                        className="inline-block px-3.5 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#1C273A] dark:hover:bg-[#245E42] text-white text-xs font-semibold transition-colors"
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
