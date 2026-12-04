import React, { useState, useEffect } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
import {
    Star,
    CheckCircle2,
    MessageSquare,
} from "lucide-react";
import {
    getProviderReviews,
    type ReviewItem,
} from "../../features/provider/providerApi";
import { INITIAL_REVIEWS } from "../../features/provider/mockProviderData";

export const ReviewsRatingsPage: React.FC = () => {
    const [reviews, setReviews] = useState<ReviewItem[]>(INITIAL_REVIEWS);
    const [replyingId, setReplyingId] = useState<string | null>(null);
    const [replyText, setReplyText] = useState("");

    useEffect(() => {
        getProviderReviews().then(setReviews);
    }, []);

    const handleSendReply = (reviewId: string) => {
        if (!replyText.trim()) return;
        setReviews(
            reviews.map((r) =>
                r.id === reviewId ? { ...r, providerReply: replyText } : r
            )
        );
        setReplyingId(null);
        setReplyText("");
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#14231C] dark:text-[#F8FAFC]">
                        Customer Reviews & Quality Ratings
                    </h2>
                    <p className="text-xs text-[#68736D] dark:text-[#94A3B8]">
                        Feedback received from verified residential and commercial clients across Dinhata
                    </p>
                </div>
            </PortalHeaderBanner>

            {/* Scorecard Hero */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Aggregate Score */}
                <div className="p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] flex flex-col items-center justify-center text-center">
                    <div className="text-5xl font-bold tracking-tight tabular-nums text-[#14231C] dark:text-[#F8FAFC] flex items-baseline gap-1">
                        <span>4.88</span>
                        <span className="text-xl text-[#7A857F] dark:text-[#94A3B8] font-medium">/ 5</span>
                    </div>
                    <div className="flex items-center gap-1 my-2">
                        {[1, 2, 3, 4, 5].map((s) => (
                            <Star key={s} className="w-5 h-5 text-[#E59D1C] fill-[#E59D1C]" />
                        ))}
                    </div>
                    <p className="text-xs font-semibold text-[#68736D] dark:text-[#94A3B8]">Based on 142 Verified Service Jobs</p>
                </div>

                {/* Rating Distribution */}
                <div className="md:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#7A857F] dark:text-[#94A3B8] mb-3">
                        Rating Breakdown
                    </h3>

                    {[
                        { stars: "5 Stars", pct: "88%", count: 125 },
                        { stars: "4 Stars", pct: "10%", count: 14 },
                        { stars: "3 Stars", pct: "2%", count: 3 },
                        { stars: "2 Stars", pct: "0%", count: 0 },
                        { stars: "1 Star", pct: "0%", count: 0 },
                    ].map((row) => (
                        <div key={row.stars} className="flex items-center gap-3 text-xs">
                            <span className="w-16 font-semibold text-[#68736D] dark:text-[#94A3B8]">{row.stars}</span>
                            <div className="flex-1 h-2 rounded-full bg-[#EFECE4] dark:bg-[#1C273A] overflow-hidden">
                                <div
                                    className="h-full bg-[#E06236] rounded-full"
                                    style={{ width: row.pct }}
                                />
                            </div>
                            <span className="w-14 text-right tabular-nums text-[11px] text-[#68736D] dark:text-[#94A3B8]">
                                {row.count} ({row.pct})
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Reviews List */}
            <div className="space-y-4">
                {reviews.map((rev) => (
                    <div
                        key={rev.id}
                        className="p-5 rounded-2xl bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(17,49,34,0.03)] space-y-3"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                        {rev.customerName}
                                    </h4>
                                    {rev.verifiedBadge && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                            <CheckCircle2 className="w-3 h-3" /> Verified Client
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] text-[#E06236] font-semibold">
                                    {rev.service} • Ref: {rev.bookingId}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-0.5">
                                    {[...Array(rev.rating)].map((_, i) => (
                                        <Star key={i} className="w-4 h-4 text-[#E59D1C] fill-[#E59D1C]" />
                                    ))}
                                </div>
                                <span className="text-[11px] text-[#68736D] dark:text-[#94A3B8]">{rev.date}</span>
                            </div>
                        </div>

                        <p className="text-xs text-[#5F6D66] dark:text-[#CBD5E1] leading-relaxed">
                            "{rev.comment}"
                        </p>

                        {/* Provider Reply */}
                        {rev.providerReply ? (
                            <div className="p-3 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border-l-2 border-[#E06236] text-xs">
                                <span className="font-bold text-[#14231C] dark:text-[#F8FAFC] block mb-0.5">
                                    Your Reply:
                                </span>
                                <p className="text-[#5F6D66] dark:text-[#94A3B8]">{rev.providerReply}</p>
                            </div>
                        ) : replyingId === rev.id ? (
                            <div className="space-y-2 pt-2">
                                <textarea
                                    rows={2}
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    placeholder="Write a professional thank you or response…"
                                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E5E3DC] dark:border-[#1E293B] text-xs text-[#14231C] dark:text-[#F8FAFC] focus:outline-none focus:border-[#E06236]"
                                />
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleSendReply(rev.id)}
                                        className="px-4 py-1.5 rounded-xl bg-[#E06236] hover:bg-[#CA5329] text-white font-semibold text-xs transition-colors"
                                    >
                                        Post Reply
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setReplyingId(null)}
                                        className="px-3 py-1.5 rounded-xl text-xs text-[#68736D] dark:text-[#94A3B8]"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setReplyingId(rev.id)}
                                className="text-xs font-semibold text-[#E06236] hover:underline flex items-center gap-1"
                            >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>Reply to Customer</span>
                            </button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};
