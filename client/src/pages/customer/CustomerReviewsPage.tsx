import React, { useState, useEffect } from "react";
import {
    Star,
} from "lucide-react";
import {
    getCustomerReviews,
    type CustomerReviewItem,
} from "../../features/customer/customerApi";
import { INITIAL_CUSTOMER_REVIEWS } from "../../features/customer/mockCustomerData";

export const CustomerReviewsPage: React.FC = () => {
    const [reviews, setReviews] = useState<CustomerReviewItem[]>(INITIAL_CUSTOMER_REVIEWS);

    useEffect(() => {
        getCustomerReviews().then(setReviews);
    }, []);

    return (
        <div className="space-y-6 max-w-4xl">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    My Reviews & Quality Feedback
                </h2>
                <p className="text-xs text-[#83918D]">
                    Feedback you have submitted for verified local electricians, plumbers, and technicians in Dinhata
                </p>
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
                                <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                    {rev.serviceName}
                                </h3>
                                <p className="text-xs text-[#C6A56B] font-semibold">
                                    Technician: {rev.providerName} • Ref: {rev.bookingId}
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

                        {/* Provider Reply if available */}
                        {rev.providerReply && (
                            <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border-l-2 border-[#C6A56B] text-xs">
                                <span className="font-bold text-[#101F30] dark:text-[#F8F6F1] block mb-0.5">
                                    Response from {rev.providerName}:
                                </span>
                                <p className="text-[#576561] dark:text-[#83918D]">{rev.providerReply}</p>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};
