import React from "react";

export const AdminFooter: React.FC = () => {
    return (
        <footer className="h-12 px-6 bg-white dark:bg-[#101F30] border-t border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between text-xs text-[#576561] dark:text-[#B3C1BD] transition-colors duration-200">
            <div className="flex items-center gap-3">
                <span>© 2026 NEXORA Marketplace India.</span>
                <span className="hidden sm:inline text-[#83918D]">
                    Location-Based Local Services &amp; Manpower Portal (Dinhata
                    &amp; Cooch Behar)
                </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-mono">
                <span className="flex items-center gap-1.5 text-[#16A34A] dark:text-[#4ADE80] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] dark:bg-[#4ADE80] animate-pulse"></span>
                    <span>Core Dispatch: Operational</span>
                </span>
                <span className="text-[#83918D] hidden md:inline">
                    v2.1.0-prod
                </span>
            </div>
        </footer>
    );
};

export default AdminFooter;
