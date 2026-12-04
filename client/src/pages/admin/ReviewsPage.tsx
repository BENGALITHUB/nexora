import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
import { mockReviews } from "../../data/mockAdminData";
import { StatCard } from "../../components/admin/StatCard";
import { Star, EyeOff, Flag, CheckCircle2, Search } from "lucide-react";

export const ReviewsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [reviews, setReviews] = useState(mockReviews);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterRating, setFilterRating] = useState<number | "ALL">("ALL");

    const filteredReviews = reviews.filter((rev) => {
        const matchesSearch =
            rev.customer.toLowerCase().includes(searchQuery.toLowerCase()) ||
            rev.provider.toLowerCase().includes(searchQuery.toLowerCase()) ||
            rev.service.toLowerCase().includes(searchQuery.toLowerCase()) ||
            rev.comment.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesRating =
            filterRating === "ALL" || rev.rating === filterRating;

        return matchesSearch && matchesRating;
    });

    const handleUpdateStatus = (
        id: string,
        newStatus: string,
        actionName: string
    ) => {
        setReviews((prev) =>
            prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
        );
        showToast(`Review ${id} has been marked as ${actionName}.`, "success");
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Customer Reviews &amp; Ratings Moderation
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Audit customer feedback, verified job testimonials, and
                        technician service ratings
                    </p>
                </div>
            </AdminHeaderBanner>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Platform Average"
                    value="4.86 ★"
                    change="From 1,240 reviews"
                    isPositive={true}
                    icon="Star"
                    subtext="Across all 7 trades"
                />
                <StatCard
                    title="5-Star Ratings"
                    value="88.4%"
                    change="1,096 positive ratings"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Outstanding satisfaction"
                />
                <StatCard
                    title="Flagged Feedback"
                    value="2 Reviews"
                    change="Low rating mediation"
                    isPositive={false}
                    icon="Flag"
                    subtext="Under support review"
                />
                <StatCard
                    title="Response Rate"
                    value="99.2%"
                    change="Customers submit review"
                    isPositive={true}
                    icon="ShieldCheck"
                    subtext="Post-job OTP verification"
                />
            </div>

            {/* Search & Filter Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs transition-colors">
                <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-[#8C877E] dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Search by customer, technician, service..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-1.5 text-xs md:text-sm rounded-full bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                    />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-[#6B675E] dark:text-[#94A3B8]">
                        Filter by:
                    </span>
                    {(["ALL", 5, 4, 3] as const).map((star) => (
                        <button
                            key={star}
                            onClick={() => setFilterRating(star)}
                            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                                filterRating === star
                                    ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A]"
                                    : "bg-[#F2EFE9] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#EAE6DC] dark:hover:bg-[#1C273A]"
                            }`}
                        >
                            {star === "ALL" ? "All Ratings" : `${star} ★`}
                        </button>
                    ))}
                </div>
            </div>

            {/* Reviews Cards List */}
            <div className="space-y-4">
                {filteredReviews.length === 0 ? (
                    <div className="p-8 text-center bg-white dark:bg-[#131B29] rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B]">
                        <p className="text-sm text-[#6B675E] dark:text-[#94A3B8]">
                            No reviews matching your filter criteria.
                        </p>
                    </div>
                ) : (
                    filteredReviews.map((rev) => (
                        <div
                            key={rev.id}
                            className="p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-3 transition-colors"
                        >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] font-bold text-xs flex items-center justify-center">
                                        {rev.customer.charAt(0)}
                                    </div>
                                    <div>
                                        <h4 className="font-bold tracking-tight text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                                            {rev.customer}
                                        </h4>
                                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                            Rated technician{" "}
                                            <strong className="text-[#1C1B18] dark:text-[#F8FAFC]">
                                                {rev.provider}
                                            </strong>{" "}
                                            ({rev.service})
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <div className="flex items-center text-[#B69348]">
                                        {[...Array(5)].map((_, i) => (
                                            <Star
                                                key={i}
                                                className={`w-4 h-4 ${
                                                    i < rev.rating
                                                        ? "fill-current"
                                                        : "text-[#EAE6DC] dark:text-[#2C2A25]"
                                                }`}
                                            />
                                        ))}
                                    </div>
                                    <span className="text-xs text-[#8C877E] dark:text-[#94A3B8] font-mono tabular-nums">
                                        {rev.date}
                                    </span>
                                </div>
                            </div>

                            <p className="text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC] leading-relaxed">
                                "{rev.comment}"
                            </p>

                            <div className="pt-2 flex items-center justify-between text-xs">
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                        rev.status === "APPROVED"
                                            ? "bg-[#E6F4EC] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80]"
                                            : "bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]"
                                    }`}
                                >
                                    {rev.status}
                                </span>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() =>
                                            handleUpdateStatus(
                                                rev.id,
                                                "APPROVED",
                                                "APPROVED"
                                            )
                                        }
                                        className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] hover:bg-[#E6F4EC] dark:hover:bg-[#16A34A]/20 text-[#1C1B18] dark:text-[#F8FAFC] border border-[#EAE6DC] dark:border-[#1E293B] font-semibold text-[11px] transition-colors"
                                    >
                                        <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                                        Approve
                                    </button>
                                    <button
                                        onClick={() =>
                                            handleUpdateStatus(
                                                rev.id,
                                                "FLAGGED",
                                                "FLAGGED"
                                            )
                                        }
                                        className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] hover:bg-[#FEF3C7] dark:hover:bg-[#D97706]/20 text-[#D97706] dark:text-[#FBBF24] border border-[#EAE6DC] dark:border-[#1E293B] font-semibold text-[11px] transition-colors"
                                    >
                                        <Flag className="w-3.5 h-3.5" />
                                        Flag
                                    </button>
                                    <button
                                        onClick={() =>
                                            handleUpdateStatus(
                                                rev.id,
                                                "HIDDEN",
                                                "HIDDEN"
                                            )
                                        }
                                        className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#FAF8F4] dark:bg-[#0B111A] hover:bg-[#FEECEC] dark:hover:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F87171] border border-[#EAE6DC] dark:border-[#1E293B] font-semibold text-[11px] transition-colors"
                                    >
                                        <EyeOff className="w-3.5 h-3.5" />
                                        Hide
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default ReviewsPage;
