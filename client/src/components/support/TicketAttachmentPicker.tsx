import React, { useRef, useState } from "react";
import {
    ExternalLink,
    FileText,
    Image as ImageIcon,
    Paperclip,
    X,
} from "lucide-react";

export type SupportAttachment = {
    publicId: string;
    secureUrl: string;
    resourceType: string;
    format?: string;
    originalName?: string;
    mimeType?: string;
    bytes?: number;
};

const MAX_FILES = 3;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function formatFileSize(bytes?: number): string {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

type TicketAttachmentPickerProps = {
    id: string;
    files: File[];
    onChange: (files: File[]) => void;
    label?: string;
    compact?: boolean;
};

export const TicketAttachmentPicker: React.FC<TicketAttachmentPickerProps> = ({
    id,
    files,
    onChange,
    label = "Attach Files (Optional)",
    compact = false,
}) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [fileError, setFileError] = useState<string | null>(null);

    const handleFilesSelected = (selectedList: FileList | null) => {
        if (!selectedList || selectedList.length === 0) return;
        setFileError(null);

        const nextFiles = [...files];
        for (const file of Array.from(selectedList)) {
            if (nextFiles.length >= MAX_FILES) {
                setFileError(`You can attach up to ${MAX_FILES} files per submission.`);
                break;
            }
            if (!ALLOWED_MIME_TYPES.has(file.type)) {
                setFileError(
                    `"${file.name}" is not supported. Allowed: JPEG, PNG, WebP, GIF, SVG, PDF, DOC, DOCX.`
                );
                continue;
            }
            if (file.size > MAX_FILE_SIZE_BYTES) {
                setFileError(`"${file.name}" exceeds the 5 MB limit.`);
                continue;
            }
            const alreadyAdded = nextFiles.some(
                (f) => f.name === file.name && f.size === file.size
            );
            if (!alreadyAdded) {
                nextFiles.push(file);
            }
        }

        onChange(nextFiles);
        if (inputRef.current) {
            inputRef.current.value = "";
        }
    };

    const removeFile = (index: number) => {
        setFileError(null);
        onChange(files.filter((_, i) => i !== index));
    };

    return (
        <div className="space-y-2">
            {!compact && (
                <label
                    htmlFor={id}
                    className="block text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wider"
                >
                    {label}
                </label>
            )}

            <div className="relative flex flex-wrap items-center gap-2.5">
                <input
                    ref={inputRef}
                    id={id}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,application/pdf,.doc,.docx"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                    className="sr-only left-0 top-0"
                />
                <label
                    htmlFor={id}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#C6A56B]/60 bg-[#F8F6F1] dark:bg-[#0A1420] px-3.5 py-2 text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] transition hover:border-[#C6A56B] hover:bg-[#C6A56B]/10"
                >
                    <Paperclip className="w-3.5 h-3.5 text-[#C6A56B]" />
                    <span>
                        {files.length > 0
                            ? `Add More Files (${files.length}/${MAX_FILES})`
                            : "Attach Screenshots / Documents"}
                    </span>
                </label>
                {!compact && (
                    <span className="text-[11px] text-[#83918D]">
                        Images, PDF, or Word docs (max {MAX_FILES} files, 5 MB each)
                    </span>
                )}
            </div>

            {fileError && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400" role="alert">
                    {fileError}
                </p>
            )}

            {files.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                    {files.map((file, idx) => (
                        <li
                            key={`${file.name}-${file.size}-${idx}`}
                            className="inline-flex items-center gap-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#F8F6F1] dark:bg-[#0A1420] px-2.5 py-1.5 text-[11px] font-semibold text-[#101F30] dark:text-[#F8F6F1]"
                        >
                            {file.type.startsWith("image/") ? (
                                <ImageIcon className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                            ) : (
                                <FileText className="w-3.5 h-3.5 text-[#C6A56B] shrink-0" />
                            )}
                            <span className="max-w-[180px] truncate">{file.name}</span>
                            <span className="text-[#83918D]">{formatFileSize(file.size)}</span>
                            <button
                                type="button"
                                onClick={() => removeFile(idx)}
                                aria-label={`Remove ${file.name}`}
                                className="rounded p-0.5 text-[#83918D] hover:text-rose-600 dark:hover:text-rose-400"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export const TicketAttachmentsList: React.FC<{
    attachments?: SupportAttachment[];
}> = ({ attachments }) => {
    if (!attachments || attachments.length === 0) return null;

    return (
        <div className="space-y-1.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#83918D]">
                Attached Files ({attachments.length})
            </span>
            <div className="flex flex-wrap gap-2">
                {attachments.map((att, index) => {
                    const isImage =
                        att.resourceType === "image" ||
                        att.mimeType?.startsWith("image/");
                    const name = att.originalName || `Attachment ${index + 1}`;
                    return (
                        <a
                            key={`${att.publicId || att.secureUrl}-${index}`}
                            href={att.secureUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="group inline-flex items-center gap-2 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] px-2.5 py-1.5 text-[11px] font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B] transition"
                        >
                            {isImage ? (
                                <img
                                    src={att.secureUrl}
                                    alt={name}
                                    className="size-6 rounded object-cover border border-[#E9E5DD] dark:border-[#1E344F]"
                                />
                            ) : (
                                <FileText className="w-4 h-4 text-[#C6A56B] shrink-0" />
                            )}
                            <span className="max-w-[160px] truncate">{name}</span>
                            <ExternalLink className="w-3 h-3 text-[#83918D] group-hover:text-[#C6A56B] shrink-0" />
                        </a>
                    );
                })}
            </div>
        </div>
    );
};
