import React from "react";

export const AdminFooter: React.FC = () => {
    return (
        <footer className="h-12 px-6 bg-white dark:bg-[#131B29] border-t border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between text-xs text-[#6B675E] dark:text-[#94A3B8] transition-colors duration-200">
            <div className="flex items-center gap-3">
                <span className="font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">© 2026 NEXORA Marketplace India.</span>
                <span className="hidden sm:inline text-[#8C877E]">
                    Location-Based Local Services &amp; Manpower Portal (Dinhata
                    &amp; Cooch Behar)
                </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] tabular-nums">
                <span className="flex items-center gap-1.5 text-[#16A34A] dark:text-[#4ADE80] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] dark:bg-[#4ADE80] animate-pulse"></span>
                    <span>Core Dispatch: Operational</span>
                </span>
                <span className="text-[#8C877E] hidden md:inline">
                    v2.1.0-prod
                </span>
            </div>
        </footer>
    );
};

export default AdminFooter;
