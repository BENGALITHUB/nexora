import React, { useState, useEffect } from "react";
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
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    Customer Reviews & Quality Ratings
                </h2>
                <p className="text-xs text-[#83918D]">
                    Feedback received from verified residential and commercial clients across Dinhata
                </p>
            </div>

            {/* Scorecard Hero */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Aggregate Score */}
                <div className="p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm flex flex-col items-center justify-center text-center">
                    <div className="text-5xl font-black text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-1">
                        <span>4.88</span>
                        <span className="text-2xl text-[#83918D] font-normal">/ 5</span>
                    </div>
                    <div className="flex items-center gap-1 my-2">
                        {[1, 2, 3, 4, 5].map((s) => (
                            <Star key={s} className="w-5 h-5 text-amber-500 fill-amber-500" />
                        ))}
                    </div>
                    <p className="text-xs font-bold text-[#83918D]">Based on 142 Verified Service Jobs</p>
                </div>

                {/* Rating Distribution */}
                <div className="md:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#83918D] mb-3">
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
                            <span className="w-16 font-semibold text-[#83918D]">{row.stars}</span>
                            <div className="flex-1 h-2 rounded-full bg-[#E9E5DD] dark:bg-[#1E344F] overflow-hidden">
                                <div
                                    className="h-full bg-[#C6A56B] rounded-full"
                                    style={{ width: row.pct }}
                                />
                            </div>
                            <span className="w-12 text-right font-mono text-[11px] text-[#83918D]">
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
                        className="p-5 rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm space-y-3"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {rev.customerName}
                                    </h4>
                                    {rev.verifiedBadge && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                            <CheckCircle2 className="w-3 h-3" /> Verified Client
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] text-[#C6A56B] font-semibold">
                                    {rev.service} • Ref: {rev.bookingId}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-0.5">
                                    {[...Array(rev.rating)].map((_, i) => (
                                        <Star key={i} className="w-4 h-4 text-amber-500 fill-amber-500" />
                                    ))}
                                </div>
                                <span className="text-[11px] text-[#83918D]">{rev.date}</span>
                            </div>
                        </div>

                        <p className="text-xs text-[#576561] dark:text-[#B3C1BD] leading-relaxed">
                            "{rev.comment}"
                        </p>

                        {/* Provider Reply */}
                        {rev.providerReply ? (
                            <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border-l-2 border-[#C6A56B] text-xs">
                                <span className="font-bold text-[#101F30] dark:text-[#F8F6F1] block mb-0.5">
                                    Your Reply:
                                </span>
                                <p className="text-[#576561] dark:text-[#83918D]">{rev.providerReply}</p>
                            </div>
                        ) : replyingId === rev.id ? (
                            <div className="space-y-2 pt-2">
                                <textarea
                                    rows={2}
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    placeholder="Write a professional thank you or response…"
                                    className="w-full px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs focus:outline-none focus:border-[#C6A56B]"
                                />
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleSendReply(rev.id)}
                                        className="px-3 py-1.5 rounded-lg bg-[#C6A56B] text-[#0A1420] font-bold text-xs"
                                    >
                                        Post Reply
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setReplyingId(null)}
                                        className="px-3 py-1.5 rounded-lg text-xs text-[#83918D]"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setReplyingId(rev.id)}
                                className="text-xs font-bold text-[#C6A56B] hover:underline flex items-center gap-1"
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
