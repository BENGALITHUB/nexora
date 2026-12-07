import React, { useEffect, useState, useCallback } from "react";
import {
    Image as ImageIcon,
    Search,
    RefreshCw,
    ExternalLink,
    X,
    MessageSquare,
    User,
    HardHat,
} from "lucide-react";
import {
    getAdminChatProofs,
    type AdminChatProofItem,
} from "../../features/admin/adminManagementApi";

export const ProofPage: React.FC = () => {
    const [proofs, setProofs] = useState<AdminChatProofItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [selectedProof, setSelectedProof] = useState<AdminChatProofItem | null>(null);

    const loadProofs = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const list = await getAdminChatProofs();
            setProofs(list);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load chat proofs."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadProofs();
    }, [loadProofs]);

    const query = search.trim().toLowerCase();
    const filtered = query
        ? proofs.filter(
              (p) =>
                  p.customerName.toLowerCase().includes(query) ||
                  p.providerName.toLowerCase().includes(query) ||
                  p.bookingId.toLowerCase().includes(query) ||
                  p.serviceName.toLowerCase().includes(query)
          )
        : proofs;

    return (
        <div className="space-y-6 font-['Manrope',system-ui,sans-serif]">
            {/* Top Header Banner */}
            <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Chat Transcript Proofs
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Full Customer–Provider chat photos archived to Cloudinary when the provider arrives at the customer's location
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#83918D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search customer, provider, BK-ID..."
                            className="pl-8 pr-3 py-1.5 w-60 rounded-lg bg-[#FAF8F5] dark:bg-[#1C1B18] dark:bg-[#D4AF37] border border-[#E9E5DD] dark:border-[#1E344F] text-xs text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadProofs()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#182C43] hover:bg-[#F2EFE9] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1]"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="p-4 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/20 border border-[#FECACA] dark:border-[#DC2626]/30 text-[#DC2626] dark:text-[#F87171] text-xs font-semibold">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="p-12 text-center rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#83918D]">
                    Fetching archived chat proofs from Cloudinary…
                </div>
            ) : filtered.length === 0 ? (
                <div className="p-12 text-center rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xs space-y-2">
                    <div className="w-10 h-10 mx-auto rounded-xl border border-[#C6A56B]/30 bg-[#C6A56B]/15 text-[#9E7F46] flex items-center justify-center">
                        <ImageIcon className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        No Chat Proofs Found
                    </h3>
                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] max-w-md mx-auto">
                        When a provider arrives at a customer's location, their full conversation is saved to Cloudinary and listed here.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((proof) => (
                        <article
                            key={proof.id}
                            className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 shadow-xs hover:border-[#C6A56B]/40 hover:shadow-sm transition-all flex flex-col justify-between gap-4"
                        >
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#FAF8F5] dark:bg-[#1C1B18] dark:bg-[#D4AF37] border border-[#E9E5DD] dark:border-[#1E344F] text-[#9E7F46] dark:text-[#E0C797]">
                                        {proof.bookingId}
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] border border-[#BBF7D0] dark:border-[#16A34A]/30">
                                        <MessageSquare className="w-3 h-3" />
                                        {proof.messageCount} msgs
                                    </span>
                                </div>

                                <h3 className="text-sm font-bold font-headline text-[#101F30] dark:text-[#F8F6F1] line-clamp-1">
                                    {proof.serviceName}
                                </h3>

                                <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#1C1B18] dark:bg-[#D4AF37] border border-[#E9E5DD] dark:border-[#1E344F] space-y-2 text-xs">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-[#576561] dark:text-[#83918D]">
                                            <User className="w-3.5 h-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                            Customer:
                                        </span>
                                        <span className="font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                            {proof.customerName}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-[#576561] dark:text-[#83918D]">
                                            <HardHat className="w-3.5 h-3.5 text-[#9E7F46] dark:text-[#E2B94B]" />
                                            Provider:
                                        </span>
                                        <span className="font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                            {proof.providerName}
                                        </span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setSelectedProof(proof)}
                                    className="w-full overflow-hidden rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#1C1B18] dark:bg-[#D4AF37] hover:border-[#C6A56B] transition-colors block text-left"
                                >
                                    <img
                                        src={proof.imageUrl}
                                        alt={`Chat proof for ${proof.bookingId} between ${proof.customerName} and ${proof.providerName}`}
                                        className="w-full h-40 object-cover object-top"
                                        loading="lazy"
                                    />
                                </button>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E9E5DD] dark:border-[#1E344F]">
                                <span className="text-[11px] text-[#83918D]">
                                    {new Date(proof.arrivedAt).toLocaleString("en-IN", {
                                        day: "2-digit",
                                        month: "short",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setSelectedProof(proof)}
                                    className="px-3 py-1.5 rounded-lg bg-[#C6A56B] hover:bg-[#9E7F46] text-white text-xs font-semibold transition-colors"
                                >
                                    View Full Chat Photo
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {/* Full Chat Photo Lightbox Modal */}
            {selectedProof && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18] dark:bg-[#D4AF37]/80 backdrop-blur-xs">
                    <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between gap-3 p-4 border-b border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#1C1B18] dark:bg-[#D4AF37]">
                            <div className="min-w-0">
                                <h3 className="text-sm sm:text-base font-bold font-headline text-[#101F30] dark:text-[#F8F6F1] truncate">
                                    {selectedProof.customerName} ↔ {selectedProof.providerName}
                                </h3>
                                <p className="text-xs text-[#576561] dark:text-[#83918D]">
                                    {selectedProof.bookingId} • {selectedProof.serviceName} •{" "}
                                    {selectedProof.messageCount} messages
                                </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <a
                                    href={selectedProof.imageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] hover:border-[#C6A56B]"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Open Original</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setSelectedProof(null)}
                                    className="p-1.5 rounded-lg text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1]"
                                    aria-label="Close proof modal"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-auto p-4 bg-[#F8F6F1] dark:bg-[#1C1B18] dark:bg-[#D4AF37] flex justify-center">
                            <img
                                src={selectedProof.imageUrl}
                                alt={`Full chat proof for ${selectedProof.bookingId}`}
                                className="max-w-full h-auto rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm self-start"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
