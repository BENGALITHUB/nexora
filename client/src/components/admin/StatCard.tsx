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
        <div className="bg-white dark:bg-[#101F30] rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs flex flex-col justify-between hover:border-[#C6A56B]/40 dark:hover:border-[#C6A56B]/40 hover:shadow-sm transition-all">
            <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#83918D]">
                    {title}
                </span>
                <div className="w-10 h-10 rounded-xl border border-[#C6A56B]/30 bg-[#C6A56B]/15 dark:bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] flex items-center justify-center shrink-0">
                    <IconComponent className="w-5 h-5" />
                </div>
            </div>

            <div>
                <div className="text-2xl lg:text-3xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1] tracking-tight mb-1">
                    {value}
                </div>

                <div className="flex items-center gap-2 text-xs">
                    {change && (
                        <span
                            className={`inline-flex items-center gap-1 font-semibold px-1.5 py-0.5 rounded ${
                                isPositive
                                    ? "bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                    : "bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171]"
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
                        <span className="text-[#83918D] truncate">
                            {subtext}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

export default StatCard;
