import React, { useState, useEffect } from "react";
import { X, ShieldCheck, FileText, ExternalLink, Award } from "lucide-react";
import { StatusBadge } from "./StatusBadge";

interface StoredDocumentAsset {
    publicId?: string;
    secureUrl?: string;
    resourceType?: string;
}

function isPdfOrRawDocument(asset?: StoredDocumentAsset | null): boolean {
    if (!asset) return false;
    if (asset.resourceType === "raw") return true;
    const urlPath = (asset.secureUrl || "").split(/[?#]/)[0].toLowerCase();
    return urlPath.endsWith(".pdf");
}

function DocumentPreviewCard({
    label,
    asset,
    emptyMessage,
}: {
    label: string;
    asset?: StoredDocumentAsset | null;
    emptyMessage: string;
}) {
    const [imgError, setImgError] = useState(false);

    useEffect(() => {
        setImgError(false);
    }, [asset?.secureUrl]);

    const url = asset?.secureUrl;
    if (!url) {
        return (
            <div className="mt-2 p-2.5 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-center text-[#576561] dark:text-[#B3C1BD] text-[11px] flex items-center justify-center gap-1.5">
                <FileText className="w-4 h-4 text-[#C6A56B] shrink-0" />
                <span>{emptyMessage}</span>
            </div>
        );
    }

    const isPdf = isPdfOrRawDocument(asset);

    return (
        <div className="mt-2 rounded-lg bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] overflow-hidden">
            <div className="px-3 py-2 bg-[#FAF8F5] dark:bg-[#142232] border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#101F30] dark:text-[#F8F6F1] truncate">
                    {label}
                </span>
                <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E7F46] dark:text-[#E0C797] hover:underline shrink-0"
                >
                    <span>Open Full View</span>
                    <ExternalLink className="w-3 h-3" />
                </a>
            </div>
            {isPdf || imgError ? (
                <div className="p-4 flex flex-col items-center justify-center gap-2 text-center">
                    <FileText className="w-8 h-8 text-[#C6A56B]" />
                    <p className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                        {isPdf
                            ? "PDF / Document file uploaded by provider."
                            : "Preview unavailable inline. Open full view to inspect."}
                    </p>
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] text-[11px] font-semibold hover:opacity-90 transition-opacity"
                    >
                        <span>View Document</span>
                        <ExternalLink className="w-3 h-3" />
                    </a>
                </div>
            ) : (
                <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-2 bg-[#FAF8F5]/50 dark:bg-[#0A1420]/50"
                    title="Click to open full-resolution document in a new tab"
                >
                    <img
                        src={url}
                        alt={label}
                        onError={() => setImgError(true)}
                        className="w-full max-h-60 object-contain rounded border border-[#E9E5DD]/60 dark:border-[#1E344F] bg-white dark:bg-[#0A1420]"
                    />
                </a>
            )}
        </div>
    );
}

interface DetailDrawerProps {
    isOpen: boolean;
    title: string;
    subtitle?: string;
    data: Record<string, any> | null;
    type?:
        | "customer"
        | "provider"
        | "kyc"
        | "booking"
        | "manpower"
        | "payment"
        | "request"
        | "generic";
    onClose: () => void;
    onPrimaryAction?: () => void;
    primaryActionLabel?: string;
    onSecondaryAction?: () => void;
    secondaryActionLabel?: string;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
    isOpen,
    title,
    subtitle,
    data,
    type = "generic",
    onClose,
    onPrimaryAction,
    primaryActionLabel = "Approve & Save",
    onSecondaryAction,
    secondaryActionLabel = "Reject / Suspend",
}) => {
    if (!isOpen || !data) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
            {/* Backdrop */}
            <div
                onClick={onClose}
                className="absolute inset-0 bg-[#0A1420]/65 dark:bg-[#0A1420]/80 backdrop-blur-xs transition-opacity"
            />

            <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
                <div className="w-screen max-w-md bg-white dark:bg-[#101F30] border-l border-[#E9E5DD] dark:border-[#1E344F] shadow-xl flex flex-col justify-between transition-colors">
                    {/* Drawer Header */}
                    <div className="p-5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between bg-[#FAF8F5] dark:bg-[#0A1420]">
                        <div>
                            <h3 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1] truncate">
                                {title}
                            </h3>
                            {subtitle && (
                                <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                        <button
                            onClick={onClose}
                            className="p-1 rounded-lg text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Drawer Body */}
                    <div className="p-6 overflow-y-auto space-y-5 text-xs text-[#101F30] dark:text-[#F8F6F1] flex-1">
                        {/* Header Badge Card */}
                        <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="font-mono font-semibold text-xs text-[#9E7F46] dark:text-[#E0C797]">
                                    {data.id || data.ref || "RECORD"}
                                </span>
                                {data.status && (
                                    <StatusBadge status={data.status} />
                                )}
                                {data.kyc && <StatusBadge status={data.kyc} />}
                                {data.bookingStatus && (
                                    <StatusBadge status={data.bookingStatus} />
                                )}
                            </div>
                            <div className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                {data.name ||
                                    data.customer ||
                                    data.providerName ||
                                    data.category ||
                                    "Entity Information"}
                            </div>
                        </div>

                        {/* Simulated KYC Document Preview Card if KYC */}
                        {type === "kyc" && (
                            <div className="p-4 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#142232] space-y-3">
                                <div className="flex items-center gap-2 font-semibold text-[#101F30] dark:text-[#F8F6F1] border-b border-[#E9E5DD] dark:border-[#1E344F] pb-2">
                                    <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
                                    <span>
                                        Government ID Verification Dossier
                                    </span>
                                </div>
                                <div className="p-3 rounded-lg bg-[#FAF8F5] dark:bg-[#182C43] border border-[#C6A56B]/30 space-y-2">
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-[#576561] dark:text-[#B3C1BD]">
                                            Document Type:
                                        </span>
                                        <span className="font-bold text-[#9E7F46] dark:text-[#E0C797]">
                                            {data.docType || "Aadhaar Card"}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-[#576561] dark:text-[#B3C1BD]">
                                            Document Ref:
                                        </span>
                                        <span className="font-mono font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                            {data.docNumber || "XXXX-XXXX-8921"}
                                        </span>
                                    </div>
                                    <DocumentPreviewCard
                                        label={
                                            data.docType
                                                ? `${data.docType} (Uploaded Identity Document)`
                                                : "Uploaded Identity Document"
                                        }
                                        asset={data.identityDocument}
                                        emptyMessage="No identity document uploaded yet"
                                    />
                                    {data.professionalCertificate?.secureUrl && (
                                        <div className="pt-1">
                                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#576561] dark:text-[#B3C1BD] mb-1">
                                                <Award className="w-3.5 h-3.5 text-[#C6A56B]" />
                                                <span>
                                                    Professional Certificate
                                                </span>
                                            </div>
                                            <DocumentPreviewCard
                                                label="Trade / Professional Certificate"
                                                asset={
                                                    data.professionalCertificate
                                                }
                                                emptyMessage="No professional certificate uploaded"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Key Value Metadata Table */}
                        <div className="space-y-3">
                            <h4 className="font-headline font-semibold text-xs text-[#83918D] uppercase tracking-wider">
                                Field Records
                            </h4>
                            <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F] border border-[#E9E5DD] dark:border-[#1E344F] rounded-xl overflow-hidden bg-white dark:bg-[#101F30]">
                                {Object.entries(data).map(([key, value]) => {
                                    if (
                                        typeof value === "object" ||
                                        key === "id"
                                    )
                                        return null;
                                    return (
                                        <div
                                            key={key}
                                            className="p-3 flex justify-between items-center gap-2 hover:bg-[#FAF8F5] dark:hover:bg-[#182C43]/50"
                                        >
                                            <span className="text-[#576561] dark:text-[#B3C1BD] capitalize font-medium">
                                                {key.replace(/([A-Z])/g, " $1")}
                                            </span>
                                            <span className="font-semibold text-right truncate max-w-[220px] text-[#101F30] dark:text-[#F8F6F1]">
                                                {String(value)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Local Notes Section */}
                        <div className="p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] space-y-1.5">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#83918D] block">
                                Administrative Telemetry Note
                            </span>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] leading-relaxed">
                                All status modifications, assignments, and
                                approvals are cryptographically stamped into the
                                immutable operational audit log.
                            </p>
                        </div>
                    </div>

                    {/* Drawer Actions Footer */}
                    <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                        {onSecondaryAction && (
                            <button
                                onClick={onSecondaryAction}
                                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/20 transition-colors"
                            >
                                {secondaryActionLabel}
                            </button>
                        )}
                        {onPrimaryAction && (
                            <button
                                onClick={onPrimaryAction}
                                className="px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs font-semibold shadow-xs transition-colors"
                            >
                                {primaryActionLabel}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DetailDrawer;
