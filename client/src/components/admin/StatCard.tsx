import React from "react";
import {
    Users,
    HardHat,
    Radio,
    ShieldAlert,
    CalendarCheck,
    CheckCircle2,
    BadgeIndianRupee,
    TrendingUp,
    TrendingDown,
    Briefcase,
    LifeBuoy,
    Clock,
    Banknote,
    RotateCcw,
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Truck,
    CreditCard,
    Layers,
    Inbox,
    Radar,
    Star,
    Bell,
    MapPin,
    BarChart3,
    Settings,
    UserCheck,
    ScrollText,
    ShieldCheck,
} from "lucide-react";

const iconMap: Record<string, React.ElementType> = {
    Users,
    HardHat,
    Radio,
    ShieldAlert,
    CalendarCheck,
    CheckCircle2,
    BadgeIndianRupee,
    TrendingUp,
    Briefcase,
    LifeBuoy,
    Clock,
    Banknote,
    RotateCcw,
    Zap,
    Droplets,
    Hammer,
    Wind,
    Sparkles,
    Paintbrush,
    Truck,
    CreditCard,
    Layers,
    Inbox,
    Radar,
    Star,
    Bell,
    MapPin,
    BarChart3,
    Settings,
    UserCheck,
    ScrollText,
    ShieldCheck,
};

interface StatCardProps {
    title: string;
    value: string;
    change?: string;
    isPositive?: boolean;
    icon?: string;
    subtext?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
    title,
    value,
    change,
    isPositive = true,
    icon = "CheckCircle2",
    subtext,
}) => {
    const IconComponent = iconMap[icon] || CheckCircle2;

    return (
        <div className="bg-white dark:bg-[#131B29] rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] p-5 md:p-6 shadow-xs flex flex-col justify-between hover:border-[#B89A56]/50 dark:hover:border-[#D4AF37]/50 hover:shadow-sm transition-all">
            <div className="flex items-center justify-between mb-3">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#8C877E] dark:text-[#94A3B8]">
                    {title}
                </span>
                <div className="w-8 h-8 rounded-lg border border-[#EDE0C2] dark:border-[#293548] bg-[#FAF1DA] dark:bg-[#1B2434] text-[#B69348] dark:text-[#E2B94B] flex items-center justify-center shrink-0">
                    <IconComponent className="w-4 h-4" />
                </div>
            </div>

            <div>
                <div className="text-2xl font-bold tabular-nums text-[#1C1B18] dark:text-[#F8FAFC] tracking-tight mb-1.5">
                    {value}
                </div>

                <div className="flex items-center gap-2 text-xs">
                    {change && (
                        <span
                            className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full text-[11px] ${
                                isPositive
                                    ? "bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                    : "bg-[#FEECEC] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171]"
                            }`}
                        >
                            {isPositive ? (
                                <TrendingUp className="w-3 h-3" />
                            ) : (
                                <TrendingDown className="w-3 h-3" />
                            )}
                            {change}
                        </span>
                    )}
                    {subtext && (
                        <span className="text-[#8C877E] dark:text-[#94A3B8] text-[11px] truncate">
                            {subtext}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

export default StatCard;
