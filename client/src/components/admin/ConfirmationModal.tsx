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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/65 dark:bg-[#0A1420]/80 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                <div className="p-6">
                    <div className="flex items-start gap-4">
                        <div
                            className={`p-3 rounded-full shrink-0 ${
                                confirmType === "danger"
                                    ? "bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171]"
                                    : "bg-[#C6A56B]/15 dark:bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797]"
                            }`}
                        >
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                {title}
                            </h3>
                            <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-2 leading-relaxed">
                                {message}
                            </p>
                            {children ? <div className="mt-4">{children}</div> : null}
                        </div>
                    </div>
                </div>

                <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] transition-colors"
                    >
                        {cancelText}
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={confirmDisabled}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                            confirmType === "danger"
                                ? "bg-[#DC2626] hover:bg-[#B91C1C] text-white"
                                : "bg-[#101F30] dark:bg-[#C6A56B] hover:bg-[#182C43] dark:hover:bg-[#E0C797] text-white dark:text-[#101F30]"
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
