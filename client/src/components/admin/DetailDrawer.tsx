import React, { useState, useEffect } from "react";
import {
    X,
    ShieldCheck,
    FileText,
    ExternalLink,
    Award,
    Copy,
    Check,
    MapPin,
    Phone,
    Mail,
    AlertCircle,
    Wrench,
    CheckCircle2,
    UserPlus,
    Zap,
    Loader2,
    RefreshCw,
} from "lucide-react";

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

function CopyButton({
    value,
    label,
}: {
    value: string;
    label?: string;
}) {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        if (!value) return;
        navigator.clipboard?.writeText(value).catch(() => {});
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
    };

    return (
        <button
            type="button"
            onClick={handleCopy}
            title="Copy to clipboard"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43] text-[11px] font-semibold text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-white transition-colors shrink-0"
        >
            {copied ? (
                <Check className="w-3 h-3 text-[#16A34A]" />
            ) : (
                <Copy className="w-3 h-3" />
            )}
            {label && <span>{copied ? "Copied" : label}</span>}
        </button>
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
    onTopAction?: () => void;
    topActionLabel?: string;
    onPrimaryAction?: () => void;
    primaryActionLabel?: string;
    onSecondaryAction?: () => void;
    secondaryActionLabel?: string;
    loading?: boolean;
    error?: string | null;
    onRetry?: () => void;
}

const SECTION_TITLE_BY_TYPE: Record<string, string> = {
    request: "SERVICE DETAILS",
    kyc: "KYC VERIFICATION DETAILS",
    customer: "CUSTOMER ACCOUNT DETAILS",
    provider: "PROVIDER ACCOUNT DETAILS",
    booking: "BOOKING DETAILS",
    payment: "PAYMENT & SETTLEMENT DETAILS",
    manpower: "MANPOWER CONTRACT DETAILS",
    generic: "RECORD DETAILS",
};

const CONTACT_SUBTITLE_BY_TYPE: Record<string, string> = {
    request: "Customer Contact",
    customer: "Customer Account",
    provider: "Service Provider",
    kyc: "Provider Applicant",
    booking: "Client Contact",
    payment: "Account Holder",
    manpower: "Commercial Client",
    generic: "Primary Contact",
};

