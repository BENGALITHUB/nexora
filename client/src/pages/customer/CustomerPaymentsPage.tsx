import React from "react";
import { Link } from "react-router-dom";
import {
    CreditCard,
    Smartphone,
    Landmark,
    ReceiptText,
    ShieldCheck,
    Clock,
    Lock,
    ArrowRight,
} from "lucide-react";

const UPCOMING_PAYMENT_OPTIONS = [
    {
        title: "UPI & Instant QR",
        description: "Pay directly via BHIM, GPay, PhonePe, or Paytm QR at checkout.",
        icon: Smartphone,
    },
    {
        title: "Credit & Debit Cards",
        description: "Tokenized RuPay, Visa, and Mastercard support with 3DS security.",
        icon: CreditCard,
    },
    {
        title: "NetBanking & Wallets",
        description: "Direct bank transfers across major Indian commercial banks.",
        icon: Landmark,
    },
    {
        title: "Automated Digital Receipts",
        description: "Downloadable tax-compliant invoices linked to completed bookings.",
        icon: ReceiptText,
    },
];

export const CustomerPaymentsPage: React.FC = () => {
    return (
        <div className="w-full space-y-6" data-testid="payments-coming-soon-page">
            <div className="rounded-3xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-6 sm:p-10 shadow-sm overflow-hidden relative">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-8 items-center">
                    <div className="md:col-span-3 space-y-4">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#C6A56B]/20 text-[#8F6F36] dark:text-[#C6A56B] border border-[#C6A56B]/40">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Under Development</span>
                        </span>

                        <h2 className="text-2xl sm:text-3xl font-black text-[#101F30] dark:text-[#F8F6F1] tracking-tight">
                            Payments Coming Soon
                        </h2>

                        <p className="text-xs sm:text-sm text-[#576561] dark:text-[#B3C1BD] leading-relaxed">
                            Online payment functionality is currently under active development.
                            NEXORA is integrating secure payment gateway infrastructure so you
                            will soon be able to settle service bills and download verified digital
                            receipts directly inside your Customer Portal.
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <button
                                type="button"
                                disabled
                                aria-disabled="true"
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-200 dark:bg-[#182C43] text-slate-500 dark:text-[#83918D] text-xs font-black cursor-not-allowed border border-[#E9E5DD] dark:border-[#1E344F]"
                            >
                                <Lock className="w-3.5 h-3.5" />
                                <span>Online Payments Unavailable</span>
                            </button>

                            <Link
                                to="/customer/bookings"
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#C6A56B] text-[#101F30] dark:text-[#F8F6F1] hover:bg-[#C6A56B]/15 text-xs font-bold transition-colors"
                            >
                                <span>View My Bookings</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>

                    {/* Payment Illustration */}
                    <div className="md:col-span-2 flex justify-center">
                        <div
                            className="w-full max-w-[240px] p-5 rounded-2xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] flex flex-col items-center justify-center space-y-3"
                            aria-hidden="true"
                        >
                            <svg
                                viewBox="0 0 180 120"
                                className="w-full h-28"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <rect
                                    x="16"
                                    y="20"
                                    width="136"
                                    height="84"
                                    rx="12"
                                    fill="#101F30"
                                    stroke="#C6A56B"
                                    strokeWidth="2.5"
                                />
                                <rect x="28" y="38" width="28" height="20" rx="4" fill="#C6A56B" />
                                <rect x="28" y="72" width="64" height="7" rx="3.5" fill="#334E68" />
                                <rect x="28" y="84" width="42" height="6" rx="3" fill="#243B53" />
                                <circle cx="144" cy="28" r="18" fill="#C6A56B" />
                                <path
                                    d="M144 19L151 22.5V28.5C151 32.8 148 36.7 144 38C140 36.7 137 32.8 137 28.5V22.5L144 19Z"
                                    fill="#0A1420"
                                />
                            </svg>
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#576561] dark:text-[#83918D]">
                                <ShieldCheck className="w-4 h-4 text-[#C6A56B]" />
                                <span>Gateway Integration Planned</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-[#101F30] dark:text-[#F8F6F1]">
                        Upcoming Payment Options
                    </h3>
                    <span className="text-[11px] font-semibold text-[#83918D]">
                        Planned for future release
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {UPCOMING_PAYMENT_OPTIONS.map((option) => {
                        const Icon = option.icon;
                        return (
                            <div
                                key={option.title}
                                className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] flex items-start gap-4 opacity-90"
                            >
                                <div className="p-2.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-[#C6A56B] shrink-0">
                                    <Icon className="w-5 h-5" />
                                </div>
                                <div className="space-y-1 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <h4 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {option.title}
                                        </h4>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F8F6F1] dark:bg-[#0A1420] text-[#83918D] border border-[#E9E5DD] dark:border-[#1E344F]">
                                            Coming Soon
                                        </span>
                                    </div>
                                    <p className="text-xs text-[#576561] dark:text-[#83918D] leading-relaxed">
                                        {option.description}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
