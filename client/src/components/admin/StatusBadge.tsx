import React from "react";

interface StatusBadgeProps {
    status: string;
    className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
    status,
    className = "",
}) => {
    const normalized = status.toUpperCase().replace(/\s+/g, "_");

    let style =
        "bg-[#F2EFE9] dark:bg-[#192336] text-[#6B675E] dark:text-[#94A3B8] border-[#EAE6DC] dark:border-[#1E293B]";

    // Green / Success
    if (
        normalized.includes("ACTIVE") ||
        normalized.includes("ONLINE") ||
        normalized.includes("VERIFIED") ||
        normalized.includes("COMPLETED") ||
        normalized.includes("SETTLED") ||
        normalized.includes("FULFILLED") ||
        normalized.includes("APPROVED") ||
        normalized.includes("MATCHED") ||
        normalized.includes("DELIVERED") ||
        normalized.includes("PAID")
    ) {
        style =
            "bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] border-[#CBEAD7] dark:border-[#16A34A]/30";
    }
    // Amber / Gold / Warning
    else if (
        normalized.includes("PENDING") ||
        normalized.includes("UNDER_REVIEW") ||
        normalized.includes("MATCHING") ||
        normalized.includes("OFFERED") ||
        normalized.includes("HELD") ||
        normalized.includes("BUSY") ||
        normalized.includes("MEDIUM") ||
        normalized.includes("MODERATE")
    ) {
        style =
            "bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border-[#EDE0C2] dark:border-[#D4AF37]/30";
    }
    // Red / Danger
    else if (
        normalized.includes("EMERGENCY") ||
        normalized.includes("SUSPENDED") ||
        normalized.includes("REJECTED") ||
        normalized.includes("CANCELLED") ||
        normalized.includes("HIGH") ||
        normalized.includes("VERY_HIGH") ||
        normalized.includes("OPEN")
    ) {
        style =
            "bg-[#FEECEC] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171] border-[#FACACA] dark:border-[#DC2626]/30";
    }
    // Blue / Info
    else if (
        normalized.includes("SCHEDULED") ||
        normalized.includes("IN_PROGRESS") ||
        normalized.includes("EN_ROUTE") ||
        normalized.includes("ARRIVED") ||
        normalized.includes("STARTED") ||
        normalized.includes("GROWING")
    ) {
        style =
            "bg-[#DBEAFE] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA] border-[#BFDBFE] dark:border-[#2563EB]/30";
    }

    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style} ${className}`}
        >
            <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75"></span>
            <span>{status.replace(/_/g, " ")}</span>
        </span>
    );
};

export default StatusBadge;
