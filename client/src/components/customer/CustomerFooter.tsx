import React from "react";
import { ShieldCheck, PhoneCall, Heart } from "lucide-react";

export const CustomerFooter: React.FC = () => {
    return (
        <footer className="mt-auto border-t border-[#E7E5DE] dark:border-[#1E293B] bg-[#FAF9F5] dark:bg-[#0B111A] text-[#5F6D66] dark:text-[#94A3B8] text-xs py-5 px-4 md:px-6 lg:px-8 transition-colors">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 w-full">
                <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#E06236]" />
                    <span className="font-semibold text-[#14231C] dark:text-[#F8FAFC]">
                        NEXORA Customer Care
                    </span>
                    <span className="text-[#7A857F]">• 100% Verified Local Tradespeople in Dinhata</span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
                    <div className="flex items-center gap-1.5 text-[#14231C] dark:text-[#F8FAFC]">
                        <PhoneCall className="w-3.5 h-3.5 text-[#E06236]" />
                        <span>Helpline: +91 3582 224890 / 1800-NEXORA</span>
                    </div>
                    <span>•</span>
                    <span>Transparent Pricing Guarantee</span>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-[#7A857F]">
                        Connecting North Bengal <Heart className="w-3 h-3 text-rose-500 inline fill-rose-500" />
                    </span>
                </div>
            </div>
        </footer>
    );
};
