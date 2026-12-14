import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import {
    Save,
    ShieldCheck,
    BadgeIndianRupee,
    Radar,
    Phone,
} from "lucide-react";

export const SettingsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    // Settings State
    const [commissionRate, setCommissionRate] = useState(10);
    const [baseFee, setBaseFee] = useState(150);
    const [surgeMultiplier, setSurgeMultiplier] = useState(1.2);
    const [primaryRadius, setPrimaryRadius] = useState(5);
    const [secondaryRadius, setSecondaryRadius] = useState(10);
    const [responseTimeout, setResponseTimeout] = useState(3);
    const [otpExpiry, setOtpExpiry] = useState(5);
    const [supportPhone, setSupportPhone] = useState("+91 3582 255100");
    const [smsSenderId, setSmsSenderId] = useState("NXORWB");

    const handleSaveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        showToast(
            "Platform system configuration updated & propagated to edge nodes.",
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        System Configuration &amp; Policies
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Configure platform commission rules, algorithmic
                        dispatch timeouts, SMS gateways, and security parameters
                    </p>
                </div>

                <button
                    onClick={handleSaveSettings}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors"
                >
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                </button>
            </AdminHeaderBanner>

            <form onSubmit={handleSaveSettings} className="space-y-6">
                {/* Section 1: Financial & Commission Architecture */}
                <div className="p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <BadgeIndianRupee className="w-5 h-5 text-[#B69348]" />
                        <div>
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Marketplace Economics &amp; Commission Model
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Standard fee retained by NEXORA from gross
                                booking ticket
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                Standard Platform Commission (%)
                            </label>
                            <div className="relative">
                                <input
                                    type="number"
                                    min={0}
                                    max={30}
                                    value={commissionRate}
                                    onChange={(e) =>
                                        setCommissionRate(
                                            Number(e.target.value)
                                        )
                                    }
                                    className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono font-bold tabular-nums"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                    %
                                </span>
                            </div>
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                Default: 10% flat rate
                            </span>
                        </div>

                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                Minimum Doorstep Inspection Fee (₹)
                            </label>
                            <div className="relative">
                                <input
                                    type="number"
                                    min={50}
                                    value={baseFee}
                                    onChange={(e) =>
                                        setBaseFee(Number(e.target.value))
                                    }
                                    className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-[#8C877E] dark:text-[#94A3B8]">
                                    ₹
                                </span>
                            </div>
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                Covering travel costs
                            </span>
                        </div>

                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                Emergency Weather Surge Multiplier
                            </label>
                            <input
                                type="number"
                                step="0.1"
                                min={1.0}
                                max={2.5}
                                value={surgeMultiplier}
                                onChange={(e) =>
                                    setSurgeMultiplier(Number(e.target.value))
                                }
                                className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                            />
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                During severe monsoons
                            </span>
                        </div>
                    </div>
                </div>

                {/* Section 2: Algorithmic Dispatch Engine Settings */}
                <div className="p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <Radar className="w-5 h-5 text-[#B69348]" />
                        <div>
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                Proximity Dispatch &amp; Escalation Boundaries
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Geographic radius step rules for assigning
                                nearest technicians
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                Tier 1 Immediate Radius (km)
                            </label>
                            <input
                                type="number"
                                value={primaryRadius}
                                onChange={(e) =>
                                    setPrimaryRadius(Number(e.target.value))
                                }
                                className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                            />
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                Dinhata/Cooch Behar core
                            </span>
                        </div>

                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                Tier 2 Outer Radius (km)
                            </label>
                            <input
                                type="number"
                                value={secondaryRadius}
                                onChange={(e) =>
                                    setSecondaryRadius(Number(e.target.value))
                                }
                                className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                            />
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                Subdivision bypass perimeter
                            </span>
                        </div>

                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                Technician Response Window (Minutes)
                            </label>
                            <input
                                type="number"
                                value={responseTimeout}
                                onChange={(e) =>
                                    setResponseTimeout(Number(e.target.value))
                                }
                                className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                            />
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                Auto-escalates after timeout
                            </span>
                        </div>
                    </div>
                </div>

                {/* Section 3: Identity & Regional Communications */}
                <div className="p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                        <ShieldCheck className="w-5 h-5 text-[#B69348]" />
                        <div>
                            <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                DLT Carrier SMS &amp; Support Helpline
                            </h2>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                                Verified TRAI headers, OTP security, and
                                regional consumer contact lines
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                Customer Support Helpline
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={supportPhone}
                                    onChange={(e) =>
                                        setSupportPhone(e.target.value)
                                    }
                                    className="w-full pl-8 pr-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                                />
                                <Phone className="w-4 h-4 text-[#8C877E] dark:text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                            </div>
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                Cooch Behar Control Room
                            </span>
                        </div>

                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                TRAI DLT Sender ID
                            </label>
                            <input
                                type="text"
                                value={smsSenderId}
                                onChange={(e) => setSmsSenderId(e.target.value)}
                                className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono uppercase"
                            />
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                Approved carrier entity
                            </span>
                        </div>

                        <div>
                            <label className="block font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                Login OTP Validity (Minutes)
                            </label>
                            <input
                                type="number"
                                value={otpExpiry}
                                onChange={(e) =>
                                    setOtpExpiry(Number(e.target.value))
                                }
                                className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden font-mono tabular-nums"
                            />
                            <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                                Security token expiry
                            </span>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default SettingsPage;
