import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    matchingSettings,
    activeMatchingFeeds,
} from "../../data/mockAdminData";
import { StatCard } from "../../components/admin/StatCard";
import { Radar, Radio, Sliders, RefreshCw } from "lucide-react";

export const MatchingPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [settings, setSettings] = useState(matchingSettings);
    const [feeds] = useState(activeMatchingFeeds);
    const [isRecalculating, setIsRecalculating] = useState(false);

    const handleRecalculate = () => {
        setIsRecalculating(true);
        setTimeout(() => {
            setIsRecalculating(false);
            showToast(
                "Dispatched GPS proximity queries across Dinhata & Cooch Behar nodes.",
                "success"
            );
        }, 800);
    };

    const handleUpdateBatchSize = (delta: number) => {
        const next = Math.max(1, Math.min(10, settings.batchSize + delta));
        setSettings((prev) => ({ ...prev, batchSize: next }));
        showToast(
            `Matching broadcast batch size adjusted to ${next} providers.`,
            "info"
        );
    };

    const handleToggleAutoReassign = () => {
        setSettings((prev) => ({ ...prev, autoReassign: !prev.autoReassign }));
        showToast(
            `Auto-reassign on 3m timeout is now ${!settings.autoReassign ? "ENABLED" : "DISABLED"}.`,
            !settings.autoReassign ? "success" : "info"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Provider Matching Engine
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Algorithmic radius broadcasting, SLA response timers,
                        and auto-dispatch rules
                    </p>
                </div>

                <button
                    onClick={handleRecalculate}
                    disabled={isRecalculating}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                >
                    <RefreshCw
                        className={`w-4 h-4 ${isRecalculating ? "animate-spin" : ""}`}
                    />
                    <span>
                        {isRecalculating
                            ? "Scanning Nodes..."
                            : "Scan Proximity"}
                    </span>
                </button>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Target Radius (R1)"
                    value="0–5 km"
                    change="First priority circle"
                    isPositive={true}
                    icon="Radar"
                    subtext="Fastest arrival (<15m)"
                />
                <StatCard
                    title="Response Window"
                    value="3 Minutes"
                    change="Auto-escalates after"
                    isPositive={true}
                    icon="Clock"
                    subtext="Per batch dispatch"
                />
                <StatCard
                    title="Batch Size"
                    value={`${settings.batchSize} Providers`}
                    change="Simultaneous pings"
                    isPositive={true}
                    icon="Sliders"
                    subtext="Configurable parameter"
                />
                <StatCard
                    title="Engine State"
                    value="HEALTHY"
                    change="Dinhata Node 100%"
                    isPositive={true}
                    icon="Radio"
                    subtext="Zero dropped pings"
                />
            </div>

            {/* Radius Architecture & Engine Config */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Radius Circles Card */}
                <div className="lg:col-span-2 p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4 transition-colors">
                    <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <div>
                            <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                <Radar className="w-5 h-5 text-[#C6A56B]" />
                                Geographic Dispatch Radii (Step Escalation)
                            </h2>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                                NEXORA progressively widens dispatch concentric
                                circles if first responders are busy
                            </p>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797] border border-[#C6A56B]/30">
                            Active Escalation
                        </span>
                    </div>

                    <div className="space-y-3">
                        {/* Step 1 */}
                        <div className="p-4 rounded-xl border border-[#C6A56B]/30 bg-[#FAF8F5] dark:bg-[#182C43] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] flex items-center justify-center font-bold text-sm">
                                    1
                                </div>
                                <div>
                                    <h4 className="font-headline font-bold text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                        {settings.radius1}
                                    </h4>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                        Immediate township circle (Dinhata Main
                                        Ward 1-16 / Cooch Behar Sadar)
                                    </p>
                                </div>
                            </div>
                            <span className="text-xs font-bold text-[#9E7F46] dark:text-[#E0C797] bg-white dark:bg-[#101F30] px-2.5 py-1 rounded-md border border-[#C6A56B]/30">
                                Window: 0 - 3 min
                            </span>
                        </div>

                        {/* Step 2 */}
                        <div className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#182C43] dark:bg-[#E0C797] text-white dark:text-[#101F30] flex items-center justify-center font-bold text-sm">
                                    2
                                </div>
                                <div>
                                    <h4 className="font-headline font-bold text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                        {settings.radius2}
                                    </h4>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                        Suburban &amp; adjacent bypass areas
                                        (Bamanhat road, Gunjabari, Babupara)
                                    </p>
                                </div>
                            </div>
                            <span className="text-xs font-semibold text-[#576561] dark:text-[#B3C1BD] bg-[#FAF8F5] dark:bg-[#0A1420] px-2.5 py-1 rounded-md border border-[#E9E5DD] dark:border-[#1E344F]">
                                Window: 3 - 6 min
                            </span>
                        </div>

                        {/* Step 3 */}
                        <div className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#C6A56B] text-[#101F30] flex items-center justify-center font-bold text-sm">
                                    3
                                </div>
                                <div>
                                    <h4 className="font-headline font-bold text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                        {settings.radius3}
                                    </h4>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD]">
                                        Subdivision boundary with surge
                                        allowance (Mathabhanga / Tufanganj
                                        corridor)
                                    </p>
                                </div>
                            </div>
                            <span className="text-xs font-semibold text-[#576561] dark:text-[#B3C1BD] bg-[#FAF8F5] dark:bg-[#0A1420] px-2.5 py-1 rounded-md border border-[#E9E5DD] dark:border-[#1E344F]">
                                Window: 6 - 9 min
                            </span>
                        </div>
                    </div>
                </div>

                {/* Engine Controls Card */}
                <div className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4 transition-colors">
                    <div className="border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                        <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <Sliders className="w-5 h-5 text-[#C6A56B]" />
                            Broadcast Controls
                        </h2>
                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                            Live tuning parameters
                        </p>
                    </div>

                    <div className="space-y-4 text-xs">
                        <div>
                            <div className="flex justify-between items-center mb-1.5 font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                <span>Simultaneous Batch Size</span>
                                <span className="font-mono text-[#9E7F46] dark:text-[#E0C797] text-sm">
                                    {settings.batchSize} Providers
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => handleUpdateBatchSize(-1)}
                                    className="px-3 py-1.5 rounded bg-[#FAF8F5] dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] hover:bg-[#E9E5DD] text-[#101F30] dark:text-[#F8F6F1] font-bold transition-colors"
                                >
                                    -
                                </button>
                                <div className="flex-1 bg-[#F2EFE9] dark:bg-[#0A1420] h-2 rounded-full overflow-hidden">
                                    <div
                                        className="bg-[#101F30] dark:bg-[#C6A56B] h-full transition-all"
                                        style={{
                                            width: `${(settings.batchSize / 10) * 100}%`,
                                        }}
                                    />
                                </div>
                                <button
                                    onClick={() => handleUpdateBatchSize(1)}
                                    className="px-3 py-1.5 rounded bg-[#FAF8F5] dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] hover:bg-[#E9E5DD] text-[#101F30] dark:text-[#F8F6F1] font-bold transition-colors"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        <div className="pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                            <div className="flex justify-between items-center mb-1 font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                <span>Acceptance Timeout</span>
                                <span className="font-mono text-[#9E7F46] dark:text-[#E0C797] text-sm">
                                    {settings.responseWindow} Minutes
                                </span>
                            </div>
                            <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                Providers have 180 seconds to accept the job
                                card before it shifts to the next batch.
                            </p>
                        </div>

                        <div className="pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between">
                            <div>
                                <span className="font-semibold text-[#101F30] dark:text-[#F8F6F1] block">
                                    Auto-Reassign on Timeout
                                </span>
                                <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                    Automatic fallback without manual admin
                                    action
                                </span>
                            </div>
                            <button
                                onClick={handleToggleAutoReassign}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                    settings.autoReassign
                                        ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] border border-[#16A34A]/30"
                                        : "bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171] border border-[#DC2626]/30"
                                }`}
                            >
                                {settings.autoReassign ? "ACTIVE" : "OFF"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Live Matching Feed Stream */}
            <div className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4 transition-colors">
                <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                    <div>
                        <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                            <Radio className="w-5 h-5 text-[#C6A56B]" />
                            Active Dispatch Radar Stream
                        </h2>
                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                            Live algorithmic dispatch tickets currently pinging
                            field technicians
                        </p>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse"></span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {feeds.map((feed) => (
                        <div
                            key={feed.id}
                            className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] space-y-3"
                        >
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-mono text-[11px] text-[#83918D] font-semibold">
                                    {feed.id}
                                </span>
                                <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        feed.status === "ACCEPTED"
                                            ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                            : "bg-[#FEF3C7] dark:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24]"
                                    }`}
                                >
                                    {feed.status}
                                </span>
                            </div>

                            <div>
                                <h4 className="font-headline font-bold text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1]">
                                    {feed.request}
                                </h4>
                                <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                                    {feed.location}
                                </p>
                            </div>

                            <div className="pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between text-xs">
                                <div>
                                    <span className="text-[10px] text-[#83918D] uppercase block">
                                        Candidate
                                    </span>
                                    <span className="font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                        {feed.candidate}
                                    </span>
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] text-[#83918D] uppercase block">
                                        Timer Left
                                    </span>
                                    <span className="font-mono font-bold text-[#C6A56B]">
                                        {feed.responseLeft}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default MatchingPage;
