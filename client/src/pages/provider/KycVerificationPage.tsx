import React, { useState } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import { useOutletContext } from "react-router-dom";
import {
    ShieldCheck,
    FileText,
    Building,
    Clock,
    Send,
} from "lucide-react";
import {
    submitProviderKyc,
    type ProviderProfileData,
} from "../../features/provider/providerApi";

interface OutletContextType {
    profile: ProviderProfileData;
    setProfile: React.Dispatch<React.SetStateAction<ProviderProfileData>>;
    showToast: (msg: string) => void;
    refreshData: () => Promise<void>;
}

export const KycVerificationPage: React.FC = () => {
    const { profile, showToast, refreshData } = useOutletContext<OutletContextType>();

    const pp = profile.providerProfile;
    const [docType, setDocType] = useState(pp.identityDocumentType || "Aadhaar Card");
    const [panNumber, setPanNumber] = useState("ABCDE1234F");
    const [bankAccountName, setBankAccountName] = useState(pp.bankAccountName || profile.fullName);
    const [bankAccountNumber, setBankAccountNumber] = useState(`98765432${pp.bankAccountLast4}`);
    const [bankIfsc, setBankIfsc] = useState(pp.bankIfsc || "SBIN0000068");
    const [bankName, setBankName] = useState(pp.bankName || "State Bank of India (Dinhata Branch)");
    const [remarks, setRemarks] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const isVerified = pp.kycStatus === "verified";

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await submitProviderKyc({
                identityDocumentType: docType,
                panNumber,
                bankAccountName,
                bankAccountNumber,
                bankIfsc,
                bankName,
                remarks: remarks || "Updated documents for verification",
            });
            showToast(res.message);
            await refreshData();
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5 w-full">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        KYC Verification & Identity Details
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                        Government ID audit and registered bank account credentials for automated IMPS disbursements
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Current Status Hero Banner */}
            <div
                className={`p-6 rounded-2xl border transition-all ${
                    isVerified
                        ? "bg-emerald-500/10 dark:bg-emerald-950/20 border-emerald-500/30"
                        : "bg-amber-500/10 dark:bg-amber-950/20 border-amber-500/30"
                }`}
            >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            {isVerified ? (
                                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                                <Clock className="w-5 h-5 text-amber-500 animate-spin" />
                            )}
                            <h3 className="text-base font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                Status: {isVerified ? "VERIFIED & APPROVED" : "KYC UNDER REVIEW / PENDING"}
                            </h3>
                        </div>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] max-w-xl">
                            {isVerified
                                ? "Your KYC profile is fully authenticated by the Cooch Behar regional desk. You are cleared for live customer dispatches."
                                : "Your submitted documents are in the regional verification queue. Confirmation email sent via Google SMTP."}
                        </p>
                        {pp.kycRemarks && (
                            <p className="text-xs text-[#9E7F46] font-semibold mt-1">
                                Officer Remarks: "{pp.kycRemarks}"
                            </p>
                        )}
                    </div>

                    <div className="shrink-0 text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                        Verification ID: <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC]">KYC-DIN-2026</span>
                    </div>
                </div>
            </div>

            {/* Identity & PAN Verification */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Government Identity Documents
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Primary Identity Document Type
                        </label>
                        <select
                            value={docType}
                            onChange={(e) => setDocType(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        >
                            <option value="Aadhaar Card">Aadhaar Card (UIDAI)</option>
                            <option value="Voter ID">Voter ID (Election Commission)</option>
                            <option value="Driving License">Driving License (West Bengal Motor Vehicles)</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Permanent Account Number (PAN)
                        </label>
                        <input
                            type="text"
                            required
                            maxLength={10}
                            value={panNumber}
                            onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-mono font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>
                </div>
            </div>

            {/* Bank Disbursement Account */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] flex items-center justify-center shrink-0">
                        <Building className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        Direct Bank Account for Payouts (IMPS)
                    </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Account Holder Name (As per Bank)
                        </label>
                        <input
                            type="text"
                            required
                            value={bankAccountName}
                            onChange={(e) => setBankAccountName(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Bank Account Number
                        </label>
                        <input
                            type="text"
                            required
                            value={bankAccountNumber}
                            onChange={(e) => setBankAccountNumber(e.target.value.replace(/[^0-9]/g, ""))}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-mono font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            IFSC Code
                        </label>
                        <input
                            type="text"
                            required
                            maxLength={11}
                            value={bankIfsc}
                            onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-mono font-bold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Bank & Branch Name
                        </label>
                        <input
                            type="text"
                            required
                            value={bankName}
                            onChange={(e) => setBankName(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>

                    <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#6B675E] dark:text-[#94A3B8] mb-1 uppercase">
                            Notes / Resubmission Remarks for Verification Officer
                        </label>
                        <textarea
                            rows={2}
                            value={remarks}
                            onChange={(e) => setRemarks(e.target.value)}
                            placeholder="e.g. Attaching updated SBI passbook with clear IFSC stamp."
                            className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#1C1B18] dark:text-[#F8FAFC] focus:outline-none focus:border-[#B89A56]"
                        />
                    </div>
                </div>
            </div>

            {/* Submit Action */}
            <div className="flex items-center justify-between pt-2">
                <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                    Submitting changes triggers a real-time status email via Google SMTP.
                </p>

                <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-sm"
                >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? "Submitting Details…" : "Submit Updated KYC Details"}</span>
                </button>
            </div>
        </form>
    );
};
