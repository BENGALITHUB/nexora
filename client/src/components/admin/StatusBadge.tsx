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
        "bg-[#F2EFE9] dark:bg-[#182C43] text-[#576561] dark:text-[#B3C1BD] border-[#E9E5DD] dark:border-[#1E344F]";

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
            "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] border-[#BBF7D0] dark:border-[#16A34A]/30";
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
            "bg-[#C6A56B]/15 dark:bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] border-[#C6A56B]/30";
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
            "bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171] border-[#FECACA] dark:border-[#DC2626]/30";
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
