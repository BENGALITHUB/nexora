import { CircleAlert, X } from "lucide-react";
import { useEffect, useRef } from "react";

export type DialogContent = {
    title: string;
    description: string;
};

type StatusDialogProps = {
    content: DialogContent | null;
    onClose: () => void;
};

export function StatusDialog({ content, onClose }: StatusDialogProps) {
    const closeButtonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!content) {
            return;
        }

        const previouslyFocused = document.activeElement as HTMLElement | null;
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        closeButtonRef.current?.focus();

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = originalOverflow;
            previouslyFocused?.focus();
        };
    }, [content, onClose]);

    if (!content) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-[70] grid place-items-center bg-[#0A1420]/75 px-5 py-10 backdrop-blur-sm"
            role="presentation"
            onMouseDown={(event) => {
                if (event.currentTarget === event.target) {
                    onClose();
                }
            }}
        >
            <section
                className="relative w-full max-w-md rounded-[1.75rem] border border-[#C6A56B]/25 bg-white p-7 shadow-[0_30px_70px_rgba(10,20,32,0.35)] sm:p-9"
                role="dialog"
                aria-modal="true"
                aria-labelledby="status-dialog-title"
                aria-describedby="status-dialog-description"
            >
                <button
                    ref={closeButtonRef}
                    className="absolute right-5 top-5 grid size-10 place-items-center rounded-full border border-[#E9E5DD] text-[#576561] transition hover:border-[#C6A56B] hover:text-[#101F30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                >
                    <X aria-hidden="true" size={18} />
                </button>

                <span className="mb-5 grid size-12 place-items-center rounded-full bg-[#C6A56B]/15 text-[#9E7F46]">
                    <CircleAlert aria-hidden="true" size={23} />
                </span>
                <h2
                    className="pr-10 font-['Cormorant_Garamond',Georgia,serif] text-3xl font-semibold leading-tight text-[#101F30]"
                    id="status-dialog-title"
                >
                    {content.title}
                </h2>
                <p
                    className="mt-3 text-base leading-7 text-[#576561]"
                    id="status-dialog-description"
                >
                    {content.description}
                </p>
                <button
                    className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#101F30] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#182C43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                    type="button"
                    onClick={onClose}
                >
                    Continue browsing
                </button>
            </section>
        </div>
    );
}
