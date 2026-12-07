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
            <div className="mt-2 p-2.5 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-center text-[#6B675E] dark:text-[#94A3B8] text-[11px] flex items-center justify-center gap-1.5">
                <FileText className="w-4 h-4 text-[#B69348] shrink-0" />
                <span>{emptyMessage}</span>
            </div>
        );
    }

    const isPdf = isPdfOrRawDocument(asset);

    return (
        <div className="mt-2 rounded-xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] overflow-hidden">
            <div className="px-3 py-2 bg-[#FAF8F4] dark:bg-[#142232] border-b border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                    {label}
                </span>
                <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E7F46] dark:text-[#E2B94B] hover:underline shrink-0"
                >
                    <span>Open Full View</span>
                    <ExternalLink className="w-3 h-3" />
                </a>
            </div>
            {isPdf || imgError ? (
                <div className="p-4 flex flex-col items-center justify-center gap-2 text-center">
                    <FileText className="w-8 h-8 text-[#B69348]" />
                    <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                        {isPdf
                            ? "PDF / Document file uploaded by provider."
                            : "Preview unavailable inline. Open full view to inspect."}
                    </p>
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] text-white dark:text-[#0B111A] text-[11px] font-semibold hover:opacity-90 transition-opacity"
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
                    className="block p-2 bg-[#FAF8F4]/50 dark:bg-[#0B111A]/50"
                    title="Click to open full-resolution document in a new tab"
                >
                    <img
                        src={url}
                        alt={label}
                        onError={() => setImgError(true)}
                        className="w-full max-h-60 object-contain rounded border border-[#EAE6DC]/60 dark:border-[#1E293B] bg-white dark:bg-[#0B111A]"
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
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#192336] text-[11px] font-semibold text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-white transition-colors shrink-0"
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
                className="absolute inset-0 bg-[#1C1B18]/55 backdrop-blur-xs transition-opacity"
            />

            <div className="fixed inset-y-0 right-0 max-w-full flex pl-8">
                <div className="w-screen max-w-[27rem] bg-[#FAF8F4] dark:bg-[#0B111A] border-l border-[#EAE6DC] dark:border-[#1E293B] shadow-2xl flex flex-col justify-between transition-colors">
                    {/* Top Header */}
                    <div className="px-5 pt-4 pb-4 border-b border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29]">
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2.5 py-0.5 rounded-full bg-[#F2EFE9] dark:bg-[#192336] border border-[#EAE6DC] dark:border-[#3A3730] font-mono text-[11px] font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                    {primaryId}
                                </span>
                                {urgencyValue && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] dark:bg-[#D4AF37]/20 border border-[#F59E0B]/30 dark:border-[#D4AF37]/35 text-[10.5px] font-bold text-[#92400E] dark:text-[#E2B94B]">
                                        <Zap className="w-3 h-3" />
                                        <span>{urgencyValue}</span>
                                    </span>
                                )}
                                {statusValue && (
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                                            isPositiveStatus
                                                ? "bg-[#E6F4EC] border-[#CBEAD7] text-[#16A34A] dark:bg-[#16A34A]/20 dark:border-[#16A34A]/30 dark:text-[#4ADE80]"
                                                : isNegativeStatus
                                                  ? "bg-[#FEECEC] border-[#FACACA] text-[#DC2626] dark:bg-[#DC2626]/20 dark:border-[#DC2626]/30 dark:text-[#F87171]"
                                                  : "bg-[#FAF1DA] border-[#EDE0C2] text-[#9E7F46] dark:bg-[#D4AF37]/20 dark:border-[#D4AF37]/35 dark:text-[#E2B94B]"
                                        }`}
                                    >
                                        {statusValue}
                                    </span>
                                )}
                            </div>
                            <button
                                onClick={onClose}
                                className="p-1.5 rounded-lg text-[#6B675E] dark:text-[#94A3B8] hover:text-[#1C1B18] dark:hover:text-[#F8F6F1] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <h3 className="font-bold tracking-tight text-lg text-[#1C1B18] dark:text-[#F8FAFC] leading-snug">
                            {title}
                        </h3>
                        {subtitle && (
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                                {subtitle}
                            </p>
                        )}
                    </div>

                    {/* Drawer Body */}
                    <div className="p-4 overflow-y-auto space-y-3.5 text-xs text-[#1C1B18] dark:text-[#F8FAFC] flex-1">
                        {/* Callout Note Banner */}
                        {noteText && (
                            <div className="p-3.5 rounded-2xl bg-[#FEF9E7] dark:bg-[#D4AF37]/20 border border-[#F3D999] dark:border-[#D4AF37]/35 space-y-1">
                                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#9E7F46] dark:text-[#E2B94B]">
                                    <span className="inline-flex items-center gap-1">
                                        <AlertCircle className="w-3.5 h-3.5" />
                                        <span>
                                            {type === "request"
                                                ? "Customer Urgency Note"
                                                : "Remarks & Notes"}
                                        </span>
                                    </span>
                                    {dueDate && (
                                        <span className="tabular-nums normal-case font-semibold">
                                            {dueDate}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs font-semibold text-[#78350F] dark:text-[#F8FAFC] leading-relaxed">
                                    “{String(noteText)}”
                                </p>
                            </div>
                        )}

                        {/* KYC Document Preview Card */}
                        {type === "kyc" && (
                            <div className="p-3.5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] space-y-2.5">
                                <div className="flex items-center gap-2 font-bold text-[11px] uppercase tracking-wider text-[#1C1B18] dark:text-[#F8FAFC] border-b border-[#EAE6DC] dark:border-[#1E293B] pb-2">
                                    <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
                                    <span>Government ID Verification Details</span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] space-y-1.5">
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-[#6B675E] dark:text-[#94A3B8]">
                                            Document Type:
                                        </span>
                                        <span className="font-bold text-[#9E7F46] dark:text-[#E2B94B]">
                                            {data.docType || "Aadhaar Card"}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-[#6B675E] dark:text-[#94A3B8]">
                                            Document Ref:
                                        </span>
                                        <span className="font-mono font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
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
                                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B675E] dark:text-[#94A3B8] mb-1">
                                                <Award className="w-3.5 h-3.5 text-[#B69348]" />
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
                            <div className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] overflow-hidden">
                                <div className="px-4 py-2.5 border-b border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                        <Wrench className="w-3.5 h-3.5 text-[#B69348]" />
                                        <span>
                                            {SECTION_TITLE_BY_TYPE[type] || "RECORD DETAILS"}
                                        </span>
                                    </span>
                                    {data.category && (
                                        <span className="px-2.5 py-0.5 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[11px] font-semibold text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {String(data.category)}
                                        </span>
                                    )}
                                </div>
                                <div className="divide-y divide-[#EAE6DC] dark:divide-[#1E293B]">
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
                                                <span className="text-[#6B675E] dark:text-[#94A3B8] capitalize font-medium">
                                                    {key.replace(/([A-Z])/g, " $1")}
                                                </span>
                                                {isUnset ? (
                                                    <span className="px-2.5 py-0.5 rounded-full bg-[#F2EFE9] dark:bg-[#192336] text-[11px] font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                                                        {textVal}
                                                    </span>
                                                ) : (
                                                    <span className="font-bold text-right truncate max-w-[220px] text-[#1C1B18] dark:text-[#F8FAFC]">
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
                            <div className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] overflow-hidden">
                                <div className="px-4 py-2.5 border-b border-[#EAE6DC] dark:border-[#1E293B] flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                        <MapPin className="w-3.5 h-3.5 text-[#B69348]" />
                                        <span>
                                            {type === "request"
                                                ? "DISPATCH LOCATION"
                                                : "LOCATION"}
                                        </span>
                                    </span>
                                    <CopyButton value={String(locationText)} label="Copy" />
                                </div>
                                <div className="px-4 py-3 space-y-1">
                                    <div className="font-bold text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {String(locationText)}
                                    </div>
                                    <p className="text-[11px] text-[#8C877E] dark:text-[#94A3B8]">
                                        Verify landmark &amp; zone details before dispatch
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Contact Card */}
                        {(contactPhone || contactEmail) && (
                            <div className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] overflow-hidden">
                                <div className="px-4 py-3 border-b border-[#EAE6DC] dark:border-[#1E293B] flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-[#1C1B18] dark:bg-[#D4AF37] text-white dark:text-[#0B111A] flex items-center justify-center font-bold text-xs shrink-0">
                                        {getInitials(contactName)}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-bold text-sm text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                            {contactName}
                                        </div>
                                        <div className="text-[11px] text-[#8C877E] dark:text-[#94A3B8]">
                                            {CONTACT_SUBTITLE_BY_TYPE[type] || "Contact"}
                                        </div>
                                    </div>
                                </div>
                                <div className="divide-y divide-[#EAE6DC] dark:divide-[#1E293B]">
                                    {contactPhone && (
                                        <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                                            <div>
                                                <div className="text-[11px] text-[#8C877E] dark:text-[#94A3B8]">
                                                    Phone Number
                                                </div>
                                                <div className="font-semibold tabular-nums text-xs text-[#1C1B18] dark:text-[#F8FAFC]">
                                                    {contactPhone}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <CopyButton value={contactPhone} />
                                                <a
                                                    href={`tel:${contactPhone}`}
                                                    title="Call"
                                                    className="p-1.5 rounded-lg bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] hover:opacity-80"
                                                >
                                                    <Phone className="w-3.5 h-3.5" />
                                                </a>
                                            </div>
                                        </div>
                                    )}
                                    {contactEmail && (
                                        <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-[11px] text-[#8C877E] dark:text-[#94A3B8]">
                                                    Email Address
                                                </div>
                                                <div className="font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                                    {contactEmail}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <CopyButton value={contactEmail} />
                                                <a
                                                    href={`mailto:${contactEmail}`}
                                                    title="Send Email"
                                                    className="p-1.5 rounded-lg bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] hover:opacity-80"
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
                            <div className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] overflow-hidden">
                                <div className="px-4 py-2.5 border-b border-[#EAE6DC] dark:border-[#1E293B] text-[10px] font-bold uppercase tracking-wider text-[#6B675E] dark:text-[#94A3B8]">
                                    FIELD RECORD IDS
                                </div>
                                <div className="divide-y divide-[#EAE6DC] dark:divide-[#1E293B]">
                                    {idRecords.map((rec) => (
                                        <div
                                            key={rec.label}
                                            className="px-4 py-2.5 flex items-center justify-between gap-2"
                                        >
                                            <span className="text-[#6B675E] dark:text-[#94A3B8] font-medium">
                                                {rec.label}
                                            </span>
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="font-semibold tabular-nums text-xs text-[#9E7F46] dark:text-[#E2B94B] truncate max-w-[190px]">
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
                        <div className="p-4 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] space-y-2.5">
                            {onTopAction && topActionLabel && (
                                <button
                                    type="button"
                                    onClick={onTopAction}
                                    className="w-full py-2.5 px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] dark:bg-[#16A34A] dark:hover:bg-[#15803D] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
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
                                            className="py-2.5 px-3 rounded-xl text-xs font-semibold border border-[#FACACA] dark:border-[#DC2626]/30 bg-white dark:bg-[#0B111A] text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEECEC] dark:hover:bg-[#DC2626]/20 transition-colors flex items-center justify-center gap-1.5"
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
                                            className="py-2.5 px-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-1.5"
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
