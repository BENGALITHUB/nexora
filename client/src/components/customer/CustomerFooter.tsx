import React from "react";
import { ShieldCheck, PhoneCall, Heart } from "lucide-react";

export const CustomerFooter: React.FC = () => {
    return (
        <footer className="mt-auto border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#F8F6F1] dark:bg-[#0A1420] text-[#576561] dark:text-[#83918D] text-xs py-5 px-4 md:px-6 lg:px-8 transition-colors">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 w-full">
                <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#C6A56B]" />
                    <span className="font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                        NEXORA Customer Care
                    </span>
                    <span className="text-[#83918D]">• 100% Verified Local Tradespeople in Dinhata</span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
                    <div className="flex items-center gap-1.5 text-[#101F30] dark:text-[#F8F6F1]">
                        <PhoneCall className="w-3.5 h-3.5 text-[#C6A56B]" />
                        <span>Helpline: +91 3582 224890 / 1800-NEXORA</span>
                    </div>
                    <span>•</span>
                    <span>Transparent Pricing Guarantee</span>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-[#83918D]">
                        Connecting North Bengal <Heart className="w-3 h-3 text-rose-500 inline fill-rose-500" />
                    </span>
                </div>
            </div>
        </footer>
    );
};
