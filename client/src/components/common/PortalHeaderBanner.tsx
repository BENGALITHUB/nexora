import type { ReactNode } from "react";

interface PortalHeaderBannerProps {
    children: ReactNode;
    className?: string;
}

export function PortalHeaderBanner({
    children,
    className = "",
}: PortalHeaderBannerProps) {
    return (
        <div className="relative">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-2 -bottom-4 top-4 rounded-3xl bg-gradient-to-b from-[#EDE2C4]/85 via-[#F6EFE0]/55 to-transparent dark:from-[#E2B94B]/22 dark:via-[#1D2430]/55 dark:to-transparent blur-xl"
            />
            <div
                className={`relative bg-white dark:bg-[#162032] rounded-2xl border border-[#E5E0D3] dark:border-[#243044] ring-1 ring-[#1C1B18]/[0.03] dark:ring-white/[0.04] p-5 md:p-6 shadow-[0_6px_20px_-6px_rgba(28,27,24,0.08)] dark:shadow-[0_10px_28px_-8px_rgba(0,0,0,0.65)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 transition-all ${className}`.trim()}
            >
                {children}
            </div>
        </div>
    );
}