const HIDDEN_IN_DETAILS = new Set([
    "id",
    "offerId",
    "customerId",
    "providerId",
    "bookingId",
    "ref",
    "transactionId",
    "customer",
    "name",
    "fullName",
    "providerName",
    "customerPhone",
    "phone",
    "mobile",
    "customerEmail",
    "email",
    "location",
    "address",
    "description",
    "notes",
    "kycRemarks",
    "rejectionReason",
    "noMatchReason",
    "status",
    "matchingStatus",
    "bookingStatus",
    "urgency",
    "category",
    "kyc",
    "_raw",
]);

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "NX";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
    isOpen,
    title,
    subtitle,
    data,
    type = "generic",
    onClose,
    onTopAction,
    topActionLabel,
    onPrimaryAction,
    primaryActionLabel = "Approve & Save",
    onSecondaryAction,
    secondaryActionLabel = "Reject / Suspend",
    loading = false,
    error = null,
    onRetry,
}) => {
    if (!isOpen || !data) return null;

    const primaryId = String(
        data.offerId || data.bookingId || data.id || data.ref || "RECORD"
    );
    const statusValue = String(
        data.matchingStatus || data.status || data.bookingStatus || data.kyc || ""
    );
    const urgencyValue = data.urgency ? String(data.urgency) : "";
    const noteText =
        data.description ||
        data.notes ||
        data.rejectionReason ||
        data.noMatchReason ||
        (data.kycRemarks && data.kycRemarks !== "None" ? data.kycRemarks : "");
    const dueDate = data.date || data.submitted || data.scheduledDate || "";

    const locationText =
        data.location || data.address || data.serviceArea || "";

    const contactName = String(
        data.customer ||
            data.providerName ||
            data.fullName ||
            data.name ||
            "Entity Contact"
    );
    const contactPhone = String(
        data.customerPhone || data.mobile || data.phone || ""
    );
    const contactEmail = String(data.customerEmail || data.email || "");

    const idRecords: Array<{ label: string; value: string }> = [];
    if (data.offerId) idRecords.push({ label: "Offer ID", value: String(data.offerId) });
    else if (data.bookingId) idRecords.push({ label: "Booking ID", value: String(data.bookingId) });
    else if (data.id) idRecords.push({ label: "Record ID", value: String(data.id) });
    if (data.customerId) idRecords.push({ label: "Customer ID", value: String(data.customerId) });
    if (data.providerId) idRecords.push({ label: "Provider ID", value: String(data.providerId) });
    if (data.transactionId) idRecords.push({ label: "Transaction ID", value: String(data.transactionId) });

    const detailEntries = Object.entries(data).filter(([key, value]) => {
        if (HIDDEN_IN_DETAILS.has(key)) return false;
        if (value === null || value === undefined || value === "") return false;
        if (typeof value === "object") return false;
        return true;
    });

    const isPositiveStatus = [
        "VERIFIED",
        "APPROVED",
        "ACTIVE",
        "ACCEPTED",
        "COMPLETED",
        "PAID",
        "MATCHED",
    ].includes(statusValue.toUpperCase());

    const isNegativeStatus = [
        "REJECTED",
        "SUSPENDED",
        "CANCELLED",
        "FAILED",
        "EXPIRED",
    ].includes(statusValue.toUpperCase());

    return (
        <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
            <div
                onClick={onClose}
                className="absolute inset-0 bg-[#0A1420]/65 dark:bg-[#0A1420]/80 backdrop-blur-xs transition-opacity"
            />

            <div className="fixed inset-y-0 right-0 max-w-full flex pl-8">
                <div className="w-screen max-w-[27rem] bg-[#FAF8F5] dark:bg-[#0A1420] border-l border-[#E9E5DD] dark:border-[#1E344F] shadow-2xl flex flex-col justify-between transition-colors">
                    {/* Top Header */}
                    <div className="px-5 pt-4 pb-4 border-b border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30]">
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2.5 py-0.5 rounded-full bg-[#F2EFE9] dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#2A4565] font-mono text-[11px] font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {primaryId}
                                </span>
                                {urgencyValue && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] dark:bg-[#C6A56B]/20 border border-[#F59E0B]/30 text-[11px] font-bold text-[#92400E] dark:text-[#E0C797]">
                                        <Zap className="w-3 h-3" />
                                        <span>{urgencyValue}</span>
                                    </span>
                                )}
                                {statusValue && (
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                            isPositiveStatus
                                                ? "bg-[#DCFCE7] border-[#16A34A]/25 text-[#166534] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]"
                                                : isNegativeStatus
                                                  ? "bg-[#FEE2E2] border-[#DC2626]/25 text-[#991B1B] dark:bg-[#DC2626]/20 dark:text-[#F87171]"
                                                  : "bg-[#D1FAE5] border-[#059669]/25 text-[#065F46] dark:bg-[#C6A56B]/20 dark:text-[#E0C797]"
                                        }`}
                                    >
                                        {statusValue}
                                    </span>
                                )}
                            </div>
                            <button
                                onClick={onClose}
                                className="p-1.5 rounded-lg text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-[#F2EFE9] dark:hover:bg-[#182C43] transition-colors shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <h3 className="font-headline font-bold text-lg text-[#101F30] dark:text-[#F8F6F1] leading-snug">
                            {title}
                        </h3>
                        {subtitle && (
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                                {subtitle}
                            </p>
                        )}
                    </div>

                    {/* Drawer Body */}
                    <div className="p-4 overflow-y-auto space-y-3.5 text-xs text-[#101F30] dark:text-[#F8F6F1] flex-1">
                        {loading && (
                            <div className="p-3 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] flex items-center gap-2.5 text-xs font-medium text-[#576561] dark:text-[#B3C1BD]">
                                <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B] shrink-0" />
                                <span>Loading full details from server...</span>
                            </div>
                        )}

                        {error && (
                            <div
                                role="alert"
                                className="p-3 rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 flex items-center justify-between gap-2 text-xs text-red-700 dark:text-red-300"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span className="break-words">{error}</span>
                                </div>
                                {onRetry && (
                                    <button
                                        type="button"
                                        onClick={onRetry}
                                        disabled={loading}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#182C43] border border-red-200 dark:border-red-500/40 font-semibold text-red-700 dark:text-red-200 hover:bg-red-100/60 shrink-0 disabled:opacity-50"
                                    >
                                        <RefreshCw className="w-3 h-3" />
                                        <span>Retry</span>
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Callout Note Banner */}
                        {noteText && (
                            <div className="p-3.5 rounded-xl bg-[#FEF9E7] dark:bg-[#C6A56B]/10 border border-[#F3D999] dark:border-[#C6A56B]/30 space-y-1">
                                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#92400E] dark:text-[#E0C797]">
                                    <span className="inline-flex items-center gap-1">
                                        <AlertCircle className="w-3.5 h-3.5" />
                                        <span>
                                            {type === "request"
                                                ? "Customer Urgency Note"
                                                : "Remarks & Notes"}
                                        </span>
                                    </span>
                                    {dueDate && (
                                        <span className="font-mono normal-case font-semibold">
                                            {dueDate}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs font-semibold text-[#78350F] dark:text-[#F8F6F1] leading-relaxed">
                                    “{String(noteText)}”
                                </p>
                            </div>
                        )}

                        {/* KYC Document Preview Card */}
                        {type === "kyc" && (
                            <div className="p-3.5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] space-y-2.5">
                                <div className="flex items-center gap-2 font-bold text-[11px] uppercase tracking-wider text-[#101F30] dark:text-[#F8F6F1] border-b border-[#E9E5DD] dark:border-[#1E344F] pb-2">
                                    <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
                                    <span>Government ID Verification Dossier</span>
                                </div>
                                <div className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#182C43] border border-[#C6A56B]/30 space-y-1.5">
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
                                            {data.docNumber || "Verified Government ID"}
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
                                                <span>Professional Certificate</span>
                                            </div>
                                            <DocumentPreviewCard
                                                label="Trade / Professional Certificate"
                                                asset={data.professionalCertificate}
                                                emptyMessage="No professional certificate uploaded"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Primary Details Card */}
                        {detailEntries.length > 0 && (
                            <div className="rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] overflow-hidden">
                                <div className="px-4 py-2.5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD]">
                                        <Wrench className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                                        <span>
                                            {SECTION_TITLE_BY_TYPE[type] || "RECORD DETAILS"}
                                        </span>
                                    </span>
                                    {data.category && (
                                        <span className="px-2.5 py-0.5 rounded-full border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43] text-[11px] font-semibold text-[#101F30] dark:text-[#F8F6F1]">
                                            {String(data.category)}
                                        </span>
                                    )}
                                </div>
                                <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                                    {detailEntries.map(([key, value]) => {
                                        const textVal = String(value);
                                        const isUnset =
                                            textVal.toLowerCase() === "not specified" ||
                                            textVal.toLowerCase() === "none" ||
                                            textVal.toLowerCase() === "unassigned";
                                        return (
                                            <div
                                                key={key}
                                                className="px-4 py-2.5 flex justify-between items-center gap-3"
                                            >
                                                <span className="text-[#576561] dark:text-[#B3C1BD] capitalize font-medium">
                                                    {key.replace(/([A-Z])/g, " $1")}
                                                </span>
                                                {isUnset ? (
                                                    <span className="px-2.5 py-0.5 rounded-full bg-[#F2EFE9] dark:bg-[#182C43] text-[11px] font-semibold text-[#576561] dark:text-[#B3C1BD]">
                                                        {textVal}
                                                    </span>
                                                ) : (
                                                    <span className="font-bold text-right truncate max-w-[220px] text-[#101F30] dark:text-[#F8F6F1]">
                                                        {textVal}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Location Card */}
                        {locationText && (
                            <div className="rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] overflow-hidden">
                                <div className="px-4 py-2.5 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD]">
                                        <MapPin className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                                        <span>
                                            {type === "request"
                                                ? "DISPATCH LOCATION"
                                                : "LOCATION"}
                                        </span>
                                    </span>
                                    <CopyButton value={String(locationText)} label="Copy" />
                                </div>
                                <div className="px-4 py-3 space-y-1">
                                    <div className="font-bold text-xs text-[#101F30] dark:text-[#F8F6F1]">
                                        {String(locationText)}
                                    </div>
                                    <p className="text-[11px] text-[#83918D]">
                                        Verify landmark &amp; zone details before dispatch
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Contact Card */}
                        {(contactPhone || contactEmail) && (
                            <div className="rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] overflow-hidden">
                                <div className="px-4 py-3 border-b border-[#E9E5DD] dark:border-[#1E344F] flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full bg-[#065F46] text-white flex items-center justify-center font-bold text-xs shrink-0">
                                        {getInitials(contactName)}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-bold text-sm text-[#101F30] dark:text-[#F8F6F1] truncate">
                                            {contactName}
                                        </div>
                                        <div className="text-[11px] text-[#83918D]">
                                            {CONTACT_SUBTITLE_BY_TYPE[type] || "Contact"}
                                        </div>
                                    </div>
                                </div>
                                <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                                    {contactPhone && (
                                        <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                                            <div>
                                                <div className="text-[11px] text-[#83918D]">
                                                    Phone Number
                                                </div>
                                                <div className="font-mono font-bold text-xs text-[#101F30] dark:text-[#F8F6F1]">
                                                    {contactPhone}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <CopyButton value={contactPhone} />
                                                <a
                                                    href={`tel:${contactPhone}`}
                                                    title="Call"
                                                    className="p-1.5 rounded-md bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#166534] dark:text-[#4ADE80] hover:opacity-80"
                                                >
                                                    <Phone className="w-3.5 h-3.5" />
                                                </a>
                                            </div>
                                        </div>
                                    )}
                                    {contactEmail && (
                                        <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-[11px] text-[#83918D]">
                                                    Email Address
                                                </div>
                                                <div className="font-semibold text-xs text-[#101F30] dark:text-[#F8F6F1] truncate">
                                                    {contactEmail}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <CopyButton value={contactEmail} />
                                                <a
                                                    href={`mailto:${contactEmail}`}
                                                    title="Send Email"
                                                    className="p-1.5 rounded-md bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#166534] dark:text-[#4ADE80] hover:opacity-80"
                                                >
                                                    <Mail className="w-3.5 h-3.5" />
                                                </a>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Field Record IDs Card */}
                        {idRecords.length > 0 && (
                            <div className="rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] overflow-hidden">
                                <div className="px-4 py-2.5 border-b border-[#E9E5DD] dark:border-[#1E344F] text-[10px] font-extrabold uppercase tracking-wider text-[#576561] dark:text-[#B3C1BD]">
                                    FIELD RECORD IDS
                                </div>
                                <div className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                                    {idRecords.map((rec) => (
                                        <div
                                            key={rec.label}
                                            className="px-4 py-2.5 flex items-center justify-between gap-2"
                                        >
                                            <span className="text-[#576561] dark:text-[#B3C1BD] font-medium">
                                                {rec.label}
                                            </span>
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="font-mono font-bold text-xs text-[#101F30] dark:text-[#F8F6F1] truncate max-w-[190px]">
                                                    {rec.value}
                                                </span>
                                                <CopyButton value={rec.value} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Drawer Actions Footer */}
                    {(onTopAction || onPrimaryAction || onSecondaryAction) && (
                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] space-y-2.5">
                            {onTopAction && topActionLabel && (
                                <button
                                    type="button"
                                    onClick={onTopAction}
                                    className="w-full py-2.5 px-4 rounded-xl bg-[#065F46] hover:bg-[#047857] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-colors"
                                >
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>{topActionLabel}</span>
                                </button>
                            )}
                            {(onSecondaryAction || onPrimaryAction) && (
                                <div className="grid grid-cols-2 gap-2.5">
                                    {onSecondaryAction ? (
                                        <button
                                            type="button"
                                            onClick={onSecondaryAction}
                                            className="py-2.5 px-3 rounded-xl text-xs font-bold border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#DC2626]/20 transition-colors flex items-center justify-center gap-1.5"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                            <span>{secondaryActionLabel}</span>
                                        </button>
                                    ) : (
                                        <div />
                                    )}
                                    {onPrimaryAction && (
                                        <button
                                            type="button"
                                            onClick={onPrimaryAction}
                                            className="py-2.5 px-3 rounded-xl bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs font-bold shadow-xs transition-colors flex items-center justify-center gap-1.5"
                                        >
                                            <UserPlus className="w-3.5 h-3.5" />
                                            <span>{primaryActionLabel}</span>
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DetailDrawer;
