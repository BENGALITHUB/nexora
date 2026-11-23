import React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export interface ToastMessage {
    id: string;
    type: "success" | "error" | "info";
    message: string;
}

interface ToastProps {
    toasts: ToastMessage[];
    onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
    if (toasts.length === 0) return null;

    return (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
            {toasts.map((toast) => {
                let borderClass =
                    "border-[#C6A56B]/40 dark:border-[#C6A56B]/50 bg-white dark:bg-[#101F30] text-[#101F30] dark:text-[#F8F6F1]";
                let Icon = CheckCircle2;
                let iconColor = "text-[#16A34A] dark:text-[#4ADE80]";

                if (toast.type === "error") {
                    borderClass =
                        "border-[#DC2626]/40 bg-[#FFF5F5] dark:bg-[#201010] text-[#101F30] dark:text-[#F8F6F1]";
                    Icon = AlertCircle;
                    iconColor = "text-[#DC2626] dark:text-[#F87171]";
                } else if (toast.type === "info") {
                    borderClass =
                        "border-[#101F30]/20 dark:border-white/20 bg-white dark:bg-[#101F30] text-[#101F30] dark:text-[#F8F6F1]";
                    Icon = Info;
                    iconColor = "text-[#C6A56B] dark:text-[#E0C797]";
                }

                return (
                    <div
                        key={toast.id}
                        className={`pointer-events-auto p-3.5 rounded-xl border shadow-lg flex items-start gap-3 animate-in slide-in-from-bottom-2 duration-200 ${borderClass}`}
                    >
                        <Icon
                            className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`}
                        />
                        <div className="flex-1 text-xs font-medium leading-relaxed">
                            {toast.message}
                        </div>
                        <button
                            onClick={() => onDismiss(toast.id)}
                            className="text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] p-0.5 transition-colors"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                );
            })}
        </div>
    );
};

export default Toast;
