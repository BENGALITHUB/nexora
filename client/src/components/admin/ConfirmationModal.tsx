import React from "react";
import { AlertTriangle } from "lucide-react";

interface ConfirmationModalProps {
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    confirmType?: "danger" | "primary";
    confirmDisabled?: boolean;
    children?: React.ReactNode;
    onConfirm: () => void;
    onClose: () => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
    isOpen,
    title,
    message,
    confirmText = "Confirm Action",
    cancelText = "Cancel",
    confirmType = "danger",
    confirmDisabled = false,
    children,
    onConfirm,
    onClose,
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18]/55 dark:bg-[#0B111A]/80 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                <div className="p-6">
                    <div className="flex items-start gap-4">
                        <div
                            className={`p-3 rounded-full shrink-0 ${
                                confirmType === "danger"
                                    ? "bg-[#FEECEC] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171]"
                                    : "bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]"
                            }`}
                        >
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="text-base font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                                {title}
                            </h3>
                            <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-2 leading-relaxed">
                                {message}
                            </p>
                            {children ? <div className="mt-4">{children}</div> : null}
                        </div>
                    </div>
                </div>

                <div className="p-4 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex items-center justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                    >
                        {cancelText}
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={confirmDisabled}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                            confirmType === "danger"
                                ? "bg-[#DC2626] hover:bg-[#B91C1C] text-white"
                                : "bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A]"
                        }`}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmationModal;
